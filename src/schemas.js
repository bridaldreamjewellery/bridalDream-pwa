// src/schemas.js
import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email."),
  password: z.string().min(1, "Please enter your password."),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Please enter the product name.").max(150),
  sku: z.string().trim().max(60),
  category: z.string().trim().min(1, "Please choose a category."),
  productGroup: z.string().trim().max(80),
  description: z.string().trim().max(4000),
  tags: z.array(z.string().trim().min(1).max(40)).max(50),
  price: z.coerce.number().int("Please enter a whole number.").min(0),
  compareAtPrice: z.union([z.literal(""), z.coerce.number().int().min(0)]).transform((value) => value === "" ? null : value),
  colors: z.array(z.string().trim().min(1).max(40)).max(50),
  stock: z.coerce.number().int("Please enter a whole number.").min(0),
  inStock: z.boolean(),
  featured: z.boolean(),
  newArrival: z.boolean(),
  returnable: z.boolean(),
  returnWindowDays: z.coerce.number().int().min(0).max(60),
  material: z.string().trim().max(100),
  sizeInfo: z.string().trim().max(100),
  thumbnail: z.string().trim().max(255),
  images: z.array(z.string().trim().min(1).max(255)).max(50),
  status: z.enum(["active", "draft", "archived"]),
  sortOrder: z.coerce.number().int("Please enter a whole number.").min(-100000).max(100000000),
});

export const orderSchema = z.object({
  status: z.enum(["pending", "confirmed", "processing", "dispatched", "delivered", "cancelled", "returned"]),
});

/* ---- Sales (discounts). Limits match the Appwrite Sales table. ---- */
const whole = (message = "Enter a whole number.") =>
  z.coerce.number({ invalid_type_error: message, error: message }).int(message);

export const saleSchema = z
  .object({
    title: z.string().trim().min(2, "Enter a name for this sale.").max(120, "Name can be at most 120 characters."),
    description: z.string().trim().max(500, "Description can be at most 500 characters."),
    bannerText: z.string().trim().max(160, "Banner text can be at most 160 characters."),
    badgeLabel: z.string().trim().max(40, "Badge label can be at most 40 characters."),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: whole().min(1, "Enter a discount of at least 1."),
    minOrderAmount: whole().min(0, "This cannot be negative."),
    categories: z.array(z.string()),
    groups: z.array(z.string()),
    productIds: z.array(z.string()).max(100, "A sale can include at most 100 products."),
    excludedProductIds: z.array(z.string()),
    startsAt: z.string().min(1, "Choose a start date."),
    endsAt: z.string().min(1, "Choose an end date."),
    active: z.boolean(),
    stackable: z.boolean(),
    priority: whole().min(-1000, "Lowest is -1000.").max(1000, "Highest is 1000."),
  })
  .superRefine((v, ctx) => {
    const add = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.discountType === "percentage" && v.discountValue > 100) add("discountValue", "A percentage cannot be more than 100.");
    if (v.startsAt && v.endsAt && v.endsAt < v.startsAt) add("endsAt", "The end date must be on or after the start date.");
    if ((v.categories.length || v.groups.length) && v.productIds.length === 0) {
      add("productIds", "No products are selected. Choose a different category or group, or pick products.");
    }
  });