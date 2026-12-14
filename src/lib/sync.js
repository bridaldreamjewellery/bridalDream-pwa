import { apiFetch, uploadFile } from "./appwrite";
import { db, TABLES } from "./db";

const PAGE = 100;
const SYNC_EVERY_MS = 60_000;
const EPOCH = "1970-01-01T00:00:00.000Z";

let running = false;
let again = false; // a sync was asked for while one was running
let started = false;
let debounce = null;

const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
const rowKey = (line) => `${line.table}:${line.rowId}`;

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

/** True when the problem is the connection (or a busy server): keep the change and retry later. */
export function isNetworkError(error) {
  if (!error) return false;
  if (error.status === 0) return true;
  if (error instanceof TypeError) return /fetch|network|load failed/i.test(error.message ?? "");
  return error.status === 429 || error.status >= 500;
}

/* ------------------------------------------------------------------ */
/* Outbox: every write goes through here                               */
/* ------------------------------------------------------------------ */

/** Adds a change to the outbox. Joins an unsent change to the same row so fewer requests are made. */
export async function queueOp({ table, rowId, op, data }) {
  const open = await db.outbox
    .where("[table+rowId]")
    .equals([table, rowId])
    .filter((l) => l.status === "pending" && !l.sending)
    .first();

  if (open) {
    await db.outbox.update(open.seq, { data: { ...open.data, ...data } });
    return;
  }

  await db.outbox.add({
    table,
    rowId,
    op, // "create" | "update"
    data,
    status: "pending", // "pending" | "failed"
    sending: false,
    attempts: 0,
    lastError: null,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Saves a change on the phone AND queues it for Appwrite, in one step.
 * `data` holds only Appwrite column names: all columns for a new row,
 * only the changed columns for an edit.
 */
export async function writeLocalAndQueue({ table, rowId, isNew, data }) {
  const now = new Date().toISOString();

  await db.transaction("rw", db[table], db.outbox, async () => {
    const existing = await db[table].get(rowId);
    await db[table].put({
      ...existing,
      ...data,
      id: rowId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      syncStatus: "pending",
    });
    await queueOp({ table, rowId, op: isNew ? "create" : "update", data });
  });

  syncSoon();
}

/* ------------------------------------------------------------------ */
/* Push: phone -> Appwrite                                             */
/* ------------------------------------------------------------------ */

async function applyOp(line) {
  if (line.table === "files") {
    const file = await db.files.get(line.rowId);
    if (!file) return; // already uploaded and cleaned up
    try {
      await uploadFile(line.rowId, file.blob, file.name);
    } catch (error) {
      if (error?.status !== 409) throw error; // 409: an earlier try already got through
    }
    return;
  }

  const path = `/api/tables/${line.table}/rows`;

  if (line.op === "update") {
    await apiFetch(`${path}/${line.rowId}`, {
      method: "PATCH",
      body: JSON.stringify({ data: line.data }),
    });
    return;
  }

  try {
    await apiFetch(path, {
      method: "POST",
      body: JSON.stringify({ id: line.rowId, data: line.data }),
    });
  } catch (error) {
    if (error?.status !== 409) throw error;
    // 409 is either "this exact row is already there" (an earlier try got through: fine)
    // or "a unique column clashed" (a real problem). Check which one it is.
    try {
      await apiFetch(`${path}/${line.rowId}`);
    } catch (lookupError) {
      if (isNetworkError(lookupError)) throw lookupError;
      throw error; // the row is not there, so it was a real clash
    }
  }
}

async function finishLine(line) {
  await db.transaction("rw", db.outbox, db[line.table], async () => {
    await db.outbox.delete(line.seq);
    if (line.table === "files") {
      await db.files.delete(line.rowId); // it is in the bucket now, the copy on the phone is not needed
      return;
    }
    const stillWaiting = await db.outbox
      .where("[table+rowId]")
      .equals([line.table, line.rowId])
      .count();
    if (!stillWaiting) await db[line.table].update(line.rowId, { syncStatus: "synced" });
  });
}

async function failLine(line, error) {
  await db.transaction("rw", db.outbox, db[line.table], async () => {
    await db.outbox.update(line.seq, {
      status: "failed",
      sending: false,
      attempts: line.attempts + 1,
      lastError: error?.message ?? "Appwrite did not accept this change.",
    });
    await db[line.table].update(line.rowId, { syncStatus: "failed" });
  });
}

/** Returns "ok", "offline" or "auth". Nothing is ever dropped on offline or auth. */
async function pushOutbox() {
  const lines = await db.outbox.orderBy("seq").toArray();

  // a row with a failed change waits: later changes to it would only fail too
  const blocked = new Set(lines.filter((l) => l.status === "failed").map(rowKey));

  // a product waits until its photos are in the bucket, so the site never links to a missing image
  const unsentFiles = new Set(lines.filter((l) => l.table === "files").map((l) => l.rowId));
  const photosOf = (l) => [l.data?.thumbnail, ...(l.data?.images ?? [])].filter(Boolean);

  for (const queued of lines.filter((l) => l.status === "pending")) {
    if (blocked.has(rowKey(queued))) continue;
    if (queued.table === "products" && photosOf(queued).some((id) => unsentFiles.has(id))) continue;

    // Mark as sending first, then read it again: an edit made a moment ago is
    // merged in, and any edit from now on becomes a new line instead.
    await db.outbox.update(queued.seq, { sending: true });
    const line = await db.outbox.get(queued.seq);
    if (!line) continue;

    try {
      await applyOp(line);
      await finishLine(line);
      if (line.table === "files") unsentFiles.delete(line.rowId);
    } catch (error) {
      await db.outbox.update(line.seq, { sending: false });

      if (isNetworkError(error)) return "offline";
      // 401 can mean the session ended, so pause instead of marking changes as failed.
      if (error?.status === 401) {
        emit("bd:auth-problem");
        return "auth";
      }
      await failLine(line, error);
      blocked.add(rowKey(line));
    }
  }
  return "ok";
}

/* ------------------------------------------------------------------ */
/* Pull: Appwrite -> phone                                             */
/* ------------------------------------------------------------------ */

function toLocal(row) {
  const columns = Object.fromEntries(Object.entries(row).filter(([key]) => !key.startsWith("$")));
  return {
    ...columns,
    id: row.$id,
    createdAt: row.$createdAt,
    updatedAt: row.$updatedAt,
    syncStatus: "synced",
  };
}

async function rowsWithLocalChanges(table) {
  // the outbox is small, so a plain filter is fine ("table" is only part of a compound index)
  const lines = await db.outbox.filter((l) => l.table === table).toArray();
  return new Set(lines.map((l) => l.rowId));
}

async function pullTable(table) {
  const metaKey = `lastPulled:${table}`;
  const since = (await db.meta.get(metaKey))?.value ?? EPOCH;
  let newest = since;
  let cursor = null;

  for (;;) {
    // greaterThanEqual (not greaterThan) so rows changed in the same millisecond are never missed
    const params = new URLSearchParams({ since, limit: String(PAGE) });
    if (cursor) params.set("cursor", cursor);
    const { rows } = await apiFetch(`/api/tables/${table}/rows?${params}`);
    if (!rows.length) break;

    // never overwrite a row that still has changes waiting on this phone
    const held = await rowsWithLocalChanges(table);
    await db[table].bulkPut(rows.filter((r) => !held.has(r.$id)).map(toLocal));

    const last = rows[rows.length - 1];
    newest = last.$updatedAt;
    cursor = last.$id;
    if (rows.length < PAGE) break;
  }

  await db.meta.put({ key: metaKey, value: newest });
}

async function pullAll() {
  for (const table of TABLES) {
    try {
      await pullTable(table);
    } catch (error) {
      if (isNetworkError(error)) return "offline";
      if (error?.status === 401) {
        emit("bd:auth-problem");
        return "auth";
      }
      console.error(`Could not pull ${table}`, error); // keep going with the other tables
    }
  }
  return "ok";
}

/* ------------------------------------------------------------------ */
/* Running it                                                          */
/* ------------------------------------------------------------------ */

/** Push, then pull. Safe to call any time: it does nothing while offline or already running. */
export async function syncNow() {
  if (!navigator.onLine) return;
  if (running) {
    again = true;
    return;
  }

  running = true;
  emit("bd:sync", { state: "syncing" });
  let result = "error";
  try {
    result = await pushOutbox();
    if (result === "ok") result = await pullAll();
    if (result === "ok") await db.meta.put({ key: "lastSyncAt", value: new Date().toISOString() });
  } catch (error) {
    console.error("Sync failed", error);
  } finally {
    running = false;
    emit("bd:sync", { state: result }); // "ok" | "offline" | "auth" | "error"
  }

  if (again) {
    again = false;
    if (result === "ok") await syncNow();
  }
}

/** Sync a moment from now (used after every local write). */
export function syncSoon() {
  clearTimeout(debounce);
  debounce = setTimeout(syncNow, 800);
}

/**
 * Call once after the user is logged in. Syncs now, when the phone comes back
 * online, when the app returns to the screen, and every minute.
 * Returns a function that stops it all.
 */
export function startSync() {
  if (started) return () => {};
  started = true;

  // a change that was being sent when the app closed is not "sending" any more
  db.outbox.toCollection().modify({ sending: false }).catch(() => {});

  const onOnline = () => syncNow();
  const onVisible = () => {
    if (document.visibilityState === "visible") syncNow();
  };
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisible);
  const interval = setInterval(syncNow, SYNC_EVERY_MS);
  syncNow();

  return () => {
    window.removeEventListener("online", onOnline);
    document.removeEventListener("visibilitychange", onVisible);
    clearInterval(interval);
    clearTimeout(debounce);
    started = false;
  };
}

/* ------------------------------------------------------------------ */
/* For the "Sync issues" screen                                        */
/* ------------------------------------------------------------------ */

/** Try a failed change again. */
export async function retryLine(seq) {
  const line = await db.outbox.get(seq);
  if (!line) return;
  await db.transaction("rw", db.outbox, db[line.table], async () => {
    await db.outbox.update(seq, { status: "pending", sending: false });
    await db[line.table].update(line.rowId, { syncStatus: "pending" });
  });
  syncSoon();
}

export async function retryAllFailed() {
  const seqs = await db.outbox.where("status").equals("failed").primaryKeys();
  for (const seq of seqs) await retryLine(seq);
}

/** Give up on a failed change and go back to what Appwrite has. */
export async function discardLine(seq) {
  const line = await db.outbox.get(seq);
  if (!line) return;

  await db.transaction("rw", db.outbox, db[line.table], async () => {
    if (line.op === "upload") {
      await db.outbox.delete(seq);
      await db.files.delete(line.rowId);
    } else if (line.op === "create") {
      // the row never reached Appwrite: remove it and anything queued after it
      await db.outbox.where("[table+rowId]").equals([line.table, line.rowId]).delete();
      await db[line.table].delete(line.rowId);
    } else {
      await db.outbox.delete(seq);
      await db[line.table].update(line.rowId, { syncStatus: "synced" });
    }
  });

  if (line.op === "update") {
    // forget this phone's version: the next pull brings Appwrite's version back
    await db.meta.put({ key: `lastPulled:${line.table}`, value: EPOCH });
  }
  syncSoon();
}