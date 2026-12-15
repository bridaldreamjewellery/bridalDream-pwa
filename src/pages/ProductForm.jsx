import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { db } from "../lib/db";
import { ACCEPT, useFileUrl } from "../lib/files";
import { copyProductValues, PRODUCT_STATUSES, RepoError, saveProductWithImages } from "../lib/repo";
import { checkPhoto, editImage, formatBytes, TARGET_BYTES } from "../lib/imageEditor";
import { discardStoredImages, storeGalleryImages } from "../lib/productImages";
import { toTitleCase } from "../lib/textCase";
import { Button, Field, NumberInput, TagInput, TextArea, TextInput, Toggle } from "../components/formUi";
import ProductPicker from "../components/ProductPicker";
import SelectInput from "../ui/custom/inputs/SelectInput";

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

/** The photos of a saved product as gallery items. They are Appwrite file ids, never uploaded again. */
function toGallery(p) {
  const ids = [...(p.images ?? [])];
  if (p.thumbnail && !ids.includes(p.thumbnail)) ids.unshift(p.thumbnail);
  return ids.map((id) => ({ key: id, id }));
}

/* ---------------------------- photo tile ---------------------------- */

function Tile({ item, isCover, onCover, onRemove }) {
  const remote = useFileUrl(item.blob || item.busy ? null : item.id);
  const local = useMemo(() => (item.blob ? URL.createObjectURL(item.blob) : null), [item.blob]);
  useEffect(() => () => local && URL.revokeObjectURL(local), [local]);
  const src = local ?? remote;

  return (
    <li className={`pf-tile${isCover ? " is-cover" : ""}`}>
      {item.busy ? (
        <span className="pf-tile-busy">Shrinking…</span>
      ) : src ? (
        <img src={src} alt="" />
      ) : (
        <span className="pf-tile-blank" />
      )}
      {item.size && <span className="pf-tile-size">{formatBytes(item.size)}</span>}
      {!item.busy && (
        <>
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
        </>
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
  const [picker, setPicker] = useState(null); // null | "copy" | "photos"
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

  const busy = gallery.some((g) => g.busy);

  /* ---- photos: new files are shrunk to about 80 KB WebP the moment they are picked ---- */
  async function addPhotos(fileList) {
    const picked = [...fileList];
    if (fileInput.current) fileInput.current.value = ""; // so the same photo can be chosen again

    const room = MAX_PHOTOS - gallery.length;
    const problems = [];
    const good = [];
    for (const file of picked) {
      const problem = checkPhoto(file);
      if (problem) problems.push(problem);
      else if (good.length < room) good.push(file);
    }
    const skipped = picked.length - problems.length - good.length;
    if (skipped > 0) problems.push(`A product can have ${MAX_PHOTOS} photos. ${skipped} extra skipped.`);
    setErrors((e) => ({ ...e, images: problems[0] }));
    if (!good.length) return;

    const slots = good.map((file) => ({ key: `new-${counter.current++}`, busy: true }));
    setGallery((g) => [...g, ...slots]);

    // one at a time: big photos use a lot of memory on a phone
    for (let i = 0; i < good.length; i++) {
      const { key } = slots[i];
      try {
        const out = await editImage(good[i]);
        setGallery((g) => g.map((x) => (x.key === key ? { key, blob: out.blob, name: out.name, size: out.bytes } : x)));
        setCoverKey((c) => c ?? key);
      } catch (error) {
        console.error(error);
        setGallery((g) => g.filter((x) => x.key !== key));
        setErrors((e) => ({ ...e, images: `"${good[i].name}" could not be prepared. Try another photo.` }));
      }
    }
  }

  /** Take the photos of another product: only their file ids are kept, nothing is uploaded. */
  async function addFromProduct(id) {
    setPicker(null);
    const p = await db.products.get(id);
    if (!p) return;
    const have = new Set(gallery.map((g) => g.id).filter(Boolean));
    const fresh = toGallery(p).filter((g) => !have.has(g.id));
    const room = MAX_PHOTOS - gallery.length;
    const take = fresh.slice(0, Math.max(0, room));

    if (take.length) {
      setGallery((g) => [...g, ...take]);
      setCoverKey((c) => c ?? (p.thumbnail && take.some((t) => t.id === p.thumbnail) ? p.thumbnail : take[0].key));
    }
    setErrors((e) => ({
      ...e,
      images: !fresh.length
        ? "Those photos are already on this product."
        : take.length < fresh.length
          ? `A product can have ${MAX_PHOTOS} photos. ${fresh.length - take.length} skipped.`
          : undefined,
    }));
  }

  function removePhoto(key) {
    const rest = gallery.filter((g) => g.key !== key);
    setGallery(rest);
    if (coverKey === key) setCoverKey(rest.find((g) => !g.busy)?.key ?? null);
  }

  /* ---- copy a whole product (photos are shared by id) ---- */
  async function copyFrom(id) {
    setPicker(null);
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
    if (busy) {
      setErrors({ images: "Wait a moment: the photos are still being shrunk." });
      return;
    }
    setSaving(true);
    setFormError("");
    setErrors({});
    let stored = { newIds: [] };
    try {
      const cover = gallery.some((g) => g.key === coverKey) ? coverKey : (gallery[0]?.key ?? null);
      // New photos are saved on the phone and queued; photos that already have an id are only kept by id.
      stored = await storeGalleryImages(gallery, cover);
      const id = await saveProductWithImages({ id: productId, ...values }, stored.gallery, stored.coverKey);
      onDone?.(id);
    } catch (error) {
      await discardStoredImages(stored.newIds).catch(() => {});
      if (error instanceof RepoError || error.field) {
        if (error.field) setErrors({ [error.field]: error.message });
        else {
          setFormError(error.message);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        setTimeout(() => document.querySelector('[aria-invalid="true"]')?.focus(), 0);
      } else {
        console.error(error);
        setFormError("The product could not be saved. Please try again.");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } finally {
      setSaving(false);
    }
  }

  if (!ready) return <p className="pf-empty">{formError || "Loading the product…"}</p>;

  const bad = (key) => Boolean(errors[key]);

  const price = Number(values.price);
  const oldPrice = Number(values.compareAtPrice);
  const percentOff = price > 0 && oldPrice > price ? Math.round((1 - price / oldPrice) * 100) : 0;
  const oldPriceHint = percentOff
    ? `Shown crossed out: ${percentOff}% off.`
    : oldPrice > 0 && oldPrice <= price
      ? "Should be higher than the price."
      : "Shown crossed out.";

  return (
    <>
      <form className="pf" onSubmit={submit} noValidate>
        {!editing && (
          <section className="pf-copy">
            <button type="button" className="pf-input pf-copy-trigger" onClick={() => setPicker("copy")}>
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

        <div className="pf-body">
          <div className="pf-col">
            <section className="pf-section">
              <h3>Photos ({gallery.length}/{MAX_PHOTOS})</h3>
              <Field
                error={errors.images}
                hint={`New photos are shrunk to about ${Math.round(TARGET_BYTES / 1024)} KB and saved as WebP, then uploaded when you are online. Photos taken from another product are reused, not uploaded again. The cover shows on the shop.`}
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
                    <>
                      <li>
                        <button type="button" className="pf-add" onClick={() => fileInput.current?.click()}>
                          <span aria-hidden="true">+</span>
                          Add photos
                        </button>
                      </li>
                      <li>
                        <button type="button" className="pf-add is-quiet" onClick={() => setPicker("photos")}>
                          <span aria-hidden="true">⧉</span>
                          From a product
                        </button>
                      </li>
                    </>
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
                <TextInput id="pf-name" value={values.name} invalid={bad("name")} maxLength={150} autoComplete="off"
                  onChange={onText("name")} onBlur={() => set("name")(toTitleCase(values.name))} />
              </Field>

              <Field label="Category" htmlFor="pf-category" error={errors.category}>
                <TextInput id="pf-category" value={values.category} invalid={bad("category")} maxLength={80} autoComplete="off"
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
                <TextInput id="pf-group" value={values.productGroup} maxLength={80} autoComplete="off"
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
          </div>

          <div className="pf-col">
            <section className="pf-section">
              <h3>Price and stock</h3>
              <div className="pf-row">
                <Field label="Price" htmlFor="pf-price" error={errors.price}>
                  <NumberInput id="pf-price" prefix="Rs" value={values.price} invalid={bad("price")} onChange={set("price")} />
                </Field>
                <Field label="Old price" htmlFor="pf-compare" hint={oldPriceHint} error={errors.compareAtPrice}>
                  <NumberInput id="pf-compare" prefix="Rs" value={values.compareAtPrice} onChange={set("compareAtPrice")} />
                </Field>
              </div>
              <div className="pf-row pf-row-full">
                <Field label="Pieces in stock" htmlFor="pf-stock" error={errors.stock}>
                  <NumberInput id="pf-stock" stepper value={values.stock} invalid={bad("stock")} onChange={set("stock")} />
                </Field>
              </div>
              <div className="pf-row pf-row-full">
                <Field label="SKU" htmlFor="pf-sku" hint="Must be different for every product." error={errors.sku}>
                  <TextInput id="pf-sku" value={values.sku} invalid={bad("sku")} maxLength={60}
                    autoCapitalize="characters" autoComplete="off" onChange={onText("sku")} />
                </Field>
              </div>
              <Toggle
                label="Available to buy"
                hint={
                  Number(values.stock) === 0 && values.inStock
                    ? "Stock is 0, but customers can still buy it."
                    : "Turn off to show it as sold out."
                }
                checked={values.inStock}
                onChange={set("inStock")}
              />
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
                <SelectInput
                  label="Status"
                  value={values.status}
                  onChange={onText("status")}
                  options={PRODUCT_STATUSES.map((s) => ({ value: s, label: toTitleCase(s) }))}
                  error={errors.status}
                />
                <Field label="Position" htmlFor="pf-sort" hint="Lower numbers show first.">
                  <NumberInput id="pf-sort" value={values.sortOrder} onChange={set("sortOrder")} />
                </Field>
              </div>
              <Toggle label="Featured" hint="Shown on the home page." checked={values.featured} onChange={set("featured")} />
              <Toggle label="New arrival" checked={values.newArrival} onChange={set("newArrival")} />
              <Toggle label="Can be returned" checked={values.returnable} onChange={set("returnable")} />
              {values.returnable && (
                <Field label="Return window (days)" htmlFor="pf-return" hint="Up to 60 days." error={errors.returnWindowDays}>
                  <NumberInput id="pf-return" stepper max={60} value={values.returnWindowDays}
                    invalid={bad("returnWindowDays")} onChange={set("returnWindowDays")} />
                </Field>
              )}
            </section>
          </div>
        </div>

        <div className="pf-actions">
          {onCancel && <Button variant="quiet" onClick={onCancel} disabled={saving}>Cancel</Button>}
          <Button type="submit" loading={saving} disabled={busy}>
            {busy ? "Shrinking photos…" : editing ? "Save changes" : "Add product"}
          </Button>
        </div>
      </form>

      {/* Outside the <form>, so pressing Enter in its search box can never save the product. */}
      <ProductPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        onPick={picker === "photos" ? addFromProduct : copyFrom}
        title={picker === "photos" ? "Take photos from a product" : "Choose a product to copy"}
        excludeId={picker === "photos" ? productId : undefined}
        onlyWithPhotos={picker === "photos"}
      />
    </>
  );
}