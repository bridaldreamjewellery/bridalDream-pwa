import { Link } from "react-router";

// UI only. Placeholder data: replace with local database data later.
const rs = (n) => `Rs ${n.toLocaleString("en-PK")}`;

const filters = ["All", "Pending", "Confirmed", "Processing", "Dispatched", "Delivered", "Cancelled"];
const activeFilter = "All";

const orders = [
  { id: "o1", number: "BD-261210-K7Q2", customer: "Ayesha Khan", city: "Lahore", items: 2, total: 4650, payment: "Cash on delivery", status: "Pending", date: "10 Dec" },
  { id: "o2", number: "BD-261209-M3P8", customer: "Sana Malik", city: "Karachi", items: 1, total: 3500, payment: "Advance payment", status: "Confirmed", date: "9 Dec" },
  { id: "o3", number: "BD-261208-T9R4", customer: "Hira Ali", city: "Islamabad", items: 3, total: 5200, payment: "Cash on delivery", status: "Dispatched", date: "8 Dec" },
  { id: "o4", number: "BD-261205-P2N6", customer: "Mehwish Raza", city: "Multan", items: 1, total: 850, payment: "Cash on delivery", status: "Cancelled", date: "5 Dec" },
];

const pill = {
  Pending: "bg-warning/10 text-warning",
  Confirmed: "bg-accent-soft text-accent",
  Processing: "bg-accent-soft text-accent",
  Dispatched: "bg-accent-soft text-accent",
  Delivered: "bg-success/10 text-success",
  Cancelled: "bg-error/10 text-error",
  Returned: "bg-error/10 text-error",
};

export default function Orders() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl">Orders</h1>
        <p className="mt-1 text-sm text-muted">Orders placed on the website</p>
      </header>

      <div className="-mx-6 flex gap-2 overflow-x-auto px-6">
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            className={`min-h-11 shrink-0 rounded-xl border px-4 text-sm font-medium transition-colors ${
              f === activeFilter ? "border-accent bg-accent-soft text-accent" : "border-border bg-surface hover:bg-accent-soft"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
        {orders.map((o) => (
          <li key={o.id}>
            <Link to={`/orders/${o.id}`} className="flex items-start justify-between gap-4 p-4 transition-colors hover:bg-accent-soft">
              <div className="min-w-0">
                <p className="truncate font-medium text-text">{o.customer}</p>
                <p className="text-sm text-muted">{o.number}</p>
                <p className="text-sm text-muted">{o.city}, {o.items} {o.items === 1 ? "item" : "items"}</p>
                <p className="text-sm text-muted">{o.payment}</p>
              </div>
              <div className="shrink-0 space-y-1 text-right">
                <p className="font-medium text-text">{rs(o.total)}</p>
                <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${pill[o.status]}`}>{o.status}</span>
                <p className="text-sm text-muted">{o.date}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}