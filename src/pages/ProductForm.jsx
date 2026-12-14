import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { db } from "../lib/db";
import { ACCEPT, MAX_PICKED_BYTES, useFileUrl } from "../lib/files";
import { copyProductValues, PRODUCT_STATUSES, RepoError, saveProductWithImages } from "../lib/repo";
import { toTitleCase } from "../lib/textCase";
import { Button, Field, Select, TagInput, TextArea, TextInput, Toggle } from "../components/formUi";
import ProductPicker from "../components/ProductPicker";

const MAX_PHOTOS = 10;

const EMPTY = {
  name: "", sku: "", description: "", category: "", productGroup: "", tags: [],
  price: "", compareAtPrice: "", colors: [], material: "", sizeInfo: "",
  stock: "0", inStock: true, featured: false, newArrival: false,
  returnable: false, returnWindowDays: "0", status: "active", sortOrder: "0",
};

const str = (v) => (v === null || v === undefined ? "" : String(v));

/** A saved product (numbers, nulls) -> what the form fields hold (text). */
function toValues(p) {
  return {
    ...EMPTY,
    name: str(p.name), sku: str(p.sku), description: str(p.description),
    category: str(p.category), productGroup: str(p.productGroup), tags: p.tags ?? [],
    price: str(p.price), compareAtPrice: str(p.compareAtPrice), colors: p.colors ?? [],
    material: str(p.material), sizeInfo: str(p.sizeInfo),
    stock: str(p.stock ?? 0), inStock: p.inStock ?? true,
    featured: Boolean(p.featured), newArrival: Boolean(p.newArrival),
    returnable: Boolean(p.returnable), returnWindowDays: str(p.returnWindowDays ?? 0),
    status: p.status ?? "active", sortOrder: str(p.sortOrder ?? 0),
  };
}

function toGallery(p) {
  const ids = [...(p.images ?? [])];
  if (p.thumbnail && !ids.includes(p.thumbnail)) ids.unshift(p.thumbnail);
  return ids.map((id) => ({ key: id, id }));
}

/* ---------------------------- photo tile ---------------------------- */

function Tile({ item, isCover, onCover, onRemove }) {
  const remote = useFileUrl(item.file ? null : item.id);
  const local = useMemo(() => (item.file ? URL.createObjectURL(item.file) : null), [item.file]);
  useEffect(() => () => local && URL.revokeObjectURL(local), [local]);
  const src = local ?? remote;

  return (
    <li className={`pf-tile${isCover ? " is-cover" : ""}`}>
      {src ? <img src={src} alt="" /> : <span className="pf-tile-blank" />}
      <button type="button" className="pf-tile-remove" aria-label="Remove photo" onClick={onRemove}>
        ×
      </button>
      {isCover ? (
        <span className="pf-tile-cover">Cover</span>
      ) : (
        <button type="button" className="pf-tile-make" onClick={onCover}>
          Make cover
        </button>
      )}
    </li>
  );
}

/* ------------------------------ the form ---------------------------- */

/**
 * <ProductForm />                   -> new product
 * <ProductForm productId="..." />   -> edit that product
 * onDone(productId) runs after it is saved on the phone (sync sends it on), onCancel() on Cancel.
 */
export default function ProductForm({ productId, onDone, onCancel }) {
  const editing = Boolean(productId);
  const [values, setValues] = useState(EMPTY);
  const [gallery, setGallery] = useState([]);
  const [coverKey, setCoverKey] = useState(null);
  const [ready, setReady] = useState(!editing);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [copied, setCopied] = useState(null);
  const fileInput = useRef(null);
  const counter = useRef(0);

  const all = useLiveQuery(() => db.products.toArray(), []);
  const categories = useMemo(() => [...new Set((all ?? []).map((p) => p.category).filter(Boolean))].sort(), [all]);
  const groups = useMemo(() => [...new Set((all ?? []).map((p) => p.productGroup).filter(Boolean))].sort(), [all]);

  useEffect(() => {
    if (!editing) return;
    db.products.get(productId).then((p) => {
      if (!p) return setFormError("This product is not on this phone.");
      setValues(toValues(p));
      setGallery(toGallery(p));
      setCoverKey(p.thumbnail ?? null);
      setReady(true);
    });
  }, [editing, productId]);

  const set = (key) => (value) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  };
  const onText = (key) => (e) => set(key)(e.target.value);

  /* ---- photos ---- */
  function addPhotos(fileList) {
    const picked = [...fileList];
    const problems = [];
    const room = MAX_PHOTOS - gallery.length;
    const good = [];
    for (const file of picked) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) problems.push(`"${file.name}" is not a JPG, PNG or WebP photo.`);
      else if (file.size > MAX_PICKED_BYTES) problems.push(`"${file.name}" is too large.`);
      else good.push(file);
    }
    if (good.length > room) problems.push(`A product can have ${MAX_PHOTOS} photos. Extra ones were skipped.`);

    const added = good.slice(0, Math.max(0, room)).map((file) => ({ key: `new-${counter.current++}`, file }));
    setGallery((g) => [...g, ...added]);
    if (!coverKey && added.length) setCoverKey(added[0].key);
    setErrors((e) => ({ ...e, images: problems[0] }));
    if (fileInput.current) fileInput.current.value = ""; // so the same photo can be chosen again
  }

  function removePhoto(key) {
    const rest = gallery.filter((g) => g.key !== key);
    setGallery(rest);
    if (coverKey === key) setCoverKey(rest[0]?.key ?? null);
  }

  /* ---- copy from another product ---- */
  async function copyFrom(id) {
    setPickerOpen(false);
    try {
      const c = await copyProductValues(id);
      setValues(toValues(c.values));
      setGallery(c.images.map((imageId) => ({ key: imageId, id: imageId })));
      setCoverKey(c.thumbnail);
      setErrors({});
      setFormError("");
      setCopied({ name: c.sourceName, oldSku: c.oldSku, newSku: c.newSku });
    } catch (error) {
      setFormError(error.message);
    }
  }

  function startOver() {
    setValues(EMPTY);
    setGallery([]);
    setCoverKey(null);
    setCopied(null);
    setErrors({});
  }

  /* ---- save ---- */
  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    setErrors({});
    try {
      const id = await saveProductWithImages({ id: productId, ...values }, gallery, coverKey);
      onDone?.(id);
    } catch (error) {
      if (error instanceof RepoError || error.field) {
        if (error.field) setErrors({ [error.field]: error.message });
        else setFormError(error.message);
        setTimeout(() => document.querySelector('[aria-invalid="true"]')?.focus(), 0);
      } else {
        console.error(error);
        setFormError("The product could not be saved. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (!ready) return <p className="pf-empty">{formError || "Loading the product…"}</p>;

  const bad = (key) => Boolean(errors[key]);

  return (
    <form className="pf" onSubmit={submit} noValidate>
      {!editing && (
        <section className="pf-copy">
          <button type="button" className="pf-input pf-copy-trigger" onClick={() => setPickerOpen(true)}>
            <span>{copied ? `Copied from ${copied.name}` : "Start from an existing product…"}</span>
            <span aria-hidden="true">▾</span>
          </button>
          {copied && (
            <div className="pf-note">
              <p>
                {copied.newSku
                  ? `SKU changed from ${copied.oldSku} to ${copied.newSku}, because every SKU must be unique. `
                  : ""}
                A new link name is made when you save. Photos are shared with the original.
              </p>
              <Button variant="quiet" onClick={startOver}>Clear the form</Button>
            </div>
          )}
        </section>
      )}

      {formError && <p className="pf-banner" role="alert">{formError}</p>}

      <section className="pf-section">
        <h3>Photos</h3>
        <Field
          error={errors.images}
          hint={`Up to ${MAX_PHOTOS}. They are shrunk for you and uploaded when you are online. The cover shows on the shop.`}
        >
          <ul className="pf-gallery">
            {gallery.map((item) => (
              <Tile
                key={item.key}
                item={item}
                isCover={item.key === coverKey}
                onCover={() => setCoverKey(item.key)}
                onRemove={() => removePhoto(item.key)}
              />
            ))}
            {gallery.length < MAX_PHOTOS && (
              <li>
                <button type="button" className="pf-add" onClick={() => fileInput.current?.click()}>
                  <span aria-hidden="true">+</span>
                  Add photos
                </button>
              </li>
            )}
          </ul>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT}
            multiple
            hidden
            onChange={(e) => addPhotos(e.target.files)}
          />
        </Field>
      </section>

      <section className="pf-section">
        <h3>Basics</h3>
        <Field label="Name" htmlFor="pf-name" error={errors.name}>
          <TextInput id="pf-name" value={values.name} invalid={bad("name")} maxLength={150}
            onChange={onText("name")} onBlur={() => set("name")(toTitleCase(values.name))} />
        </Field>

        <Field label="Category" htmlFor="pf-category" error={errors.category}>
          <TextInput id="pf-category" value={values.category} invalid={bad("category")} maxLength={80}
            onChange={onText("category")} onBlur={() => set("category")(toTitleCase(values.category))} />
          {categories.length > 0 && (
            <div className="pf-suggest">
              {categories.map((c) => (
                <button type="button" key={c} className={c === values.category ? "is-on" : ""} onClick={() => set("category")(c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
        </Field>

        <Field label="Group" htmlFor="pf-group" hint="Optional. Used to put several products in one sale." error={errors.productGroup}>
          <TextInput id="pf-group" value={values.productGroup} maxLength={80}
            onChange={onText("productGroup")} onBlur={() => set("productGroup")(toTitleCase(values.productGroup))} />
          {groups.length > 0 && (
            <div className="pf-suggest">
              {groups.map((g) => (
                <button type="button" key={g} className={g === values.productGroup ? "is-on" : ""} onClick={() => set("productGroup")(g)}>
                  {g}
                </button>
              ))}
            </div>
          )}
        </Field>

        <Field label="Description" htmlFor="pf-desc" error={errors.description}>
          <TextArea id="pf-desc" rows={4} maxLength={4000} value={values.description} onChange={onText("description")} />
        </Field>
      </section>

      <section className="pf-section">
        <h3>Price and stock</h3>
        <div className="pf-row">
          <Field label="Price (Rs)" htmlFor="pf-price" error={errors.price}>
            <TextInput id="pf-price" inputMode="numeric" value={values.price} invalid={bad("price")} onChange={onText("price")} />
          </Field>
          <Field label="Old price (Rs)" htmlFor="pf-compare" hint="Shown crossed out." error={errors.compareAtPrice}>
            <TextInput id="pf-compare" inputMode="numeric" value={values.compareAtPrice} onChange={onText("compareAtPrice")} />
          </Field>
        </div>
        <div className="pf-row">
          <Field label="Pieces in stock" htmlFor="pf-stock" error={errors.stock}>
            <TextInput id="pf-stock" inputMode="numeric" value={values.stock} onChange={onText("stock")} />
          </Field>
          <Field label="SKU" htmlFor="pf-sku" hint="Must be different for every product." error={errors.sku}>
            <TextInput id="pf-sku" value={values.sku} invalid={bad("sku")} maxLength={60} onChange={onText("sku")} />
          </Field>
        </div>
        <Toggle label="Available to buy" hint="Turn off to show it as sold out." checked={values.inStock} onChange={set("inStock")} />
      </section>

      <section className="pf-section">
        <h3>Details</h3>
        <Field label="Colours" htmlFor="pf-colors" hint="Type a colour and press Enter.">
          <TagInput id="pf-colors" value={values.colors} onChange={set("colors")} placeholder="Gold, Rose gold…" />
        </Field>
        <Field label="Tags" htmlFor="pf-tags" hint="Words customers might search for.">
          <TagInput id="pf-tags" value={values.tags} onChange={set("tags")} placeholder="Bridal, Choker…" />
        </Field>
        <div className="pf-row">
          <Field label="Material" htmlFor="pf-material">
            <TextInput id="pf-material" value={values.material} maxLength={100} onChange={onText("material")} />
          </Field>
          <Field label="Size" htmlFor="pf-size">
            <TextInput id="pf-size" value={values.sizeInfo} maxLength={100} onChange={onText("sizeInfo")} />
          </Field>
        </div>
      </section>

      <section className="pf-section">
        <h3>On the shop</h3>
        <div className="pf-row">
          <Field label="Status" htmlFor="pf-status" error={errors.status}>
            <Select id="pf-status" value={values.status} onChange={onText("status")}
              options={PRODUCT_STATUSES.map((s) => ({ value: s, label: toTitleCase(s) }))} />
          </Field>
          <Field label="Position" htmlFor="pf-sort" hint="Lower numbers show first.">
            <TextInput id="pf-sort" inputMode="numeric" value={values.sortOrder} onChange={onText("sortOrder")} />
          </Field>
        </div>
        <Toggle label="Featured" hint="Shown on the home page." checked={values.featured} onChange={set("featured")} />
        <Toggle label="New arrival" checked={values.newArrival} onChange={set("newArrival")} />
        <Toggle label="Can be returned" checked={values.returnable} onChange={set("returnable")} />
        {values.returnable && (
          <Field label="Return window (days)" htmlFor="pf-return" hint="Up to 60 days." error={errors.returnWindowDays}>
            <TextInput id="pf-return" inputMode="numeric" value={values.returnWindowDays} onChange={onText("returnWindowDays")} />
          </Field>
        )}
      </section>

      <div className="pf-actions">
        {onCancel && <Button variant="quiet" onClick={onCancel} disabled={saving}>Cancel</Button>}
        <Button type="submit" loading={saving}>{editing ? "Save changes" : "Add product"}</Button>
      </div>

      <ProductPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={copyFrom} />
    </form>
  );
}