/*
  Turns the form's photo list into plain file ids for the product row.

  Gallery items are one of:
    { key, id }              a photo already in Appwrite storage (own photo, or taken from
                             another product in the picker). NOT uploaded again: only the id is kept.
    { key, blob, name }      a new photo, already compressed to WebP. It is saved on the phone,
                             given a new file id and queued for upload.

  The product row then holds only ids. sync.js already waits to send a product until
  every photo id it uses has been uploaded.
*/
import { db } from "./db";
import { queueOp } from "./sync";

const newFileId = () => crypto.randomUUID().replace(/-/g, ""); // 32 characters, valid as an Appwrite file id

/**
 * Returns { gallery, coverKey, newIds }: the same list, but every item is { key: id, id }.
 * Call discardStoredImages(newIds) if saving the product fails afterwards.
 */
export async function storeGalleryImages(gallery, coverKey) {
  const newIds = [];
  const keyToId = new Map();

  const resolved = gallery.map((item) => {
    if (item.id) {
      keyToId.set(item.key, item.id);
      return { key: item.id, id: item.id };
    }
    if (!item.blob) throw new Error("A photo is not ready yet.");
    const id = newFileId();
    newIds.push({ id, blob: item.blob, name: item.name });
    keyToId.set(item.key, id);
    return { key: id, id };
  });

  if (newIds.length) {
    await db.transaction("rw", db.files, db.outbox, async () => {
      for (const { id, blob, name } of newIds) {
        await db.files.put({ id, blob, name, size: blob.size, createdAt: new Date().toISOString() });
        await queueOp({ table: "files", rowId: id, op: "upload", data: {} });
      }
    });
  }

  const cover = keyToId.get(coverKey) ?? resolved[0]?.id ?? null;
  return { gallery: resolved, coverKey: cover, newIds: newIds.map((n) => n.id) };
}

/** Undo storeGalleryImages when the product could not be saved. */
export async function discardStoredImages(ids = []) {
  if (!ids.length) return;
  await db.transaction("rw", db.files, db.outbox, async () => {
    await db.outbox.where("[table+rowId]").anyOf(ids.map((id) => ["files", id])).delete();
    await db.files.bulkDelete(ids);
  });
}