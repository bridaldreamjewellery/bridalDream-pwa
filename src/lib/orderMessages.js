// src/lib/orderMessages.js
// Message templates for website orders. Edit the wording here.

export const SHOP_NAME = "Bridal Dream Jewellery";

// Product pages on the shop live at <SHOP_URL>/<productId>
export const SHOP_URL = "https://bridal-dream-jewellery.vercel.app";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;

export const TEMPLATES = [
  {
    value: "pending",
    label: "Order received",
    subject: "We received your order",
    body: (o) => `We have received your order ${o.number}.\n\n${o.items}\n\n${o.summary}\n\nDelivery address: ${o.address}\n\nPlease reply to confirm these details are correct.`,
  },
  {
    value: "confirmed",
    label: "Order confirmed",
    subject: "Your order is confirmed",
    body: (o) => `Your order ${o.number} is confirmed.\n\n${o.items}\n\n${o.summary}\n\nDelivery address: ${o.address}`,
  },
  {
    value: "processing",
    label: "Being prepared",
    subject: "Your order is being prepared",
    body: (o) => `We are now preparing your order ${o.number}.\n\n${o.items}\n\nWe will message you when it is dispatched.`,
  },
  {
    value: "dispatched",
    label: "Dispatched",
    subject: "Your order is on the way",
    body: (o) => `Your order ${o.number} has been dispatched.\n\n${o.items}\n\n${o.summary}\n\nDelivery address: ${o.address}\nPlease keep your phone on so the rider can reach you.`,
  },
  {
    value: "delivered",
    label: "Delivered and thank you",
    subject: "Thank you for your order",
    body: (o) => `Your order ${o.number} has been delivered.\n\n${o.items}\n\nThank you for shopping with us. We would love to hear what you think.`,
  },
  {
    value: "cancelled",
    label: "Cancelled",
    subject: "Your order was cancelled",
    body: (o) => `Your order ${o.number} has been cancelled.\n\n${o.items}\n\nPlease reply if you have any questions or would like to order again.`,
  },
  {
    value: "returned",
    label: "Return received",
    subject: "Your return",
    body: (o) => `We have recorded the return of your order ${o.number}.\n\n${o.items}\n\nPlease reply so we can arrange the next step with you.`,
  },
];

/** First value that is a real number. */
const num = (...values) => {
  const found = values.find((v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)));
  return found === undefined ? null : Number(found);
};

/**
 * Turns the order's saved items into one reliable shape, joined with the product on this phone.
 * The price is always the price saved on the order, never today's product price.
 */
export function resolveItems(items, products = []) {
  return (Array.isArray(items) ? items : []).map((item, index) => {
    const ids = [item.productId, item.product_id, item.id, item.$id].filter(Boolean);
    let product = products.find((p) => ids.includes(p.id)) ?? products.find((p) => item.slug && p.slug === item.slug);
    if (!product) {
      // by name only when exactly one product has that name, so the wrong one is never shown
      const sameName = products.filter((p) => p.name === item.name);
      if (sameName.length === 1) product = sameName[0];
    }

    const productId = product?.id ?? item.productId ?? item.product_id ?? null;
    const qty = num(item.qty, item.quantity) ?? 1;
    const unit = num(item.unit, item.finalPrice, item.price, item.unitPrice);
    const images = [...new Set([product?.thumbnail, ...(product?.images ?? [])].filter(Boolean))];

    return {
      key: `${index}-${productId ?? item.name}`,
      name: item.name ?? product?.name ?? "Product",
      color: item.color ?? null,
      sku: item.sku ?? product?.sku ?? null,
      material: product?.material ?? null,
      size: product?.sizeInfo ?? null,
      qty,
      unit,
      total: unit === null ? null : qty * unit,
      images,
      link: productId ? `${SHOP_URL}/${encodeURIComponent(productId)}` : null,
    };
  });
}

/** Problems with the order's numbers. Shown to the shop only, never put in a message. */
export function checkTotals(order, lines) {
  const problems = [];
  if (lines.some((l) => l.unit === null)) return ["An item has no saved price."];
  const sum = lines.reduce((t, l) => t + l.total, 0);
  const subtotal = num(order.subtotal);
  const total = num(order.total);
  if (subtotal !== null && subtotal !== sum) problems.push(`Items add up to ${rs(sum)}, but the subtotal says ${rs(subtotal)}.`);
  const expected = (subtotal ?? sum) - (num(order.discount) ?? 0) + (num(order.delivery) ?? 0);
  if (total !== null && total !== expected) {
    problems.push(`Subtotal - discount + delivery is ${rs(expected)}, but the total says ${rs(total)}.`);
  }
  return problems;
}

/** One block of text per item, with its link above the details. */
function itemLines(items, products) {
  return resolveItems(items, products)
    .map((l) =>
      [
        `• ${l.name}`,
        l.link,
        l.color && `  Colour: ${l.color}`,
        l.sku && `  Code: ${l.sku}`,
        l.material && `  Material: ${l.material}`,
        l.size && `  Size: ${l.size}`,
        l.unit === null ? `  Quantity: ${l.qty}` : `  ${l.qty} x ${rs(l.unit)} = ${rs(l.total)}`,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}

export function buildMessage(templateValue, order, products = []) {
  const template = TEMPLATES.find((t) => t.value === templateValue) ?? TEMPLATES[0];
  const customer = order.customer ?? {};
  const summary = [
    `Subtotal: ${rs(order.subtotal)}`,
    Number(order.discount) > 0 && `Discount: - ${rs(order.discount)}`,
    `Delivery: ${order.delivery ? rs(order.delivery) : "Free"}`,
    `Total: ${rs(order.total)}`,
    order.paymentMethod && `Payment: ${order.paymentMethod}`,
  ].filter(Boolean).join("\n");

  const text = template.body({
    number: order.orderNumber ?? "",
    items: itemLines(order.items, products),
    summary,
    address: [customer.address, customer.city].filter(Boolean).join(", ") || "not given",
  });

  return {
    subject: `${template.subject} (${order.orderNumber ?? ""}) - ${SHOP_NAME}`,
    body: `Assalam o Alaikum ${customer.name || ""},\n\n${text}\n\n${SHOP_NAME}`.replace(" ,", ","),
  };
}

/** Pakistani number -> the form wa.me needs (92...). Returns null if it is not usable. */
export function whatsappNumber(phone) {
  let digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  else if (digits.length === 10 && digits.startsWith("3")) digits = `92${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}