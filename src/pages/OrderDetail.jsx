import { Link } from "react-router";

// UI only. One placeholder order. Real data and saving come later.
const rs = (n) => `Rs ${n.toLocaleString("en-PK")}`;
const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-4 text-base text-text placeholder:text-muted";
const panel = "rounded-2xl border border-border bg-surface p-6";

const statuses = ["Pending", "Confirmed", "Processing", "Dispatched", "Delivered", "Cancelled", "Returned"];

const order = {
  number: "BD-261210-K7Q2",
  status: "Pending",
  placedAt: "10 Dec 2026, 6:42 pm",
  customer: {
    name: "Ayesha Khan",
    phone: "0300 1234567",
    whatsapp: "0300 1234567",
    city: "Lahore",
    address: "House 12, Street 4, Gulberg III",
    notes: "Please call before delivery.",
  },
  items: [
    { name: "Kundan bridal har set", color: "Gold", qty: 1, unit: 4650 },
    { name: "Pearl mala", color: null, qty: 2, unit: 1500 },
  ],
  subtotal: 7650,
  discount: 250,
  delivery: 0,
  paymentMethod: "Cash on delivery",
  paymentStatus: "Pending",
  dates: [
    { label: "Placed", value: "10 Dec" },
    { label: "Confirmed", value: "Not yet" },
    { label: "Dispatched", value: "Not yet" },
    { label: "Delivered", value: "Not yet" },
  ],
};

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

export default function OrderDetail() {
  const total = order.subtotal - order.discount + order.delivery;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header>
        <Link to="/orders" className="text-sm font-medium">Back to orders</Link>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">{order.number}</h1>
        <p className="mt-1 text-sm text-muted">
          Placed {order.placedAt}.{" "}
          <span className="rounded-full bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning">{order.status}</span>
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <section className={`${panel} space-y-3`}>
          <h2 className="text-xl font-semibold">Customer</h2>
          <dl className="space-y-2">
            <Row label="Name" value={order.customer.name} />
            <Row label="Phone" value={<a href="tel:03001234567">{order.customer.phone}</a>} />
            <Row label="WhatsApp" value={order.customer.whatsapp} />
            <Row label="City" value={order.customer.city} />
            <Row label="Address" value={order.customer.address} />
            <Row label="Notes" value={order.customer.notes} />
          </dl>
        </section>

        <section className={`${panel} space-y-3`}>
          <h2 className="text-xl font-semibold">Items</h2>
          <ul className="divide-y divide-border">
            {order.items.map((i) => (
              <li key={i.name} className="flex justify-between gap-4 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.name}</p>
                  <p className="text-sm text-muted">{i.color ? `${i.color}, ` : ""}{i.qty} x {rs(i.unit)}</p>
                </div>
                <p className="shrink-0">{rs(i.qty * i.unit)}</p>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-border pt-3">
            <Row label="Subtotal" value={rs(order.subtotal)} />
            <Row label="Discount" value={`− ${rs(order.discount)}`} />
            <Row label="Delivery" value={order.delivery ? rs(order.delivery) : "Free"} />
            <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{rs(total)}</dd></div>
            <Row label="Payment" value={order.paymentMethod} />
            <Row label="Payment status" value={order.paymentStatus} />
          </dl>
        </section>
      </div>

      <section className={`${panel} space-y-3`}>
        <h2 className="text-xl font-semibold">Dates</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {order.dates.map((d) => (
            <div key={d.label}>
              <dt className="text-sm text-muted">{d.label}</dt>
              <dd>{d.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <form onSubmit={(e) => e.preventDefault()} className={`${panel} space-y-4`}>
        <h2 className="text-xl font-semibold">Update order</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Status</span>
            <select className={inputClass} defaultValue={order.status}>
              {statuses.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Advance received (Rs)</span>
            <input inputMode="numeric" className={inputClass} placeholder="0" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Courier</span>
            <input className={inputClass} placeholder="Courier name" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Tracking number</span>
            <input className={inputClass} placeholder="Tracking number" />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Reason for cancelling</span>
          <textarea rows={3} className={`${inputClass} py-3`} placeholder="Only needed if the order is cancelled" />
        </label>
        <p className="text-sm text-muted">Changes are saved on this phone first, then sent when you are online.</p>
        <button type="submit" className="min-h-11 rounded-xl bg-accent px-6 font-medium text-on-accent transition-colors hover:bg-accent-hover">
          Save changes
        </button>
      </form>
    </div>
  );
}