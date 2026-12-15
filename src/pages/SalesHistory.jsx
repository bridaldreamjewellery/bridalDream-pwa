import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, Receipt, ShoppingBag, Wallet } from "lucide-react";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import { db } from "../lib/db";
import { parseShopSale, voidSale } from "../lib/repo";
import { rs } from "../lib/sales";
import { EmptyState, PageHeader, PageShell, SalesTabs, Stat, StatusPill } from "../components/ui";

const sameDay = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString();

/** Counter sales: things sold in the shop, saved on this phone. */
export default function SalesHistory() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const sales = useLiveQuery(() => db.shop_sales.toArray(), [], []);

  async function voidOne(id) {
    try {
      await voidSale(id);
      setMessage("");
    } catch (error) {
      setMessage(error?.message ?? "Could not void this sale.");
    } finally {
      setConfirmId(null);
    }
  }

  const rows = sales.map(parseShopSale).sort((a, b) => String(b.soldAt).localeCompare(String(a.soldAt)));
  const today = rows.filter((s) => s.status !== "voided" && sameDay(s.soldAt));
  const todayTotal = today.reduce((sum, s) => sum + Number(s.total || 0), 0);

  return (
    <PageShell>
      <PageHeader
        title="Sales"
        subtitle="Counter sales saved on this phone"
        action={<ActionButton icon={Plus} onClick={() => navigate("/sales/counter/new")}>New counter sale</ActionButton>}
      />
      <SalesTabs current="counter" />

      <section aria-label="Today" className="grid grid-cols-2 gap-2 min-[360px]:gap-3">
        <Stat label="Sold today" value={rs(todayTotal)} icon={Wallet} />
        <Stat label="Sales today" value={today.length} icon={ShoppingBag} />
      </section>

      {message && <p role="alert" className="text-sm text-error">{message}</p>}

      {rows.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No counter sales yet"
          text="Sales you record in the shop will appear here."
          action={<ActionButton onClick={() => navigate("/sales/counter/new")}>New counter sale</ActionButton>}
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {rows.map((sale) => {
            const voided = sale.status === "voided";
            return (
              <li key={sale.id} className="space-y-3 p-3 min-[360px]:p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0 flex-1 basis-36">
                    <p className="break-words font-medium">{sale.receiptNumber}</p>
                    <p className="text-sm text-muted">
                      {sale.soldAt ? new Date(sale.soldAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }) : "Time unavailable"}
                    </p>
                    <p className="text-sm capitalize text-muted">{sale.itemCount} items · {sale.paymentMethod}</p>
                  </div>
                  <div className="shrink-0 space-y-1 text-right">
                    <p className={`font-semibold ${voided ? "text-muted line-through" : ""}`}>{rs(sale.total)}</p>
                    <StatusPill tone={voided ? "error" : "success"}>{voided ? "Voided" : "Completed"}</StatusPill>
                    {sale.syncStatus !== "synced" && <p className="text-xs text-warning">Waiting to sync</p>}
                  </div>
                </div>

                {!voided &&
                  (confirmId === sale.id ? (
                    <div className="flex flex-col gap-2 rounded-xl bg-error/10 p-3 min-[360px]:flex-row min-[360px]:items-center min-[360px]:justify-between">
                      <p className="text-sm text-error">Void this sale and put the stock back?</p>
                      <div className="flex gap-2">
                        <ActionButton size="sm" variant="secondary" onClick={() => setConfirmId(null)}>Keep</ActionButton>
                        <ActionButton size="sm" onClick={() => voidOne(sale.id)}>Void</ActionButton>
                      </div>
                    </div>
                  ) : (
                    <ActionButton size="sm" variant="secondary" onClick={() => setConfirmId(sale.id)}>Void sale</ActionButton>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}