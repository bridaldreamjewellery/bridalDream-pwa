import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import SearchSelect from "../ui/custom/inputs/SearchSelect";
import { db } from "../lib/db";
import { deliveryKey } from "../lib/delivery";
import { useFileUrl } from "../lib/files";
import FilterBar from "../components/FilterBar";
import SelectionBar, { toggle } from "../components/SelectionBar";
import { deleteFormDraft, deleteProduct, saveProductWithImages } from "../lib/repo";
import { discardStoredImages, storeGalleryImages } from "../lib/productImages";
import { retryAllFailed, syncNow } from "../lib/sync";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const filters = [
  { value: "all", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "low", label: "Low stock" },
];

const uniq = (list) => [...new Set(list.filter(Boolean))].sort();

function stockLabel(stock) {
  if (stock === 0) return { text: "Out of stock", tone: "text-error" };
  if (stock <= 3) return { text: `Low stock: ${stock} left`, tone: "text-warning" };
  return { text: `In stock: ${stock}`, tone: "text-success" };
}

function ProductRow({ product, problem, onOpen, checked, onDelete }) {
  const src = useFileUrl(product.thumbnail);
  const stock = stockLabel(product.stock);
  const delivery = product[deliveryKey(product)];
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    const url = `https://bridal-dream-jewellery.vercel.app/${encodeURIComponent(product.id)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement("textarea");
      input.value = url;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const note = problem ? ["Sync problem", "text-error"]
    : product.status === "draft" ? ["Unpublished draft", "text-accent"]
    : product.syncStatus === "pending" ? ["Waiting to sync", "text-warning"]
    : product.status === "archived" ? ["Archived", "text-muted"] : null;

  return (
    <li className={`relative flex h-24 items-center first:rounded-t-2xl last:rounded-b-2xl first:[&>button]:rounded-t-2xl last:[&>button]:rounded-b-2xl${product.status === "draft" ? " bg-accent-soft" : ""}`}>
      {checked !== null && (
        <input type="checkbox" className="ml-4 h-5 w-5 shrink-0" checked={checked} onChange={() => onOpen(product.id)} aria-label={`Select ${product.name}`} />
      )}
      <button type="button" onClick={() => onOpen(product.id)}
        className="flex h-full min-w-0 flex-1 items-center gap-3 px-3 text-left transition-colors hover:bg-accent-soft sm:gap-4 sm:px-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-alt text-xs text-muted">
          {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : "No photo"}
        </div>
        <div className="flex h-16 min-w-0 flex-1 flex-col justify-between">
          <p className={`truncate font-medium text-text ${product.status === "draft" ? "pr-24" : "pr-10"}`}>{product.name}</p>
          <p className="truncate text-xs">
            <span className="hidden text-muted sm:inline">{product.category}, {product.sku || "No SKU"} </span>
            {note && <span className={note[1]}>{note[0]}</span>}
          </p>
          <div className="flex items-baseline justify-between gap-2 text-xs sm:text-sm">
            <span className={`truncate ${stock.tone}`}>{stock.text}</span>
            <span className="shrink-0 whitespace-nowrap">
              {Number.isInteger(delivery) && (
                <span className="mr-2 text-muted">{delivery === 0 ? "Free delivery" : `+${rs(delivery)}`}</span>
              )}
              <span className="font-medium text-text">{rs(product.price)}</span>
            </span>
          </div>
        </div>
      </button>
      <div className="absolute right-2 top-2 flex items-center gap-2">
        {product.status === "draft" && (
          <button type="button" className="text-xs font-medium text-error underline"
            onClick={onDelete} aria-label={`Delete draft ${product.name}`}>
            Delete
          </button>
        )}
        <button type="button" onClick={copyLink}
          aria-label={copied ? "Product link copied" : `Copy link to ${product.name}`}
          title={copied ? "Link copied" : "Copy product link"}
          className="grid size-9 place-items-center rounded-xl border border-border bg-surface text-muted hover:bg-accent-soft hover:text-text">
          {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
        </button>
      </div>
    </li>
  );
}

function DraftThumbnail({ draft }) {
  const gallery = draft.gallery ?? [];
  const coverKey = draft.coverKey ?? null;
  const item = gallery.find((photo) => photo.key === coverKey) ?? gallery.find((photo) => photo.id) ?? gallery[0];
  const remote = useFileUrl(item?.blob ? null : item?.id);
  const local = useMemo(() => (item?.blob ? URL.createObjectURL(item.blob) : null), [item?.blob]);
  useEffect(() => () => local && URL.revokeObjectURL(local), [local]);
  const src = local ?? remote;
  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-alt text-xs text-muted">
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : "Draft"}
    </div>
  );
}

function LocalDraftRow({ draft, onContinue, onSave, onDiscard, onDeleteItem }) {
  const values = draft.values ?? {};
  const linkedId = draft.targetId ?? draft.remoteId;

  return (
    <li className="relative min-h-24 rounded-none bg-accent-soft px-3 pb-12 pt-2 first:rounded-t-2xl last:rounded-b-2xl sm:px-4">
      <button type="button" onClick={onContinue} className="flex w-full items-center gap-3 text-left sm:gap-4">
        <DraftThumbnail draft={draft} />
        <div className="flex h-16 min-w-0 flex-1 flex-col justify-between">
          <div className="flex justify-between gap-2">
            <p className="truncate font-medium text-text">{values.name?.trim() || "Untitled product"}</p>
            <p className="shrink-0 text-sm font-medium text-text">{rs(values.price)}</p>
          </div>
          <p className="truncate text-xs text-accent">
            {draft.targetId ? "Unsaved edits" : draft.localOnly ? "Device-only draft" : draft.remoteId ? "Local and Appwrite draft" : "Local draft"}
          </p>
        </div>
      </button>
      <div className="absolute bottom-2 right-3 flex flex-wrap justify-end gap-2 sm:right-4">
        <button type="button" className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-white" onClick={onSave}>Save</button>
        <button type="button" className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-text" onClick={onDiscard}>Cancel</button>
        {linkedId && <button type="button" className="rounded-lg border border-error px-2.5 py-1.5 text-xs font-medium text-error" onClick={onDeleteItem}>Delete</button>}
      </div>
    </li>
  );
}

export default function Products() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [category, setCategory] = useState("");
  const [group, setGroup] = useState("");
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

  const inSelection = useCallback(
    (item) => (!category || item.category === category) && (!group || (item.productGroup ?? item.group) === group),
    [category, group],
  );
  const all = [...products, ...formDrafts.map((d) => d.values ?? {})];
  const categories = uniq(all.map((p) => p.category));
  const groups = uniq(
    all
      .filter((product) => !category || product.category === category)
      .map((product) => product.productGroup ?? product.group),
  );
  const changeCategory = (value) => {
    setCategory(value);
    if (group && !all.some(
      (product) =>
        (!value || product.category === value) &&
        (product.productGroup ?? product.group) === group,
    )) {
      setGroup("");
    }
  };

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
        return matchesSearch && matchesFilter && inSelection(product) && !representedIds.has(product.id);
      })
      .sort((a, b) =>
        Number(b.status === "draft") - Number(a.status === "draft") ||
        String(b.createdAt ?? b.updatedAt ?? "").localeCompare(String(a.createdAt ?? a.updatedAt ?? ""))
      );
  }, [products, formDrafts, search, filter, inSelection]);

  const localDrafts = useMemo(() => {
    if (filter !== "all" && filter !== "draft") return [];
    const q = search.toLowerCase();
    return formDrafts
      .filter((draft) => inSelection(draft.values ?? {}))
      .filter((draft) => !q || `${draft.values?.name ?? ""} ${draft.values?.sku ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
  }, [formDrafts, search, filter, inSelection]);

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

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <SearchInput value={search} onSearch={setSearch} placeholder="Search by name or SKU" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <div className="min-w-0 sm:w-40">
            <SearchSelect
              options={categories}
              value={category}
              onChange={changeCategory}
              placeholder="All categories"
              searchPlaceholder="Search categories"
              creatable={false}
              clearable
              size="lg"
              aria-label="Category"
            />
          </div>
          <div className="min-w-0 sm:w-40">
            <SearchSelect
              options={groups}
              value={group}
              onChange={setGroup}
              placeholder="All groups"
              searchPlaceholder="Search groups"
              creatable={false}
              clearable
              size="lg"
              aria-label="Group"
            />
          </div>
        </div>
      </div>

      <div className="filter-grad filter-grad-products"><FilterBar options={filters} value={filter} onChange={setFilter} /></div>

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
              onSave={async () => {
                let stored = { gallery: draft.gallery ?? [], coverKey: draft.coverKey ?? null, newIds: [] };
                try {
                  stored = await storeGalleryImages(draft.gallery ?? [], draft.coverKey ?? null);
                  const linkedId = draft.targetId
                    ?? (draft.remoteId && products.some((product) => product.id === draft.remoteId) ? draft.remoteId : null);
                  await saveProductWithImages(
                    { ...(draft.targetId ? { id: draft.targetId } : linkedId ? { id: linkedId } : {}), ...(draft.values ?? {}) },
                    stored.gallery,
                    stored.coverKey,
                  );
                  await deleteFormDraft(draft.id);
                } catch (error) {
                  if (stored.newIds.length) {
                    try {
                      await discardStoredImages(stored.newIds);
                    } catch (cleanupError) {
                      console.error("Could not clean up staged product photos.", cleanupError);
                    }
                  }
                  window.alert(error?.message ?? "The product could not be saved.");
                }
              }}
              onDiscard={async () => {
                if (!window.confirm("Discard this local draft?")) return;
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