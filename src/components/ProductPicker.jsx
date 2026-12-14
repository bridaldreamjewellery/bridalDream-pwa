import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { db } from "../lib/db";
import { useFileUrl } from "../lib/files";
import { Modal, TextInput } from "./formUi";

const money = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;

function Row({ product, onPick }) {
  const src = useFileUrl(product.thumbnail);
  return (
    <li>
      <button type="button" className="pf-pick-row" onClick={() => onPick(product.id)}>
        <span className="pf-pick-img">{src ? <img src={src} alt="" /> : null}</span>
        <span className="pf-pick-text">
          <strong>{product.name}</strong>
          <span>
            {[product.category, product.sku, money(product.price)].filter(Boolean).join("  |  ")}
          </span>
        </span>
        {product.status !== "active" && <span className="pf-pill">{product.status}</span>}
      </button>
    </li>
  );
}

/** The window that lists the products on this phone. Choosing one calls onPick(productId). */
export default function ProductPicker({ open, onClose, onPick }) {
  const [q, setQ] = useState("");
  const products = useLiveQuery(() => db.products.orderBy("updatedAt").reverse().toArray(), []);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!products) return [];
    if (!needle) return products;
    return products.filter((p) =>
      [p.name, p.sku, p.category, p.productGroup].some((v) => v?.toLowerCase().includes(needle))
    );
  }, [products, q]);

  return (
    <Modal open={open} onClose={onClose} title="Choose a product to copy">
      <TextInput
        type="search"
        placeholder="Search by name, SKU or category"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus
      />
      <ul className="pf-pick-list">
        {shown.map((p) => (
          <Row key={p.id} product={p} onPick={(id) => { setQ(""); onPick(id); }} />
        ))}
        {products && !shown.length && (
          <li className="pf-empty">{q ? "No product matches your search." : "There are no products on this phone yet."}</li>
        )}
      </ul>
    </Modal>
  );
}