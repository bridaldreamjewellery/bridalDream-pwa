// Helpers for the Appwrite "Sales" table (discounts). Pure functions, no database access.
export const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;

const DAY = 86_400_000;

/** Appwrite arrays can arrive as real arrays or as JSON text; always give back an array. */
export function asList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export const fmtDate = (iso) =>
  iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" })
    : "—";

/** draft | live | scheduled | paused | ended */
export function saleStatus(sale, now = Date.now()) {
  if (sale.status === "draft") return "draft";
  const start = Date.parse(sale.startsAt);
  const end = Date.parse(sale.endsAt);
  if (!Number.isNaN(end) && end < now) return "ended";
  if (sale.active === false) return "paused";
  if (!Number.isNaN(start) && start > now) return "scheduled";
  return "live";
}

export const STATUS_META = {
  draft: { label: "Draft", tone: "accent" },
  live: { label: "Live", tone: "success" },
  scheduled: { label: "Scheduled", tone: "accent" },
  paused: { label: "Paused", tone: "warning" },
  ended: { label: "Ended", tone: "neutral" },
};
export const STATUS_RANK = { draft: 0, live: 1, scheduled: 2, paused: 3, ended: 4 };

export function formatDiscount(sale) {
  const value = Number(sale.discountValue || 0);
  return sale.discountType === "fixed" ? `${rs(value)} off` : `${value}% off`;
}

export function describeScope(sale) {
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  switch (sale.scope) {
    case "category": {
      const list = asList(sale.categories);
      return list.length ? list.join(", ") : "No categories chosen";
    }
    case "group": {
      const list = asList(sale.groups);
      return list.length ? list.join(", ") : "No groups chosen";
    }
    case "products":
      return plural(asList(sale.productIds).length, "product");
    default:
      return "All products";
  }
}

const daysText = (days, past) => {
  if (days <= 0) return past ? "today" : "today";
  if (days === 1) return past ? "yesterday" : "tomorrow";
  return past ? `${days} days ago` : `in ${days} days`;
};

export function timeNote(sale, status, now = Date.now()) {
  if (status === "draft") return "Unpublished, hidden from the shop";
  const start = Date.parse(sale.startsAt);
  const end = Date.parse(sale.endsAt);
  if (status === "live") return `Ends ${daysText(Math.ceil((end - now) / DAY), false)}`;
  if (status === "scheduled") return `Starts ${daysText(Math.ceil((start - now) / DAY), false)}`;
  if (status === "ended") return `Ended ${daysText(Math.floor((now - end) / DAY), true)}`;
  return "Paused, hidden from the shop";
}

/** 0 to 100: how far through its dates a sale is. */
export function progress(sale, now = Date.now()) {
  const start = Date.parse(sale.startsAt);
  const end = Date.parse(sale.endsAt);
  if (!(end > start)) return 0;
  return Math.min(100, Math.max(0, Math.round(((now - start) / (end - start)) * 100)));
}

export function appliesTo(sale, product) {
  if (asList(sale.excludedProductIds).includes(product.id)) return false;
  if (sale.scope === "category") return asList(sale.categories).includes(product.category);
  if (sale.scope === "group") return asList(sale.groups).includes(product.productGroup);
  if (sale.scope === "products") return asList(sale.productIds).includes(product.id);
  return sale.scope === "all";
}

/**
 * Price of a product after the live sales. Highest priority goes first.
 * A sale that is not "stackable" is the only discount on a product.
 * Returns { price, applied } where applied is the list of sales used.
 */
export function priceWithSales(product, sales, now = Date.now()) {
  const base = Number(product.price || 0);
  const candidates = sales
    .filter((s) => saleStatus(s, now) === "live" && appliesTo(s, product) && base >= Number(s.minOrderAmount || 0))
    .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0));

  let price = base;
  const applied = [];
  for (const sale of candidates) {
    if (applied.length && !(sale.stackable && applied.every((a) => a.stackable))) continue;
    const value = Number(sale.discountValue || 0);
    const next = sale.discountType === "percentage" ? price * (1 - value / 100) : price - value;
    price = Math.min(price, Math.max(0, Math.round(next)));
    applied.push(sale);
  }
  return { price, applied };
}