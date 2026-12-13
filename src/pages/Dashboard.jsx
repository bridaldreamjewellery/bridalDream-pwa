import { Link } from "react-router";

// UI only. Placeholder data: replace with local database data later.
const rs = (n) => `Rs ${n.toLocaleString("en-PK")}`;

const stats = [
  { label: "Sales today", value: rs(18450) },
  { label: "Counter sales", value: "7" },
  { label: "Orders to handle", value: "3" },
  { label: "Low stock items", value: "5" },
];

const lowStock = [
  { name: "Kundan bridal har set", left: 2 },
  { name: "Pearl mala", left: 3 },
  { name: "Gold plated bracelet", left: 1 },
];

const orders = [
  { id: "o1", number: "BD-261210-K7Q2", customer: "Ayesha Khan", total: 4650, status: "Pending" },
  { id: "o2", number: "BD-261209-M3P8", customer: "Sana Malik", total: 3500, status: "Confirmed" },
  { id: "o3", number: "BD-261208-T9R4", customer: "Hira Ali", total: 850, status: "Pending" },
];

const pill = {
  Pending: "bg-warning/10 text-warning",
  Confirmed: "bg-accent-soft text-accent",
};

const panel = "rounded-2xl border border-border bg-surface";

export default function Dashboard() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-6 py-8">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl">Today</h1>
        <p className="mt-1 text-sm text-muted">Everything here is calculated from data saved on this phone.</p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`${panel} p-4`}>
            <p className="text-sm text-muted">{s.label}</p>
            <p className="mt-1 text-2xl font-semibold">{s.value}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3 sm:flex-row">
        <Link
          to="/sales/new"
          className="flex min-h-11 items-center justify-center rounded-xl bg-accent px-6 font-medium text-on-accent transition-colors hover:bg-accent-hover"
        >
          New sale
        </Link>
        <Link
          to="/products/new"
          className="flex min-h-11 items-center justify-center rounded-xl border border-border px-6 font-medium transition-colors hover:bg-accent-soft"
        >
          Add product
        </Link>
      </section>

      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="mb-3 text-xl font-semibold">Low stock</h2>
          <ul className={`${panel} divide-y divide-border`}>
            {lowStock.map((p) => (
              <li key={p.name} className="flex min-h-11 items-center justify-between gap-4 px-4 py-3">
                <span className="truncate">{p.name}</span>
                <span className="shrink-0 text-sm text-warning">{p.left} left</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Orders to handle</h2>
            <Link to="/orders" className="text-sm font-medium">See all</Link>
          </div>
          <ul className={`${panel} divide-y divide-border`}>
            {orders.map((o) => (
              <li key={o.id}>
                <Link to={`/orders/${o.id}`} className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-accent-soft">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-text">{o.customer}</span>
                    <span className="block text-sm text-muted">{o.number}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-text">{rs(o.total)}</span>
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${pill[o.status]}`}>{o.status}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}