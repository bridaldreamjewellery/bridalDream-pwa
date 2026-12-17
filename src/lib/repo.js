// src/lib/repo.js
import { ID } from "./appwrite";
import { db } from "./db";
import { deliveryKey, toDelivery } from "./delivery";
import { stageImages } from "./files";
import { queueOp, syncSoon, writeLocalAndQueue } from "./sync";

/*
  Every write the screens make goes through this file. Each function:
    1. cleans and checks the values (the same limits as appwrite.config.json)
    2. saves them on the phone and adds them to the outbox (writeLocalAndQueue)
    3. returns at once. sync.js sends them to Appwrite whenever there is internet.
  Screens READ with useLiveQuery(() => db.products...), never from here.
*/

/** A message that is safe to show to the user. `field` is the form field it belongs to. */
export class RepoError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = "RepoError";
    this.field = field;
  }
}

export const PRODUCT_STATUSES = ["active", "draft", "archived"];
export const DISCOUNT_TYPES = ["percentage", "fixed"];
export const SALE_SCOPES = ["all", "category", "group", "products"];
export const ORDER_STATUSES = ["pending", "confirmed", "processing", "dispatched", "delivered", "cancelled", "returned"];
export const SALE_RECORD_STATUSES = ["draft", "published"];

const MAX_INT = 100_000_000;

/* ------------------------------------------------------------------ */
/* Small cleaning helpers                                              */
/* ------------------------------------------------------------------ */

const line = (v, max) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const text = (v, max) => String(v ?? "").trim().slice(0, max); // keeps line breaks
const orNull = (s) => (s ? s : null);

function int(v, min, max) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
}

function list(v, itemMax, maxItems = 50) {
  const items = (Array.isArray(v) ? v : []).map((x) => line(x, itemMax)).filter(Boolean);
  return [...new Set(items)].slice(0, maxItems);
}

function oneOf(value, allowed, field, message) {
  if (!allowed.includes(value)) throw new RepoError(message, field);
  return value;
}

function isoOrNull(v, field) {
  if (v === null || v === undefined || v === "") return null;
  const date = new Date(v);
  if (Number.isNaN(date.getTime())) throw new RepoError("Please enter a valid date.", field);
  return date.toISOString();
}

const slugify = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// empty text, empty list and null all count as "nothing", so edits do not look changed
const norm = (v) => (v === undefined || v === "" || (Array.isArray(v) && !v.length) ? null : v);

/** Only the columns whose value really changed. Edits send just these, so a stale phone cannot overwrite other columns. */
function changedFields(before, after) {
  const changes = {};
  for (const key of Object.keys(after)) {
    if (JSON.stringify(norm(before?.[key])) !== JSON.stringify(norm(after[key]))) changes[key] = after[key];
  }
  return changes;
}

/* ------------------------------------------------------------------ */
/* Products  (table: products)                                         */
/* ------------------------------------------------------------------ */

function cleanProduct(input, id, existing) {
  const m = { ...existing, ...input };

  const name = line(m.name, 150);
  if (name.length < 2) throw new RepoError("Please enter the product name.", "name");

  const category = line(m.category, 80);
  if (!category) throw new RepoError("Please choose a category.", "category");

  const price = int(m.price, 0, MAX_INT);
  if (price === null) throw new RepoError("Please enter the price.", "price");

  return {
    name,
    // made once, from the name plus the end of the id, so two phones never make the same slug
    slug: existing?.slug ?? `${slugify(name) || "product"}-${id.slice(-4)}`,
    sku: orNull(line(m.sku, 60)),
    description: orNull(text(m.description, 4000)),
    category,
    productGroup: orNull(line(m.productGroup, 80)),
    tags: list(m.tags, 40),
    price,
    compareAtPrice: int(m.compareAtPrice, 0, MAX_INT),
    colors: list(m.colors, 40),
    material: orNull(line(m.material, 100)),
    sizeInfo: orNull(line(m.sizeInfo, 100)),
    thumbnail: orNull(line(m.thumbnail, 255)), // a storage file id
    images: list(m.images, 255), // storage file ids
    stock: int(m.stock, 0, MAX_INT) ?? 0,
    inStock: Boolean(m.inStock ?? true),
    featured: Boolean(m.featured),
    newArrival: Boolean(m.newArrival),
    returnable: Boolean(m.returnable),
    returnWindowDays: int(m.returnWindowDays, 0, 60) ?? 0,
    status: oneOf(m.status ?? "active", PRODUCT_STATUSES, "status", "Please choose a valid status."),
    sortOrder: int(m.sortOrder, -100_000, MAX_INT) ?? 0,
  };
}

/** Cleans the values and makes sure the SKU (a unique column in Appwrite) is not already taken here. */
async function checkProduct(input, id, existing) {
  const data = cleanProduct(input, id, existing);
  const column = deliveryKey(existing) ?? deliveryKey(await db.products.filter((p) => Boolean(deliveryKey(p))).first());
  // the form sends "deliveryPrice"; other edits keep the saved value
  if (column) data[column] = toDelivery(input.deliveryPrice ?? input[column] ?? existing?.[column]);
  if (data.sku) {
    const clash = await db.products.filter((p) => p.sku === data.sku && p.id !== id).first();
    if (clash) throw new RepoError("Another product already uses this SKU.", "sku");
  }
  return data;
}

/** Creates a product (no `id`) or edits one (with its `id`). Returns the product id. */
export async function saveProduct(input) {
  const existing = input.id ? await db.products.get(input.id) : null;
  if (input.id && !existing) throw new RepoError("This product is not on this phone.");

  const id = existing?.id ?? ID.unique(); // made on the phone, so a retry never makes a duplicate
  const data = await checkProduct(input, id, existing);

  if (!existing) {
    await writeLocalAndQueue({ table: "products", rowId: id, isNew: true, data });
    return id;
  }

  const changes = changedFields(existing, data);
  if (Object.keys(changes).length) {
    await writeLocalAndQueue({ table: "products", rowId: id, isNew: false, data: changes });
  }
  return id;
}

/**
 * Saves a product together with its photos.
 * `gallery` is a list of { key, id } (already in the bucket) or { key, file } (picked just now).
 * New files are shrunk, stored on the phone and queued for upload; the product then
 * holds their ids in `images` and the cover's id in `thumbnail`.
 */
export async function saveProductWithImages(input, gallery = [], coverKey = null) {
  const existing = input.id ? await db.products.get(input.id) : null;
  if (input.id && !existing) throw new RepoError("This product is not on this phone.");

  // check everything except the photos first, so a mistake never leaves uploads queued for nothing
  await checkProduct({ ...input, thumbnail: null, images: [] }, existing?.id ?? ID.unique(), existing);

  const newIds = await stageImages(gallery.filter((g) => g.file).map((g) => g.file));
  let next = 0;
  const resolved = gallery.map((g) => ({ key: g.key, id: g.file ? newIds[next++] : g.id }));
  const cover = resolved.find((r) => r.key === coverKey) ?? resolved[0];

  return saveProduct({ ...input, images: resolved.map((r) => r.id), thumbnail: cover?.id ?? null });
}

/**
 * Everything of an existing product that a new product can start from.
 * What must be unique is NOT copied: the id and slug are made new on save,
 * and the SKU is replaced by the next free one (e.g. RING-01 -> RING-01-2).
 * Photos are shared with the original (they are only ever added, never deleted).
 */
export async function copyProductValues(sourceId) {
  const p = await db.products.get(sourceId);
  if (!p) throw new RepoError("This product is not on this phone.");

  let sku = null;
  if (p.sku) {
    const taken = new Set((await db.products.toArray()).map((x) => x.sku).filter(Boolean));
    const base = p.sku.slice(0, 54);
    let n = 2;
    while (taken.has(`${base}-${n}`)) n += 1;
    sku = `${base}-${n}`;
  }

  const { id, slug, createdAt, updatedAt, syncStatus, ...columns } = p;
  const images = p.images?.length ? p.images : p.thumbnail ? [p.thumbnail] : [];
  return {
    values: { ...columns, sku },
    images,
    thumbnail: p.thumbnail ?? images[0] ?? null,
    sourceName: p.name,
    oldSku: p.sku ?? null,
    newSku: sku,
  };
}

export async function saveFormDraft(draft) {
  await db.form_drafts.put({ ...draft, updatedAt: new Date().toISOString() });
}

export async function deleteFormDraft(id) {
  await db.form_drafts.delete(id);
}

/** Photos stay in storage because products may share them. */
export async function deleteProduct(id) {
  await deleteRow("products", id, true);
}

export const deleteOrder = (id) => deleteRow("orders", id);

async function deleteRow(table, id, preserveFormDrafts = false) {
  const stores = [db[table], db.outbox];
  if (preserveFormDrafts) stores.push(db.form_drafts);
  await db.transaction("rw", ...stores, async () => {
    // unsent changes to this row no longer matter
    await db.outbox.where("[table+rowId]").equals([table, id]).delete();
    await queueOp({ table, rowId: id, op: "delete", data: {} });
    await db[table].delete(id);
    if (preserveFormDrafts) {
      const drafts = await db.form_drafts
        .filter((draft) => draft.targetId === id || draft.remoteId === id)
        .toArray();
      for (const draft of drafts) {
        await saveFormDraft({ ...draft, targetId: null, remoteId: null, localOnly: true });
      }
    }
  });
  syncSoon();
}

export const setProductStatus = (id, status) => saveProduct({ id, status });
export const archiveProduct = (id) => setProductStatus(id, "archived");
export const restoreProduct = (id) => setProductStatus(id, "active");

/* ------------------------------------------------------------------ */
/* Sales  (table: sales)                                               */
/* The shop's discounts.                                               */
/* ------------------------------------------------------------------ */

function cleanSale(input, existing) {
  const m = { ...existing, ...input };

  const title = line(m.title, 120);
  if (title.length < 2) throw new RepoError("Please enter a title for the sale.", "title");

  const discountType = oneOf(m.discountType, DISCOUNT_TYPES, "discountType", "Please choose percentage or fixed amount.");
  const discountValue = int(m.discountValue, 1, MAX_INT);
  if (discountValue === null) throw new RepoError("Please enter the discount.", "discountValue");
  if (discountType === "percentage" && discountValue > 100) {
    throw new RepoError("A percentage discount cannot be more than 100.", "discountValue");
  }

  const scope = oneOf(m.scope, SALE_SCOPES, "scope", "Please choose what the sale applies to.");
    const categories = list(m.categories, 80);
  const groups = list(m.groups, 80);
  const productIds = scope === "products" ? list(m.productIds, 36, 100) : [];
  if (scope === "category" && !categories.length) throw new RepoError("Choose at least one category.", "categories");
  if (scope === "group" && !groups.length) throw new RepoError("Choose at least one group.", "groups");
  if (scope === "products" && !productIds.length) throw new RepoError("Choose at least one product.", "productIds");

  const startsAt = isoOrNull(m.startsAt, "startsAt");
  const endsAt = isoOrNull(m.endsAt, "endsAt");
  if (!startsAt) throw new RepoError("Please choose when the sale starts.", "startsAt");
  if (!endsAt) throw new RepoError("Please choose when the sale ends.", "endsAt");
  if (Date.parse(endsAt) <= Date.parse(startsAt)) throw new RepoError("The sale must end after it starts.", "endsAt");

  return {
    title,
    description: orNull(text(m.description, 500)),
    bannerText: orNull(line(m.bannerText, 160)),
    badgeLabel: orNull(line(m.badgeLabel, 40)),
    discountType,
    discountValue,
    scope,
    categories,
    groups,
    productIds,
    excludedProductIds: list(m.excludedProductIds, 36),
    minOrderAmount: int(m.minOrderAmount, 0, MAX_INT) ?? 0,
    startsAt,
    endsAt,
    active: Boolean(m.active ?? true),
    stackable: Boolean(m.stackable),
    priority: int(m.priority, -1000, 1000) ?? 0,
    status: oneOf(m.status ?? "published", SALE_RECORD_STATUSES, "status", "Please choose a valid sale status."),
  };
}

/** Creates a sale (no `id`) or edits one (with its `id`). Returns its id. */
export async function saveSale(input) {
  const existing = input.id ? await db.sales.get(input.id) : null;
  if (input.id && !existing) throw new RepoError("This sale is not on this phone.");

  const id = existing?.id ?? ID.unique();
  const data = cleanSale(input, existing);

  if (!existing) {
    await writeLocalAndQueue({ table: "sales", rowId: id, isNew: true, data });
    return id;
  }

  const changes = changedFields(existing, data);
  if (Object.keys(changes).length) {
    await writeLocalAndQueue({ table: "sales", rowId: id, isNew: false, data: changes });
  }
  return id;
}

export const setSaleActive = (id, active) => saveSale({ id, active });

export async function deleteSale(id) {
  await deleteRow("sales", id, true);
}

/** Ends a sale right now. It stays in the list as "Ended". */
export async function closeSale(id) {
  const sale = await db.sales.get(id);
  if (!sale) throw new RepoError("This sale is not on this phone.");
  const end = Date.now() - 1;
  // a sale that has not started yet still needs to start before it ends
  const start = Math.min(Date.parse(sale.startsAt), end - 1000);
  return saveSale({ id, startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() });
}

/* ------------------------------------------------------------------ */
/* Counter sales  (table: shop_sales)                                  */
/* ------------------------------------------------------------------ */

function normalizePhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("92")) return digits;
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  if (digits.length === 10) return `92${digits}`;
  return digits;
}

function receiptNumber(deviceId) {
  const now = new Date();
  const date = [now.getFullYear() % 100, now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const random = crypto.getRandomValues(new Uint8Array(4));
  const code = [...random].map((byte) => chars[byte % chars.length]).join("");
  return `SH-${date}-${deviceId}-${code}`;
}

/** Records an append-only walk-in sale. Stock is changed by the Appwrite server function. */
export async function recordSale({ lines, paymentMethod, customerName, customerPhone, note, user }) {
  if (!Array.isArray(lines) || !lines.length) throw new RepoError("Add at least one product.", "lines");
  oneOf(paymentMethod, COUNTER_PAYMENT_METHODS, "paymentMethod", "Please choose a payment method.");
  if (!user?.id) throw new RepoError("Your account is missing. Please log in again.", "root");

  const items = lines.map((lineValue) => {
    const product = lineValue.product;
    const quantity = int(lineValue.quantity, 1, 10000);
    const unitPrice = int(lineValue.unitPrice, 0, MAX_INT);
    const finalPrice = int(lineValue.finalPrice, 0, MAX_INT);
    if (!product?.id || !product?.name || quantity === null || unitPrice === null || finalPrice === null) {
      throw new RepoError("A cart item is not valid.", "lines");
    }
    return {
      productId: product.id,
      name: line(product.name, 150),
      sku: orNull(line(product.sku, 60)),
      color: orNull(line(lineValue.color, 40)),
      quantity,
      unitPrice,
      finalPrice,
      lineTotal: finalPrice * quantity,
    };
  });

  const phone = normalizePhone(customerPhone);
  if (customerPhone && (!phone || phone.length < 10 || phone.length > 15)) {
    throw new RepoError("Please enter a valid Pakistani phone number.", "customerPhone");
  }

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const deviceId = await getDeviceId();
  const id = ID.unique();
  const data = {
    receiptNumber: receiptNumber(deviceId),
    items: JSON.stringify(items),
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal,
    discountTotal: subtotal - total,
    total,
    paymentMethod,
    customerName: orNull(line(customerName, 100)),
    customerPhone: phone,
    note: orNull(text(note, 500)),
    soldAt: new Date().toISOString(),
    deviceId,
    createdBy: user.id,
    status: "completed",
  };

  await writeLocalAndQueue({ table: "shop_sales", rowId: id, isNew: true, data });
  return id;
}

/** Stock estimate: pulled stock minus quantities in unsent local sales. */
export async function availableStock(product) {
  const unsent = await db.shop_sales
    .where("syncStatus")
    .anyOf(["pending", "failed"])
    .toArray();
  const sold = unsent
    .filter((sale) => sale.status !== "voided")
    .flatMap((sale) => parseJSON(sale.items, []))
    .filter((item) => item.productId === product.id)
    .reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  return Math.max(0, Number(product.stock || 0) - sold);
}

/** Voids a local sale; the server stock function restores stock once. */
export async function voidSale(id) {
  const sale = await db.shop_sales.get(id);
  if (!sale) throw new RepoError("This sale is not on this phone.");
  if (sale.status === "voided") return id;
  await writeLocalAndQueue({ table: "shop_sales", rowId: id, isNew: false, data: { status: "voided" } });
  return id;
}

/* ------------------------------------------------------------------ */
/* Website orders  (table: orders)                                     */
/* Customers create orders on the website. The admin only updates the  */
/* fulfilment columns below.                                           */
/* ------------------------------------------------------------------ */

function cleanOrderPatch(patch) {
  const next = {};

  if ("status" in patch) next.status = oneOf(patch.status, ORDER_STATUSES, "status", "Please choose a valid order status.");
  if ("isFake" in patch) next.isFake = Boolean(patch.isFake);
  return next;
}

/**
 * Updates the status of an order the website created.
 * Anything else is ignored.
 */
export async function updateOrder(id, patch) {
  const order = await db.orders.get(id);
  if (!order) throw new RepoError("This order is not on this phone yet.");

  const next = cleanOrderPatch(patch);
  const removingFakeMark = next.isFake === false;
  if ((order.isFake || next.isFake === true) && !removingFakeMark) {
    next.status = "cancelled";
  }
  const changes = changedFields(order, next);
  if (!Object.keys(changes).length) return id;

  await writeLocalAndQueue({ table: "orders", rowId: id, isNew: false, data: changes });
  return id;
}

export const setOrderStatus = (id, status, extra = {}) => updateOrder(id, { ...extra, status });

/* ------------------------------------------------------------------ */
/* Reading helper for orders                                           */
/* ------------------------------------------------------------------ */

function parseJSON(value, fallback) {
  if (typeof value !== "string" || !value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

/** An order from the local database with its `customer` and `items` columns opened up. */
export function parseOrder(order) {
  if (!order) return null;
  return { ...order, customer: parseJSON(order.customer, {}), items: parseJSON(order.items, []) };
}