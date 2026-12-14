import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import { db } from "../lib/db";
import { parseOrder } from "../lib/repo";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const filters = ["all", "pending", "confirmed", "processing", "dispatched", "delivered", "cancelled"];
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
  const rows = useLiveQuery(() => db.orders.toArray(), [], []);

  const orders = useMemo(() => {
    const q = search.toLowerCase();
    return rows
      .map(parseOrder)
      .filter((order) => {
        const matchesFilter = filter === "all" || order.status === filter;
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
      <div className="-mx-6 flex gap-2 overflow-x-auto px-6">
        {filters.map((value) => (
          <ActionButton key={value} size="sm" variant={filter === value ? "primary" : "secondary"} onClick={() => setFilter(value)}>
            {value === "all" ? "All" : value[0].toUpperCase() + value.slice(1)}
          </ActionButton>
        ))}
      </div>

      {orders.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-muted">No orders match this view.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {orders.map((order) => (
            <li key={order.id}>
              <button
                type="button"
                onClick={() => navigate(`/orders/${order.id}`)}
                className="flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-accent-soft"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-text">{order.customer?.name || "Customer"}</p>
                  <p className="text-sm text-muted">{order.orderNumber}</p>
                  <p className="text-sm text-muted">{order.customer?.city || "No city"}, {order.items?.length ?? 0} items</p>
                  <p className="text-sm text-muted">{order.paymentMethod || "Payment not set"}</p>
                </div>
                <div className="shrink-0 space-y-1 text-right">
                  <p className="font-medium text-text">{rs(order.total)}</p>
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${pill[order.status] ?? "bg-surface-alt text-muted"}`}>
                    {order.status}
                  </span>
                  <p className="text-sm text-muted">{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : ""}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
