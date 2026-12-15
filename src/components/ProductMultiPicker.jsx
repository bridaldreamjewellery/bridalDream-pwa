import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import SearchInput from "../ui/custom/inputs/SearchInput";
import { db } from "../lib/db";
import { rs } from "../lib/sales";

/** Search the products on this phone and tick any number of them. value = array of product ids. */
export default function ProductMultiPicker({ value, onChange, label }) {
  const [search, setSearch] = useState("");
  const products = useLiveQuery(() => db.products.toArray(), [], []);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => !q || `${p.name} ${p.sku ?? ""} ${p.category ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }, [products, search]);

  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <div className="space-y-3">
      <SearchInput value={search} onSearch={setSearch} placeholder="Search by name, SKU or category" />
      <p className="text-sm text-muted" aria-live="polite">
        {value.length} selected
        {value.length > 0 && (
          <>
            {" · "}
            <button type="button" className="font-medium text-accent" onClick={() => onChange([])}>
              Clear
            </button>
          </>
        )}
      </p>
      <ul aria-label={label} className="max-h-64 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-bg">
        {shown.length === 0 && <li className="p-4 text-sm text-muted">No products match.</li>}
        {shown.map((product) => (
          <li key={product.id}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-accent-soft">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 accent-accent"
                checked={value.includes(product.id)}
                onChange={() => toggle(product.id)}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{product.name}</span>
                <span className="block truncate text-xs text-muted">
                  {[product.category, product.sku, rs(product.price)].filter(Boolean).join(" · ")}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}