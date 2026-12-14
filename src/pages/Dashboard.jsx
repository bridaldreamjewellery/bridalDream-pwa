import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, BadgePercent, ClipboardList, Package } from "lucide-react";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import StatTile from "../ui/graphs/StatTile";
import { db } from "../lib/db";
import { parseOrder } from "../lib/repo";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const panel = "rounded-2xl border border-border bg-surface";

export default function Dashboard() {
  const navigate = useNavigate();
  const products = useLiveQuery(() => db.products.toArray(), [], []);
  const orders = useLiveQuery(() => db.orders.toArray(), [], []);
  const campaigns = useLiveQuery(() => db.sales.toArray(), [], []);
  const lowStock = products.filter((product) => product.stock > 0 && product.stock <= 3);
  const toHandle = orders.map(parseOrder).filter((order) => ["pending", "confirmed", "processing"].includes(order.status));
  const activeCampaigns = campaigns.filter((campaign) => campaign.active);
  const stats = [
    { label: "Active products", value: products.filter((p) => p.status === "active").length, icon: Package },
    { label: "Low stock items", value: lowStock.length, icon: AlertTriangle },
    { label: "Orders to handle", value: toHandle.length, icon: ClipboardList },
    { label: "Active campaigns", value: activeCampaigns.length, icon: BadgePercent },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-6 py-8">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl">Today</h1>
        <p className="mt-1 text-sm text-muted">Everything here is calculated from data saved on this phone.</p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <StatTile
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={stat.icon}
            format={(number) => number.toLocaleString("en-PK")}
          />
        ))}
      </section>

      <section className="flex flex-col gap-3 sm:flex-row">
        <ActionButton onClick={() => navigate("/sales/new")}>New sale</ActionButton>
        <ActionButton variant="secondary" onClick={() => navigate("/products/new")}>Add product</ActionButton>
        <ActionButton variant="secondary" onClick={() => navigate("/campaigns")}>Campaigns</ActionButton>
      </section>

      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="mb-3 text-xl font-semibold">Low stock</h2>
          {lowStock.length === 0 ? (
            <p className={`${panel} p-4 text-muted`}>No low-stock products.</p>
          ) : (
            <ul className={`${panel} divide-y divide-border`}>
              {lowStock.map((product) => (
                <li key={product.id} className="flex min-h-11 items-center justify-between gap-4 px-4 py-3">
                  <span className="truncate">{product.name}</span>
                  <span className="shrink-0 text-sm text-warning">{product.stock} left</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Orders to handle</h2>
            <ActionButton variant="ghost" size="sm" onClick={() => navigate("/orders")}>See all</ActionButton>
          </div>
          {toHandle.length === 0 ? (
            <p className={`${panel} p-4 text-muted`}>No orders need attention.</p>
          ) : (
            <ul className={`${panel} divide-y divide-border`}>
              {toHandle.slice(0, 5).map((order) => (
                <li key={order.id}>
                  <button type="button" onClick={() => navigate(`/orders/${order.id}`)} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-accent-soft">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{order.customer?.name || "Customer"}</span>
                      <span className="block text-sm text-muted">{order.orderNumber}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block">{rs(order.total)}</span>
                      <span className="text-xs text-muted">{order.status}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
