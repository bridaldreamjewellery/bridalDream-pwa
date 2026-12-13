import { Link } from "react-router";

// UI only. Placeholder data: replace with local database data later.
const rs = (n) => `Rs ${n.toLocaleString("en-PK")}`;

const filters = ["Today", "Yesterday", "This week", "All"];
const activeFilter = "Today";

const sales = [
  { id: "s1", receipt: "SH-261213-A1B2-K7Q2", time: "4:35 pm", items: "Kundan bridal har set, Pearl mala x2", payment: "Cash", total: 7650, status: "Completed", waiting: true },
  { id: "s2", receipt: "SH-261213-A1B2-M3P8", time: "2:10 pm", items: "Gold plated bracelet", payment: "Card", total: 850, status: "Completed", waiting: false },
  { id: "s3", receipt: "SH-261213-A1B2-T9R4", time: "11:20 am", items: "Indian kundan set", payment: "Transfer", total: 3500, status: "Voided", waiting: false },
];

export default function SalesHistory() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">Sales</h1>
          <p className="mt-1 text-sm text-muted">Counter sales made in the shop</p>
        </div>
        <Link
          to="/sales/new"
          className="flex min-h-11 shrink-0 items-center rounded-xl bg-accent px-5 font-medium text-on-accent transition-colors hover:bg-accent-hover"
        >
          New sale
        </Link>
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

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-sm text-muted">Sales total</p>
          <p className="mt-1 text-2xl font-semibold">{rs(8500)}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-sm text-muted">Completed sales</p>
          <p className="mt-1 text-2xl font-semibold">2</p>
        </div>
      </div>

      <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
        {sales.map((s) => {
          const voided = s.status === "Voided";
          return (
            <li key={s.id} className="space-y-3 p-4">
              <div className="flex justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{s.receipt}</p>
                  <p className="text-sm text-muted">{s.time}, {s.payment}</p>
                </div>
                <p className={`shrink-0 font-medium ${voided ? "text-muted line-through" : ""}`}>{rs(s.total)}</p>
              </div>
              <p className="text-sm text-muted">{s.items}</p>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2 text-xs font-medium">
                  <span className={`rounded-full px-2 py-0.5 ${voided ? "bg-error/10 text-error" : "bg-success/10 text-success"}`}>{s.status}</span>
                  {s.waiting && <span className="rounded-full bg-warning/10 px-2 py-0.5 text-warning">Waiting to sync</span>}
                </div>
                {!voided && (
                  <button type="button" className="min-h-11 rounded-xl border border-border px-4 text-sm font-medium text-error transition-colors hover:bg-accent-soft">
                    Void sale
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}