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
  paymentStatus: z.enum(["pending", "advance_requested", "advance_received", "paid", "refunded"]),
  courier: z.string().trim().max(60),
  trackingNumber: z.string().trim().max(80),
  cancelReason: z.string().trim().max(300),
});

export const campaignSchema = z.object({
  title: z.string().trim().min(2, "Please enter a title.").max(120),
  description: z.string().trim().max(500),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.coerce.number().int("Please enter a whole number.").min(1),
  scope: z.literal("all"),
  startsAt: z.string().min(1, "Please choose a start date."),
  endsAt: z.string().min(1, "Please choose an end date."),
  active: z.boolean(),
});

export const counterSaleSchema = z.object({
  paymentMethod: z.enum(["cash", "card", "transfer", "credit"]),
  customerName: z.string().trim().max(100),
  customerPhone: z.string().trim().max(20),
  note: z.string().trim().max(500),
});
