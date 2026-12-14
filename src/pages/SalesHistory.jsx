import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import { db } from "../lib/db";
import { parseShopSale, voidSale } from "../lib/repo";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;

export default function SalesHistory() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const sales = useLiveQuery(() => db.shop_sales.toArray(), [], []);

  async function voidOne(id) {
    try {
      await voidSale(id);
      setMessage("");
    } catch (error) {
      setMessage(error?.message ?? "Could not void this sale.");
    }
  }

  const rows = sales.map(parseShopSale).sort((a, b) => String(b.soldAt).localeCompare(String(a.soldAt)));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">Counter sales</h1>
          <p className="mt-1 text-sm text-muted">Saved on this phone and synced to Appwrite.</p>
        </div>
        <ActionButton onClick={() => navigate("/sales/new")}>New sale</ActionButton>
      </header>

      {message && <p className="text-sm text-error">{message}</p>}
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-muted">No counter sales are on this phone yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {rows.map((sale) => (
            <li key={sale.id} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-medium">{sale.receiptNumber}</p>
                  <p className="text-sm text-muted">
                    {sale.soldAt ? new Date(sale.soldAt).toLocaleString() : "Time unavailable"}
                  </p>
                  <p className="text-sm text-muted">
                    {sale.itemCount} items · {sale.paymentMethod}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{rs(sale.total)}</p>
                  <p className={`text-sm ${sale.status === "voided" ? "text-error" : "text-success"}`}>
                    {sale.status === "voided" ? "Voided" : "Completed"}
                  </p>
                  {sale.syncStatus !== "synced" && <p className="text-sm text-warning">Waiting to sync</p>}
                </div>
              </div>
              {sale.status !== "voided" && (
                <ActionButton size="sm" variant="secondary" onClick={() => voidOne(sale.id)}>
                  Void sale
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
