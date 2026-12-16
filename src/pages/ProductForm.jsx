import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { db } from "../lib/db";
import { DEFAULT_DELIVERY, deliveryKey, toDelivery } from "../lib/delivery";
import { ACCEPT, useFileUrl } from "../lib/files";
import { ID } from "../lib/appwrite";
import {
  copyProductValues, deleteFormDraft, PRODUCT_STATUSES,
  RepoError, saveFormDraft, saveProduct, saveProductWithImages,
} from "../lib/repo";
import { checkPhoto, editImage, formatBytes, TARGET_BYTES } from "../lib/imageEditor";
import { discardStoredImages, storeGalleryImages } from "../lib/productImages";
import { productSchema } from "../schemas";
import { toTitleCase } from "../lib/textCase";
import { Button, Field, NumberInput, TagInput, TextArea, TextInput, Toggle } from "../components/formUi";
import ProductPicker from "../components/ProductPicker";
import SelectInput from "../ui/custom/inputs/SelectInput";
import SearchSelect from "../ui/custom/inputs/SearchSelect";

const MAX_PHOTOS = 10;

const EMPTY = {
  name: "", sku: "", description: "", category: "", productGroup: "", tags: [],
  price: "", compareAtPrice: "", deliveryPrice: String(DEFAULT_DELIVERY), colors: [], material: "", sizeInfo: "",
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
    deliveryPrice: str(p[deliveryKey(p)] ?? DEFAULT_DELIVERY),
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

function reuseSavedPhotoIds(gallery, savedGallery = []) {
  let changed = false;
  const next = gallery.map((item) => {
    if (item.id) return item;
    const saved = savedGallery.find((photo) => photo.sourceKey === item.key);
    if (!saved?.id) return item;
    changed = true;
    return { ...item, id: saved.id };
  });
  return changed ? next : gallery;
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
  const [searchParams, setSearchParams] = useSearchParams();
  const routeDraftId = searchParams.get("draft");
  const [generatedDraftId] = useState(() => ID.unique());
  const formDraftRouteId = routeDraftId ?? generatedDraftId;
  const formDraftId = editing ? `product-edit-${productId}` : `product-new-${formDraftRouteId}`;
  const [values, setValues] = useState(EMPTY);
  const [gallery, setGallery] = useState([]);
  const [coverKey, setCoverKey] = useState(null);
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState("");
  const [remoteId, setRemoteId] = useState(null);
  const [localOnly, setLocalOnly] = useState(false);
  const [picker, setPicker] = useState(null); // null | "copy"
  const [copied, setCopied] = useState(null);
  const fileInput = useRef(null);
  const counter = useRef(0);
  const autosaveVersion = useRef(0);
  const autosaveChain = useRef(Promise.resolve());
  const autosaveTimer = useRef(null);

  const all = useLiveQuery(() => db.products.toArray(), []);
  const categories = useMemo(() => [...new Set((all ?? []).map((p) => p.category).filter(Boolean))].sort(), [all]);
  const deliveryReady = (all ?? []).some((p) => deliveryKey(p));
  const groups = useMemo(
    () => [...new Set((all ?? []).filter((p) => !values.category || p.category === values.category).map((p) => p.productGroup).filter(Boolean))].sort(),
    [all, values.category],
  );

  useEffect(() => {
    if (!editing && !routeDraftId) {
      setSearchParams({ draft: generatedDraftId }, { replace: true });
    }
  }, [editing, generatedDraftId, routeDraftId, setSearchParams]);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const draft = await db.form_drafts.get(formDraftId);
        if (editing) {
          const product = await db.products.get(productId);
          if (!product) {
            if (active) {
              setFormError("This product is not on this phone.");
              setReady(true);
            }
            return;
          }
          if (active) {
            setValues(draft?.values ?? toValues(product));
            setGallery(draft?.gallery ?? toGallery(product));
            setCoverKey(draft?.coverKey ?? product.thumbnail ?? null);
            setRemoteId(draft?.remoteId ?? null);
            setLocalOnly(Boolean(draft?.localOnly));
          }
        } else if (active && draft) {
          setValues(draft.values ?? EMPTY);
          setGallery(draft.gallery ?? []);
          setCoverKey(draft.coverKey ?? null);
          setRemoteId(draft.remoteId ?? null);
          setLocalOnly(Boolean(draft.localOnly));
        }
        if (active) setReady(true);
      } catch (error) {
        if (active) {
          setFormError(error?.message ?? "The saved draft could not be opened.");
          setReady(true);
        }
      }
    }
    if (formDraftId) hydrate();
    return () => {
      active = false;
    };
  }, [editing, formDraftId, productId]);

  const set = (key) => (value) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  };
  const changeCategory = (value) => {
    const categoryGroups = (all ?? [])
      .filter((product) => !value || product.category === value)
      .map((product) => product.productGroup)
      .filter(Boolean);
    setValues((current) => ({
      ...current,
      category: value,
      productGroup: categoryGroups.includes(current.productGroup) ? current.productGroup : "",
    }));
    setErrors((current) => ({ ...current, category: undefined, productGroup: undefined }));
  };
  const onText = (key) => (e) => set(key)(e.target.value);

  const busy = gallery.some((g) => g.busy);

  useEffect(() => {
    if (!ready || saving) return undefined;

    const version = ++autosaveVersion.current;
    const snapshot = {
      values: { ...values, tags: [...values.tags], colors: [...values.colors] },
      gallery: gallery.map((item) => ({ ...item })),
      coverKey,
      remoteId,
      localOnly,
    };
    setAutosaveStatus("saving");

    autosaveTimer.current = setTimeout(() => {
      autosaveChain.current = autosaveChain.current
        .then(async () => {
          if (version !== autosaveVersion.current) return;

          await saveFormDraft({
            id: formDraftId,
            type: "product",
            routeId: formDraftRouteId,
            targetId: productId ?? null,
            remoteId: snapshot.remoteId,
            localOnly: snapshot.localOnly,
            values: snapshot.values,
            gallery: snapshot.gallery,
            coverKey: snapshot.coverKey,
          });
          if (version !== autosaveVersion.current) return;
          setAutosaveStatus("saved");

          if (
            editing ||
            snapshot.localOnly ||
            snapshot.gallery.some((item) => item.busy) ||
            !String(snapshot.values.price).trim()
          ) return;

          const parsed = productSchema.safeParse({
            ...snapshot.values,
            status: "draft",
            thumbnail: "",
            images: [],
          });
          if (!parsed.success) return;

          let stored = { gallery: snapshot.gallery, coverKey: snapshot.coverKey, newIds: [] };
          let productSaved = false;
          try {
            stored = await storeGalleryImages(snapshot.gallery, snapshot.coverKey);
            const id = await saveProduct({
              id: snapshot.remoteId,
              ...parsed.data,
              deliveryPrice: snapshot.values.deliveryPrice,
              images: stored.gallery.map((item) => item.id),
              thumbnail: stored.coverKey,
              status: "draft",
            });
            productSaved = true;
            setRemoteId(id);
            const savedGallery = stored.gallery.map((item, index) => ({
              ...item,
              sourceKey: snapshot.gallery[index].key,
            }));
            setGallery((current) => reuseSavedPhotoIds(current, savedGallery));
            const latest = await db.form_drafts.get(formDraftId);
            if (latest) {
              await saveFormDraft({
                ...latest,
                remoteId: id,
                gallery: savedGallery,
                coverKey: stored.coverKey,
              });
            }
            if (version === autosaveVersion.current) {
              setAutosaveStatus("queued");
            }
          } catch (error) {
            if (!productSaved && stored.newIds.length) {
              try {
                await discardStoredImages(stored.newIds);
              } catch (cleanupError) {
                console.error("Could not clean up staged product photos.", cleanupError);
              }
            }
            throw error;
          }
        })
        .catch((error) => {
          if (version === autosaveVersion.current) {
            setAutosaveStatus(error?.message ?? "The draft could not be saved.");
          }
        });
    }, 400);

    return () => clearTimeout(autosaveTimer.current);
  }, [
    coverKey, editing, formDraftId, formDraftRouteId, gallery, localOnly,
    productId, ready, remoteId, saving, values,
  ]);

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

    const slots = good.map(() => ({ key: `new-${counter.current++}`, busy: true }));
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

  function removePhoto(key) {
    const rest = gallery.filter((g) => g.key !== key);
    setGallery(rest);
    if (coverKey === key) setCoverKey(rest.find((g) => !g.busy)?.key ?? null);
  }

  /* ---- copy a whole product (photos are shared by id) ---- */
  async function copyFrom(id) {
    setPicker(null);
    if (editing && !window.confirm("Replace this product's details and photos with the chosen product's?")) return;
    try {
      const c = await copyProductValues(id);
      // an existing product keeps its own SKU
      setValues((v) => ({ ...toValues(c.values), ...(editing ? { sku: v.sku } : {}) }));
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
    clearTimeout(autosaveTimer.current);
    autosaveVersion.current += 1;
    setSaving(true);
    setFormError("");
    setErrors({});
    let stored = { newIds: [] };
    let productSaved = false;
    try {
      await autosaveChain.current;
      const currentDraft = await db.form_drafts.get(formDraftId);
      const targetId = productId ?? currentDraft?.remoteId ?? remoteId ?? ID.unique();
      const currentGallery = reuseSavedPhotoIds(gallery, currentDraft?.gallery);
      const currentCoverKey = coverKey;
      const cover = currentGallery.some((g) => g.key === currentCoverKey)
        ? currentCoverKey
        : (currentGallery[0]?.key ?? null);
      await saveFormDraft({
        id: formDraftId,
        type: "product",
        routeId: formDraftRouteId,
        targetId: productId ?? null,
        remoteId: productId ? null : targetId,
        localOnly,
        values,
        gallery: currentGallery,
        coverKey,
      });
      // New photos are saved on the phone and queued; photos that already have an id are only kept by id.
      stored = await storeGalleryImages(currentGallery, cover);
      const id = await saveProductWithImages({ id: targetId, ...values }, stored.gallery, stored.coverKey);
      productSaved = true;
      if (!productId) setRemoteId(id);
      setGallery(stored.gallery);
      setCoverKey(stored.coverKey);
      await saveFormDraft({
        id: formDraftId,
        type: "product",
        routeId: formDraftRouteId,
        targetId: productId ?? null,
        remoteId: productId ? null : id,
        localOnly: false,
        values,
        gallery: stored.gallery,
        coverKey: stored.coverKey,
      });
      await deleteFormDraft(formDraftId);
      onDone?.(id);
    } catch (error) {
      if (!productSaved && stored.newIds.length) {
        try {
          await discardStoredImages(stored.newIds);
        } catch (cleanupError) {
          console.error("Could not clean up staged product photos.", cleanupError);
        }
      }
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
  const autosaveMessage = {
    saving: "Saving draft on this device…",
    saved: "Draft saved on this device. Complete the required fields to sync it.",
    queued: "Draft saved on this device and queued to Appwrite.",
  }[autosaveStatus] ?? autosaveStatus;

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
        {autosaveMessage && <p className="pf-hint" role="status">{autosaveMessage}</p>}

        <div className="pf-body">
          <div className="pf-col">
            <section className="pf-section">
              <h3>Photos ({gallery.length}/{MAX_PHOTOS})</h3>
              <Field
                error={errors.images}
                hint={`New photos are shrunk to about ${Math.round(TARGET_BYTES / 1024)} KB and saved as WebP, then uploaded when you are online. Copying a product fills in all its details and reuses its photos. The cover shows on the shop.`}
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
                        <button type="button" className="pf-add is-quiet" onClick={() => setPicker("copy")}>
                          <span aria-hidden="true">⧉</span>
                          Copy a product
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
                <SearchSelect
                  options={categories}
                  value={values.category}
                  onChange={changeCategory}
                  placeholder="Select or add a category"
                  searchPlaceholder="Search categories"
                  creatable
                  clearable
                  error={Boolean(errors.category)}
                  size="lg"
                  aria-label="Category"
                />
              </Field>

              <Field label="Group" htmlFor="pf-group" hint="Optional. Used to put several products in one sale." error={errors.productGroup}>
                <SearchSelect
                  options={groups}
                  value={values.productGroup}
                  onChange={set("productGroup")}
                  placeholder="Select or add a group"
                  searchPlaceholder="Search groups"
                  creatable
                  clearable
                  size="lg"
                  aria-label="Group"
                />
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
                <Field
                  label="Delivery price"
                  htmlFor="pf-delivery"
                  hint={
                    !deliveryReady
                      ? "Not saved yet: sync a product first so the app can find the delivery column."
                      : toDelivery(values.deliveryPrice) === 0
                        ? "Free delivery."
                        : `Customer pays Rs ${toDelivery(values.deliveryPrice)}. Empty means Rs ${DEFAULT_DELIVERY}.`
                  }
                >
                  <NumberInput id="pf-delivery" prefix="Rs" value={values.deliveryPrice} onChange={set("deliveryPrice")} />
                  <div className="pf-suggest">
                    {[{ label: "Free", value: "0" }, { label: `Standard Rs ${DEFAULT_DELIVERY}`, value: String(DEFAULT_DELIVERY) }].map((option) => (
                      <button type="button" key={option.value} className={values.deliveryPrice === option.value ? "is-on" : ""}
                        onClick={() => set("deliveryPrice")(option.value)}>
                        {option.label}
                      </button>
                    ))}
                  </div>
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
          {onCancel && (
            <Button
              variant="quiet"
              onClick={async () => {
                try {
                  clearTimeout(autosaveTimer.current);
                  autosaveVersion.current += 1;
                  await autosaveChain.current;
                  const currentDraft = await db.form_drafts.get(formDraftId);
                  await saveFormDraft({
                    id: formDraftId,
                    type: "product",
                    routeId: formDraftRouteId,
                    targetId: productId ?? null,
                    remoteId: currentDraft?.remoteId ?? remoteId,
                    localOnly,
                    values,
                    gallery: reuseSavedPhotoIds(gallery, currentDraft?.gallery),
                    coverKey,
                  });
                  onCancel();
                } catch (error) {
                  setFormError(error?.message ?? "The draft could not be saved.");
                }
              }}
              disabled={saving}
            >
              Cancel
            </Button>
          )}
          <Button type="submit" loading={saving} disabled={busy}>
            {busy ? "Shrinking photos…" : editing ? "Save changes" : "Add product"}
          </Button>
        </div>
      </form>

      {/* Outside the <form>, so pressing Enter in its search box can never save the product. */}
      <ProductPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        onPick={copyFrom}
        title="Choose a product to copy"
        excludeId={productId}
      />
    </>
  );
}