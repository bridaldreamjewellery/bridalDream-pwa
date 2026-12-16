// src/lib/delivery.js
// The product's delivery price: a whole number in Appwrite. 0 = free delivery.

export const DEFAULT_DELIVERY = 250;

/**
 * The name of the delivery column, read from a product row that came from Appwrite.
 * This way the app never sends a column name the table does not have.
 */
export function deliveryKey(row) {
  return Object.keys(row ?? {}).find(
    (key) => /deliver|shipping/i.test(key) && (row[key] === null || Number.isInteger(row[key])),
  );
}

/** "Free" or 0 -> 0, "300" -> 300, empty or unreadable -> the default. Always an integer. */
export function toDelivery(value) {
  const text = String(value ?? "").trim().toLowerCase();
  if (text === "free") return 0;
  const n = Math.round(Number(text));
  if (!text || !Number.isFinite(n)) return DEFAULT_DELIVERY;
  return Math.min(100_000_000, Math.max(0, n));
}