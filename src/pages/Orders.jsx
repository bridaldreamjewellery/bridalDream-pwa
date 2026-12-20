import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import { db } from "../lib/db";
import { deleteOrder, parseOrder } from "../lib/repo";
import FilterBar from "../components/FilterBar";
import SelectionBar, { toggle } from "../components/SelectionBar";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const filters = ["all", "pending", "confirmed", "processing", "dispatched", "delivered", "cancelled", "fake"];
const pill = {
  pending: "bg-warning/10 text-warning",
  confirmed: "bg-accent-soft text-accent",
  processing: "bg-accent-soft text-accent",
  dispatched: "bg-accent-soft text-accent",
  delivered: "bg-success/10 text-success",
  cancelled: "bg-error/10 text-error",
  returned: "bg-error/10 text-error",
};

export default function Orders() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const rows = useLiveQuery(() => db.orders.toArray(), [], []);

  const orders = useMemo(() => {
    const q = search.toLowerCase();
    return rows
      .map(parseOrder)
      .filter((order) => {
        const matchesFilter = filter === "all" || (filter === "fake" ? order.isFake === true : order.status === filter);
        const text = `${order.orderNumber ?? ""} ${order.customer?.name ?? ""} ${order.customer?.city ?? ""}`.toLowerCase();
        return matchesFilter && (!q || text.includes(q));
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [rows, search, filter]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl">Orders</h1>
        <p className="mt-1 text-sm text-muted">{rows.length} orders on this phone</p>
      </header>

      <SearchInput value={search} onSearch={setSearch} placeholder="Search order or customer" />
      <div className="filter-grad filter-grad-orders"><FilterBar value={filter} onChange={setFilter}
        options={filters.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} /></div>

      <SelectionBar rows={orders} selected={selected} setSelected={setSelected} noun="order" nameOf={(o) => o.orderNumber || o.id} onDelete={deleteOrder} />

      {orders.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-muted">No orders match this view.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {orders.map((order) => (
            <li key={order.id} className="flex items-center first:rounded-t-2xl last:rounded-b-2xl first:[&>button]:rounded-t-2xl last:[&>button]:rounded-b-2xl">
              {selected && (
                <input type="checkbox" className="ml-4 h-5 w-5 shrink-0" checked={selected.has(order.id)}
                  onChange={() => setSelected(toggle(selected, order.id))} aria-label={`Select ${order.orderNumber}`} />
              )}
              <button
                type="button"
                onClick={() => (selected ? setSelected(toggle(selected, order.id)) : navigate(`/orders/${order.id}`))}
                className="relative flex min-w-0 flex-1 items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-accent-soft"
              >
                <div className="min-w-0">
                  <p className={`truncate font-medium text-text ${order.isFake ? "line-through decoration-2" : ""}`}>
                    {order.customer?.name || "Customer"}
                  </p>
                  <p className={`text-sm text-muted ${order.isFake ? "line-through decoration-1" : ""}`}>{order.orderNumber}</p>
                  <p className="text-sm text-muted">{order.customer?.city || "No city"}, {order.items?.length ?? 0} items</p>
                  <p className="text-sm text-muted">{order.paymentMethod || "Payment not set"}</p>
                </div>
                <div className={`shrink-0 space-y-1 text-right ${order.isFake ? "pb-7" : ""}`}>
                  <p className="font-medium text-text">{rs(order.total)}</p>
                  {!order.isFake && (
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${pill[order.status] ?? "bg-surface-alt text-muted"}`}>
                      {order.status}
                    </span>
                  )}
                  <p className="text-sm text-muted">{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : ""}</p>
                </div>
                {order.isFake && (
                  <span className="absolute bottom-2 right-4 rounded-full border border-error bg-error px-2 py-0.5 text-xs font-semibold text-white">
                    Fake order
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}