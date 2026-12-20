import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { AlertTriangle, BadgePercent, ClipboardList, Package, Plus, Receipt } from "lucide-react";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import { db } from "../lib/db";
import { useFileUrl } from "../lib/files";
import { parseOrder } from "../lib/repo";
import { formatDiscount, rs, saleStatus, timeNote } from "../lib/sales";
import { ListCard, PageHeader, PageShell, Panel, Stat, StatusPill } from "../components/ui";

function LowStockProduct({ product, onOpen }) {
  const src = useFileUrl(product.thumbnail);
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <li key={product.id}>
      <button
        type="button"
        onClick={() => onOpen(product.id)}
        className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-accent-soft min-[360px]:px-4 sm:px-6"
      >
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-alt text-xs text-muted">
          {src && !imageFailed ? (
            <img src={src} alt="" className="h-full w-full object-cover" onError={() => setImageFailed(true)} />
          ) : (
            <Package size={18} aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1 truncate">{product.name}</span>
        <span className="shrink-0 text-sm text-warning">{product.stock} left</span>
      </button>
    </li>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const products = useLiveQuery(() => db.products.toArray(), [], []);
  const orders = useLiveQuery(() => db.orders.toArray(), [], []);
  const sales = useLiveQuery(() => db.sales.toArray(), [], []);

  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 3);
  const toHandle = orders.map(parseOrder).filter((o) => o && ["pending", "confirmed", "processing"].includes(o.status));
  const liveSales = sales.filter((s) => saleStatus(s) === "live");

  return (
    <PageShell className="sm:space-y-8">
      <PageHeader title="Today" subtitle="Calculated from the data saved on this phone." />

      <section aria-label="Summary" className="grid grid-cols-2 gap-2 min-[360px]:gap-3 lg:grid-cols-4">
        <div className="stat-grad stat-grad-gold"><Stat label="Active products" value={products.filter((p) => p.status === "active").length} icon={Package} /></div>
        <div className="stat-grad stat-grad-rose"><Stat label="Low stock" value={lowStock.length} icon={AlertTriangle} /></div>
        <div className="stat-grad stat-grad-lavender"><Stat label="Orders to handle" value={toHandle.length} icon={ClipboardList} /></div>
        <div className="stat-grad stat-grad-green"><Stat label="Live sales" value={liveSales.length} icon={BadgePercent} /></div>
      </section>

      <section aria-label="Quick actions" className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
        <ActionButton icon={Receipt} onClick={() => navigate("/sales/counter/new")} className="w-full">New sale</ActionButton>
        <ActionButton icon={Plus} variant="secondary" onClick={() => navigate("/products/new")} className="w-full">Add product</ActionButton>
        <ActionButton icon={BadgePercent} variant="secondary" onClick={() => navigate("/sales/new")} className="w-full">New discount</ActionButton>
      </section>

      <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
        <Panel flush title="Orders to handle" className="overflow-hidden" action={<ActionButton size="sm" variant="secondary" onClick={() => navigate("/orders")}>See all</ActionButton>}>
          {toHandle.length === 0 ? (
            <p className="px-3 pb-4 text-sm text-muted min-[360px]:px-4 sm:px-6">No orders need attention.</p>
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {toHandle.slice(0, 5).map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/orders/${order.id}`)}
                    className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-3 text-left hover:bg-accent-soft min-[360px]:px-4 sm:px-6"
                  >
                    <span className="min-w-0 flex-1 basis-32">
                      <span className="block truncate font-medium">{order.customer?.name || "Customer"}</span>
                      <span className="block truncate text-sm text-muted">{order.orderNumber}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-medium">{rs(order.total)}</span>
                      <span className="text-xs capitalize text-muted">{order.status}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel flush title="Low stock" className="overflow-hidden">
          {lowStock.length === 0 ? (
            <p className="px-3 pb-4 text-sm text-muted min-[360px]:px-4 sm:px-6">No low-stock products.</p>
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {lowStock.slice(0, 6).map((product) => (
                <LowStockProduct key={product.id} product={product} onOpen={(id) => navigate(`/products/${encodeURIComponent(id)}`)} />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Live sales" className="overflow-hidden" action={<ActionButton size="sm" variant="secondary" onClick={() => navigate("/sales")}>Manage</ActionButton>}>
        {liveSales.length === 0 ? (
          <p className="text-sm text-muted">No sale is running right now.</p>
        ) : (
          <ListCard className="rounded-xl">
            {liveSales.slice(0, 4).map((sale) => (
              <li key={sale.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-3 min-[360px]:px-4">
                <span className="min-w-0 flex-1 basis-32">
                  <span className="block truncate font-medium">{sale.title}</span>
                  <span className="block text-sm text-muted">{timeNote(sale, "live")}</span>
                </span>
                <StatusPill tone="accent">{formatDiscount(sale)}</StatusPill>
              </li>
            ))}
          </ListCard>
        )}
      </Panel>
    </PageShell>
  );
}