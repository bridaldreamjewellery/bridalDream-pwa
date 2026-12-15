import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { db } from "../lib/db";
import { useFileUrl } from "../lib/files";
import { Modal, TextInput } from "./formUi";

const money = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const photoIds = (p) => [...new Set([p.thumbnail, ...(p.images ?? [])].filter(Boolean))];
// Do not pop the keyboard up on phones: it would cover most of the list.
const canAutoFocus = () => typeof matchMedia === "function" && matchMedia("(pointer: fine)").matches;

function Row({ product, onPick, showPhotoCount }) {
  const src = useFileUrl(product.thumbnail);
  const count = photoIds(product).length;
  return (
    <li>
      <button type="button" className="pf-pick-row" onClick={() => onPick(product.id)}>
        <span className="pf-pick-img">{src ? <img src={src} alt="" /> : null}</span>
        <span className="pf-pick-text">
          <strong>{product.name}</strong>
          <span>{[product.category, product.sku, money(product.price)].filter(Boolean).join("  |  ")}</span>
          {showPhotoCount && <span>{count} {count === 1 ? "photo" : "photos"}</span>}
        </span>
        {product.status !== "active" && <span className="pf-pill">{product.status}</span>}
      </button>
    </li>
  );
}

/**
 * The window that lists the products on this phone. Choosing one calls onPick(productId).
 *   excludeId        hide one product (the one being edited)
 *   onlyWithPhotos   list only products that have photos (when picking photos)
 */
export default function ProductPicker({
  open,
  onClose,
  onPick,
  title = "Choose a product",
  excludeId,
  onlyWithPhotos = false,
}) {
  const [q, setQ] = useState("");
  const products = useLiveQuery(() => db.products.orderBy("updatedAt").reverse().toArray(), []);

  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const shown = useMemo(() => {
    if (!products) return [];
    const needle = q.trim().toLowerCase();
    return products.filter((p) => {
      if (p.id === excludeId) return false;
      if (onlyWithPhotos && photoIds(p).length === 0) return false;
      if (!needle) return true;
      return [p.name, p.sku, p.category, p.productGroup].some((v) => v?.toLowerCase().includes(needle));
    });
  }, [products, q, excludeId, onlyWithPhotos]);

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <TextInput
        type="search"
        placeholder="Search by name, SKU or category"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus={canAutoFocus()}
        enterKeyHint="search"
      />
      <ul className="pf-pick-list">
        {shown.map((p) => (
          <Row key={p.id} product={p} showPhotoCount={onlyWithPhotos} onPick={onPick} />
        ))}
        {products && !shown.length && (
          <li className="pf-empty">
            {q
              ? "No product matches your search."
              : onlyWithPhotos
                ? "No other product has photos yet."
                : "There are no products on this phone yet."}
          </li>
        )}
      </ul>
    </Modal>
  );
}