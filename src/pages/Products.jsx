import { Link } from "react-router";

// UI only. Placeholder data: replace with local database data later.
const rs = (n) => `Rs ${n.toLocaleString("en-PK")}`;

const filters = ["All", "Active", "Archived", "Low stock"];
const activeFilter = "All";

const products = [
  { id: "p1", name: "Kundan bridal har set", sku: "HS-014", category: "Har sets", price: 4650, stock: 6, status: "Active", waiting: false },
  { id: "p2", name: "Pearl mala", sku: "ML-007", category: "Mala", price: 1500, stock: 2, status: "Active", waiting: true },
  { id: "p3", name: "Gold plated bracelet", sku: "BR-021", category: "Bracelets", price: 850, stock: 0, status: "Active", waiting: false },
  { id: "p4", name: "Indian kundan set", sku: "KS-003", category: "Kundan sets", price: 3500, stock: 9, status: "Archived", waiting: false },
];

function stockLabel(stock) {
  if (stock === 0) return { text: "Out of stock", tone: "text-error" };
  if (stock <= 3) return { text: `Low stock: ${stock} left`, tone: "text-warning" };
  return { text: `In stock: ${stock}`, tone: "text-success" };
}

export default function Products() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">Products</h1>
          <p className="mt-1 text-sm text-muted">{products.length} products on this phone</p>
        </div>
        <Link
          to="/products/new"
          className="flex min-h-11 shrink-0 items-center rounded-xl bg-accent px-5 font-medium text-on-accent transition-colors hover:bg-accent-hover"
        >
          Add product
        </Link>
      </header>

      <input
        type="search"
        placeholder="Search by name or SKU"
        className="min-h-11 w-full rounded-xl border border-border bg-surface px-4 text-base text-text placeholder:text-muted"
      />

      <div className="-mx-6 flex gap-2 overflow-x-auto px-6">
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            className={`min-h-11 shrink-0 rounded-xl border px-4 text-sm font-medium transition-colors ${
              f === activeFilter
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface hover:bg-accent-soft"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
        {products.map((p) => {
          const stock = stockLabel(p.stock);
          return (
            <li key={p.id}>
              <Link to={`/products/${p.id}`} className="flex gap-4 p-4 transition-colors hover:bg-accent-soft">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-xs text-muted">
                  Photo
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-text">{p.name}</p>
                  <p className="text-sm text-muted">{p.category}, {p.sku}</p>
                  <p className={`text-sm ${stock.tone}`}>{stock.text}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-medium text-text">{rs(p.price)}</p>
                  {p.status === "Archived" && <p className="text-sm text-muted">Archived</p>}
                  {p.waiting && <p className="text-sm text-warning">Waiting to sync</p>}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}