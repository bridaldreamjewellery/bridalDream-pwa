// Helpers for the Appwrite "Sales" table (discount campaigns).
// Columns: title, description, bannerText, badgeLabel, discountType, discountValue,
// scope, categories, groups, productIds, excludedProductIds, minOrderAmount,
// startsAt, endsAt, active, stackable, priority.

export const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;

/** Array columns may arrive as real arrays or as JSON text. Always give back an array. */
export function asList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export const STATUS_META = {
  live: { label: "Live", tone: "success" },
  scheduled: { label: "Scheduled", tone: "accent" },
  paused: { label: "Paused", tone: "warning" },
  ended: { label: "Ended", tone: "neutral" },
};

/** live | scheduled | paused | ended */
export function campaignStatus(campaign, now = Date.now()) {
  const start = campaign.startsAt ? Date.parse(campaign.startsAt) : null;
  const end = campaign.endsAt ? Date.parse(campaign.endsAt) : null;
  if (end && end < now) return "ended";
  if (!campaign.active) return "paused";
  if (start && start > now) return "scheduled";
  return "live";
}

export function fmtDate(iso) {
  if (!iso) return "Not set";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not set";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function formatDiscount(campaign) {
  const value = Number(campaign.discountValue || 0);
  return campaign.discountType === "fixed" ? `${rs(value)} off` : `${value}% off`;
}

export function describeScope(campaign) {
  const categories = asList(campaign.categories);
  const groups = asList(campaign.groups);
  const products = asList(campaign.productIds);
  switch (campaign.scope) {
    case "category":
      return categories.length ? `Categories: ${categories.join(", ")}` : "No categories chosen";
    case "group":
      return groups.length ? `Groups: ${groups.join(", ")}` : "No groups chosen";
    case "products":
      return `${products.length} selected ${products.length === 1 ? "product" : "products"}`;
    default:
      return "All products";
  }
}

const DAY = 86_400_000;

/** "Ends in 3 days", "Starts tomorrow", "Ended 2 days ago". */
export function timeNote(campaign, status = campaignStatus(campaign), now = Date.now()) {
  const plural = (n) => `${n} ${n === 1 ? "day" : "days"}`;
  if (status === "scheduled" && campaign.startsAt) {
    const days = Math.ceil((Date.parse(campaign.startsAt) - now) / DAY);
    return days <= 1 ? "Starts tomorrow" : `Starts in ${plural(days)}`;
  }
  if (status === "ended" && campaign.endsAt) {
    const days = Math.floor((now - Date.parse(campaign.endsAt)) / DAY);
    return days < 1 ? "Ended today" : `Ended ${plural(days)} ago`;
  }
  if (campaign.endsAt) {
    const days = Math.ceil((Date.parse(campaign.endsAt) - now) / DAY);
    return days <= 1 ? "Ends today" : `Ends in ${plural(days)}`;
  }
  return "";
}

/** Does this campaign discount this product right now? */
export function appliesTo(campaign, product, now = Date.now()) {
  if (campaignStatus(campaign, now) !== "live") return false;
  if (asList(campaign.excludedProductIds).includes(product.id)) return false;
  if (Number(campaign.minOrderAmount || 0) > Number(product.price || 0)) return false;
  if (campaign.scope === "category") return asList(campaign.categories).includes(product.category);
  if (campaign.scope === "group") return asList(campaign.groups).includes(product.productGroup);
  if (campaign.scope === "products") return asList(campaign.productIds).includes(product.id);
  return campaign.scope === "all";
}

/**
 * Price after campaigns. Highest priority first; a campaign that is not
 * "stackable" is the last one applied.
 */
export function priceWithCampaigns(product, campaigns) {
  let price = Number(product.price || 0);
  const applied = [];
  const eligible = campaigns
    .filter((campaign) => appliesTo(campaign, product))
    .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0));

  for (const campaign of eligible) {
    const value = Number(campaign.discountValue || 0);
    const next = campaign.discountType === "fixed" ? price - value : price * (1 - value / 100);
    const discounted = Math.min(price, Math.max(0, Math.round(next)));
    if (discounted < price) applied.push(campaign);
    price = discounted;
    if (!campaign.stackable) break;
  }
  return { price, applied };
}

export const campaignPrice = (product, campaigns) => priceWithCampaigns(product, campaigns).price;