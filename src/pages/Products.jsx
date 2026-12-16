import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import { db } from "../lib/db";
import { deliveryKey } from "../lib/delivery";
import { useFileUrl } from "../lib/files";
import SelectionBar, { toggle } from "../components/SelectionBar";
import { deleteFormDraft, deleteProduct } from "../lib/repo";
import { retryAllFailed, syncNow } from "../lib/sync";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const filters = [
  { value: "all", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "low", label: "Low stock" },
];

function stockLabel(stock) {
  if (stock === 0) return { text: "Out of stock", tone: "text-error" };
  if (stock <= 3) return { text: `Low stock: ${stock} left`, tone: "text-warning" };
  return { text: `In stock: ${stock}`, tone: "text-success" };
}

function ProductRow({ product, problem, onOpen, checked, onDelete }) {
  const src = useFileUrl(product.thumbnail);
  const stock = stockLabel(product.stock);
  const delivery = product[deliveryKey(product)];

  return (
    <li className={`flex items-center${product.status === "draft" ? " bg-accent-soft" : ""}`}>
      {checked !== null && (
        <input type="checkbox" className="ml-4 h-5 w-5 shrink-0" checked={checked} onChange={() => onOpen(product.id)} aria-label={`Select ${product.name}`} />
      )}
      <button
        type="button"
        onClick={() => onOpen(product.id)}
        className="flex min-w-0 flex-1 gap-4 p-4 text-left transition-colors hover:bg-accent-soft"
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
          {Number.isInteger(delivery) && (
            <p className="text-sm text-muted">{delivery === 0 ? "Free delivery" : `Delivery ${rs(delivery)}`}</p>
          )}
          {product.status === "archived" && <p className="text-sm text-muted">Archived</p>}
          {product.status === "draft" && <p className="text-sm text-accent">Unpublished draft</p>}
          {problem ? (
            <p className="text-sm text-error">Sync problem</p>
          ) : (
            product.syncStatus === "pending" && <p className="text-sm text-warning">Waiting to sync</p>
          )}
        </div>
      </button>
      {product.status === "draft" && (
        <ActionButton
          size="sm"
          variant="secondary"
          className="mr-3"
          onClick={onDelete}
          aria-label={`Delete draft ${product.name}`}
        >
          Delete draft
        </ActionButton>
      )}
    </li>
  );
}

function LocalDraftRow({ draft, onContinue, onDiscard, onDeleteItem }) {
  const values = draft.values ?? {};
  const linkedId = draft.targetId ?? draft.remoteId;

  return (
    <li className="space-y-3 bg-accent-soft p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium text-text">{values.name?.trim() || "Untitled product"}</p>
          <p className="text-sm text-muted">{values.category || "Category not set"} · {values.sku || "No SKU"}</p>
          <p className="mt-1 text-sm font-medium text-accent">
            {draft.targetId ? "Unsaved edits" : draft.localOnly ? "Device-only draft" : "Local draft"}
            {draft.remoteId && !draft.targetId ? " · Appwrite draft" : ""}
          </p>
        </div>
        <p className="shrink-0 text-right font-medium text-text">{rs(values.price)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionButton size="sm" onClick={onContinue}>Continue</ActionButton>
        <ActionButton size="sm" variant="secondary" onClick={onDiscard}>Discard local draft</ActionButton>
        {linkedId && (
          <ActionButton size="sm" variant="secondary" onClick={onDeleteItem}>Delete Appwrite item</ActionButton>
        )}
      </div>
    </li>
  );
}

export default function Products() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const products = useLiveQuery(() => db.products.toArray(), [], []);
  const formDrafts = useLiveQuery(
    () => db.form_drafts.where("type").equals("product").toArray(),
    [],
    [],
  );

  const outbox = useLiveQuery(() => db.outbox.toArray(), [], []);
  const problems = outbox.filter((l) => l.lastError && (l.table === "products" || l.table === "files"));
  const hasProblem = (p) =>
    problems.some((l) =>
      l.table === "products" ? l.rowId === p.id : p.thumbnail === l.rowId || p.images?.includes(l.rowId)
    );

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    const representedIds = new Set(
      formDrafts.flatMap((draft) => [draft.targetId, draft.remoteId]).filter(Boolean),
    );
    return products
      .filter((product) => {
        const matchesSearch = !q || `${product.name} ${product.sku ?? ""}`.toLowerCase().includes(q);
        const matchesFilter =
          filter === "all" ||
          (filter === "draft" && product.status === "draft") ||
          (filter === "active" && product.status === "active") ||
          (filter === "archived" && product.status === "archived") ||
          (filter === "low" && product.stock > 0 && product.stock <= 3);
        return matchesSearch && matchesFilter && !representedIds.has(product.id);
      })
      .sort((a, b) =>
        Number(b.status === "draft") - Number(a.status === "draft") ||
        String(b.createdAt ?? b.updatedAt ?? "").localeCompare(String(a.createdAt ?? a.updatedAt ?? ""))
      );
  }, [products, formDrafts, search, filter]);

  const localDrafts = useMemo(() => {
    if (filter !== "all" && filter !== "draft") return [];
    const q = search.toLowerCase();
    return formDrafts
      .filter((draft) => !q || `${draft.values?.name ?? ""} ${draft.values?.sku ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
  }, [formDrafts, search, filter]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">Products</h1>
          <p className="mt-1 text-sm text-muted">{products.length + localDrafts.length} products and drafts on this phone</p>
        </div>
        <ActionButton onClick={() => navigate("/products/new")}>Add product</ActionButton>
      </header>

      {problems.length > 0 && (
        <div role="alert" className="rounded-2xl border border-border bg-surface p-4 text-sm">
          {[...new Set(problems.map((l) => `${l.table === "files" ? "Photo upload" : "Product"}: ${l.lastError}`))].map(
            (message) => (
              <p key={message} className="text-error">{message}</p>
            )
          )}
          <ActionButton size="sm" onClick={() => retryAllFailed().then(syncNow)}>Try again</ActionButton>
        </div>
      )}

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

      <SelectionBar rows={shown} selected={selected} setSelected={setSelected} noun="product" nameOf={(p) => p.name} onDelete={deleteProduct} />

      {shown.length === 0 && localDrafts.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-muted">No products match this view.</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {localDrafts.map((draft) => (
            <LocalDraftRow
              key={draft.id}
              draft={draft}
              onContinue={() => {
                const routeId = draft.routeId ?? draft.id.replace(/^product-new-/, "");
                navigate(draft.targetId ? `/products/${draft.targetId}` : `/products/new?draft=${encodeURIComponent(routeId)}`);
              }}
              onDiscard={async () => {
                if (!window.confirm("Discard this local draft? Any Appwrite item will remain.")) return;
                try {
                  await deleteFormDraft(draft.id);
                } catch (error) {
                  window.alert(error?.message ?? "The local draft could not be discarded.");
                }
              }}
              onDeleteItem={async () => {
                const id = draft.targetId ?? draft.remoteId;
                if (!window.confirm("Delete the Appwrite item? This cannot be undone. The local draft will be kept on this device.")) return;
                try {
                  await deleteProduct(id);
                } catch (error) {
                  window.alert(error?.message ?? "The Appwrite item could not be deleted.");
                }
              }}
            />
          ))}
          {shown.map((product) => (
            <ProductRow key={product.id} product={product} problem={hasProblem(product)} checked={selected ? selected.has(product.id) : null}
              onDelete={async () => {
                if (!window.confirm(`Delete the Appwrite draft "${product.name}"? This cannot be undone.`)) return;
                try {
                  await deleteProduct(product.id);
                } catch (error) {
                  window.alert(error?.message ?? "The Appwrite item could not be deleted.");
                }
              }}
              onOpen={(id) => (selected ? setSelected(toggle(selected, id)) : navigate(`/products/${id}`))}
            />
          ))}
        </ul>
      )}
    </div>
  );
}