// src/lib/db.js
import Dexie from "dexie";

// The Appwrite tables mirrored on the phone. Screens read these (useLiveQuery).
export const TABLES = ["products", "sales", "orders"];

export const db = new Dexie("bridal-dream-admin");

// Only indexed fields are listed. Every record also holds all the Appwrite
// columns, plus: id, createdAt, updatedAt and syncStatus ("synced" | "pending" | "failed").
db.version(1).stores({
  products: "id, slug, category, status, updatedAt, syncStatus",
  sales: "id, active, startsAt, endsAt, updatedAt, syncStatus", // discounts
  orders: "id, orderNumber, status, createdAt, syncStatus",

  // changes waiting to be sent: { seq, table, rowId, op, data, status, sending, attempts, lastError, createdAt }
  outbox: "++seq, [table+rowId], status, createdAt",

  // small values: lastSyncAt, cached auth user, device id
  meta: "key",
});

db.version(2).stores({
  shop_sales: "id, receiptNumber, soldAt, syncStatus",
  files: "id",
});

// Counter sales were removed: drop their table from the phone.
db.version(3).stores({
  shop_sales: null,
});

// Remove the old payment-status index; order edits now only change status.
db.version(4).stores({
  orders: "id, orderNumber, status, createdAt, syncStatus",
});

db.version(5).stores({
  form_drafts: "id, type, targetId, updatedAt",
});

export async function getDeviceId() {
  const row = await db.meta.get("deviceId");
  if (row) return row.value;
  const value = crypto.randomUUID().slice(0, 4).toUpperCase();
  await db.meta.put({ key: "deviceId", value });
  return value;
}