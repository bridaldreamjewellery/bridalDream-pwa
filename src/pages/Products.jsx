import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import { db } from "../lib/db";
import { useFileUrl } from "../lib/files";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const filters = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "low", label: "Low stock" },
];

function stockLabel(stock) {
  if (stock === 0) return { text: "Out of stock", tone: "text-error" };
  if (stock <= 3) return { text: `Low stock: ${stock} left`, tone: "text-warning" };
  return { text: `In stock: ${stock}`, tone: "text-success" };
}

function ProductRow({ product, onOpen }) {
  const src = useFileUrl(product.thumbnail);
  const stock = stockLabel(product.stock);

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(product.id)}
        className="flex w-full gap-4 p-4 text-left transition-colors hover:bg-accent-soft"
      >
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-alt text-xs text-muted">
          {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : "No photo"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-text">{product.name}</p>
          <p className="text-sm text-muted">{product.category}, {product.sku || "No SKU"}</p>
          <p className={`text-sm ${stock.tone}`}>{stock.text}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-medium text-text">{rs(product.price)}</p>
          {product.status === "archived" && <p className="text-sm text-muted">Archived</p>}
          {product.syncStatus === "pending" && <p className="text-sm text-warning">Waiting to sync</p>}
        </div>
      </button>
    </li>
  );
}

export default function Products() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const products = useLiveQuery(() => db.products.toArray(), [], []);

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    return products
      .filter((product) => {
        const matchesSearch = !q || `${product.name} ${product.sku ?? ""}`.toLowerCase().includes(q);
        const matchesFilter =
          filter === "all" ||
          (filter === "active" && product.status === "active") ||
          (filter === "archived" && product.status === "archived") ||
          (filter === "low" && product.stock > 0 && product.stock <= 3);
        return matchesSearch && matchesFilter;
      })
      .sort((a, b) =>
        String(b.createdAt ?? b.updatedAt ?? "").localeCompare(String(a.createdAt ?? a.updatedAt ?? ""))
      );
  }, [products, search, filter]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">Products</h1>
          <p className="mt-1 text-sm text-muted">{products.length} products on this phone</p>
        </div>
        <ActionButton onClick={() => navigate("/products/new")}>Add product</ActionButton>
      </header>

      <SearchInput value={search} onSearch={setSearch} placeholder="Search by name or SKU" />

      <div className="-mx-6 flex gap-2 overflow-x-auto px-6">
        {filters.map((item) => (
          <ActionButton
            key={item.value}
            size="sm"
            variant={filter === item.value ? "primary" : "secondary"}
            onClick={() => setFilter(item.value)}
          >
            {item.label}
          </ActionButton>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-muted">No products match this view.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {shown.map((product) => (
            <ProductRow key={product.id} product={product} onOpen={(id) => navigate(`/products/${id}`)} />
          ))}
        </ul>
      )}
    </div>
  );
}
