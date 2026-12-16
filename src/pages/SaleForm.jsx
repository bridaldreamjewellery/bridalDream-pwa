// src/pages/SaleForm.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { Controller, useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import DatePicker from "../ui/custom/inputs/DatePicker";
import { Field } from "../ui/custom/inputs/FormField";
import MultiSelect from "../ui/custom/inputs/MultiSelect";
import SelectInput from "../ui/custom/inputs/SelectInput";
import TextInput from "../ui/custom/inputs/TextInput";
import { db } from "../lib/db";
import { useFileUrl } from "../lib/files";
import { ID } from "../lib/appwrite";
import { deleteFormDraft, saveFormDraft, saveSale } from "../lib/repo";
import { asList, fmtDate, formatDiscount, rs } from "../lib/sales";
import { saleSchema } from "../schemas";
import { PageHeader, PageShell, Panel, Row, StatusPill, Switch } from "../components/ui";

const discountTypes = [
  { value: "percentage", label: "Percentage off" },
  { value: "fixed", label: "Fixed amount off (Rs)" },
];

const orNull = (value) => (value?.trim() ? value.trim() : null);
const countLabel = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const str = (v) => (v === null || v === undefined ? "" : String(v));

/** Saved date -> "YYYY-MM-DD" in the phone's own time zone. */
function toDay(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

/** A saved sale -> what the form fields hold. */
const toValues = (s) => ({
  title: str(s.title), description: str(s.description), bannerText: str(s.bannerText), badgeLabel: str(s.badgeLabel),
  discountType: s.discountType ?? "percentage", discountValue: str(s.discountValue),
  minOrderAmount: s.minOrderAmount ? String(s.minOrderAmount) : "",
  categories: asList(s.categories), groups: asList(s.groups), productIds: asList(s.productIds),
  excludedProductIds: asList(s.excludedProductIds),
  startsAt: toDay(s.startsAt), endsAt: toDay(s.endsAt),
  active: s.active ?? true, stackable: Boolean(s.stackable), priority: str(s.priority),
});

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function saleInput(values, existing, status) {
  const before = existing && toValues(existing);
  const sameProducts =
    before && ["categories", "groups", "productIds"].every((key) => same(before[key], values[key]));

  return {
    id: existing?.id,
    title: values.title,
    description: orNull(values.description),
    bannerText: orNull(values.bannerText),
    badgeLabel: orNull(values.badgeLabel),
    discountType: values.discountType,
    discountValue: values.discountValue,
    ...(sameProducts
      ? {}
      : {
          scope: values.productIds.length ? "products" : "all",
          categories: values.categories,
          groups: values.groups,
          productIds: values.productIds,
          excludedProductIds: [],
        }),
    minOrderAmount: values.minOrderAmount,
    active: status === "draft" ? false : values.active,
    stackable: values.stackable,
    priority: values.priority,
    startsAt:
      before?.startsAt === values.startsAt
        ? existing.startsAt
        : new Date(`${values.startsAt}T00:00:00`).toISOString(),
    endsAt:
      before?.endsAt === values.endsAt
        ? existing.endsAt
        : new Date(`${values.endsAt}T23:59:59.999`).toISOString(),
    status,
  };
}

function ProductThumb({ product }) {
  const src = useFileUrl(product.thumbnail ?? product.images?.[0]);
  return (
    <span className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-surface-alt">
      {src && <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />}
    </span>
  );
}

export default function SaleForm() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const editId = params.get("edit");
  const routeDraftId = params.get("draft");
  const [generatedDraftId] = useState(() => ID.unique());
  const formDraftRouteId = routeDraftId ?? generatedDraftId;
  const formDraftId = editId ? `sale-edit-${editId}` : `sale-new-${formDraftRouteId}`;
  const [existing, setExisting] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [remoteId, setRemoteId] = useState(null);
  const [localOnly, setLocalOnly] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState("");
  const products = useLiveQuery(() => db.products.toArray(), [], []);
  const autosaveVersion = useRef(0);
  const autosaveChain = useRef(Promise.resolve());
  const autosaveTimer = useRef(null);
  const submissionSaved = useRef(false);
  const submittedValues = useRef(null);

  const {
    register, control, handleSubmit, setError, setValue, watch, reset,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm({
    resolver: zodResolver(saleSchema),
    defaultValues: {
      title: "", description: "", bannerText: "", badgeLabel: "",
      discountType: "percentage", discountValue: "", minOrderAmount: "",
      categories: [], groups: [], productIds: [], excludedProductIds: [],
      startsAt: "", endsAt: "", active: true, stackable: false, priority: "",
    },
  });
  const values = watch();
  const serializedValues = JSON.stringify(values);

  useEffect(() => {
    if (serializedValues !== submittedValues.current) {
      submittedValues.current = serializedValues;
      submissionSaved.current = false;
    }
  }, [serializedValues]);

  useEffect(() => {
    if (!hydrated || isSubmitting || submissionSaved.current) return undefined;

    const version = ++autosaveVersion.current;
    const snapshot = JSON.parse(serializedValues);
    setAutosaveStatus("saving");
    autosaveTimer.current = setTimeout(() => {
      autosaveChain.current = autosaveChain.current
        .then(async () => {
          if (version !== autosaveVersion.current) return;
          await saveFormDraft({
            id: formDraftId,
            type: "sale",
            routeId: formDraftRouteId,
            targetId: editId ?? null,
            remoteId,
            localOnly,
            values: snapshot,
          });
          if (version !== autosaveVersion.current) return;
          setAutosaveStatus("saved");

          if (editId || localOnly) return;
          const parsed = saleSchema.safeParse(snapshot);
          if (!parsed.success) return;

          const id = await saveSale({
            ...saleInput(parsed.data, null, "draft"),
            id: remoteId ?? undefined,
          });
          setRemoteId(id);
          const latest = await db.form_drafts.get(formDraftId);
          if (latest) await saveFormDraft({ ...latest, remoteId: id });
          if (version === autosaveVersion.current) setAutosaveStatus("queued");
        })
        .catch((error) => {
          if (version === autosaveVersion.current) {
            setAutosaveStatus(error?.message ?? "The draft could not be saved.");
          }
        });
    }, 400);

    return () => clearTimeout(autosaveTimer.current);
  }, [
    editId, formDraftId, formDraftRouteId, hydrated, isSubmitting,
    localOnly, remoteId, serializedValues,
  ]);

  useEffect(() => {
    if (!editId && !routeDraftId) setParams({ draft: generatedDraftId }, { replace: true });
  }, [editId, generatedDraftId, routeDraftId, setParams]);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const draft = await db.form_drafts.get(formDraftId);
        if (editId) {
          const sale = await db.sales.get(editId);
          if (!sale) {
            if (active) setError("root", { message: "This sale is not on this phone." });
          } else if (active) {
            setExisting(sale);
            reset(draft?.values ?? toValues(sale));
          }
        } else if (active && draft) {
          setRemoteId(draft.remoteId ?? null);
          setLocalOnly(Boolean(draft.localOnly));
          reset(draft.values ?? {});
        }
      } catch (error) {
        if (active) setError("root", { message: error?.message ?? "The saved draft could not be opened." });
      } finally {
        if (active) setHydrated(true);
      }
    }
    if (formDraftId) hydrate();
    return () => {
      active = false;
    };
  }, [editId, formDraftId, reset, setError]);

  /* ---- what can be chosen ---- */
  const sellable = useMemo(
    () => products.filter((p) => p.status !== "archived").sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [products],
  );

  /** Products inside the chosen categories and groups (everything when nothing is chosen). */
  const scoped = (cats, grps) =>
    sellable.filter((p) => (!cats.length || cats.includes(p.category)) && (!grps.length || grps.includes(p.productGroup)));
  const groupsFor = (cats) => [...new Set(scoped(cats, []).map((p) => p.productGroup).filter(Boolean))].sort();
  /** Products a category / group choice adds by itself (none when nothing is chosen). */
  const matching = (cats, grps) => (cats.length || grps.length ? scoped(cats, grps).map((p) => p.id) : []);

  const categoryOptions = useMemo(() => {
    const counts = new Map();
    sellable.forEach((p) => p.category && counts.set(p.category, (counts.get(p.category) || 0) + 1));
    return [...counts]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, n]) => ({ value: name, label: name, description: countLabel(n, "product") }));
  }, [sellable]);

  const groupOptions = groupsFor(values.categories).map((name) => ({
    value: name,
    label: name,
    description: countLabel(scoped(values.categories, [name]).length, "product"),
  }));

  const productOptions = scoped(values.categories, values.groups).map((p) => ({
    value: p.id,
    label: p.name,
    description: [p.category, p.sku, rs(p.price)].filter(Boolean).join(" · "),
    product: p,
  }));

  /* ---- keep the three inputs in step with each other ---- */
  function applySelection(nextCategories, nextGroups) {
    const allowedGroups = groupsFor(nextCategories);
    const groups = nextGroups.filter((g) => allowedGroups.includes(g));

    const before = new Set(matching(values.categories, values.groups));
    const visible = new Set(scoped(nextCategories, groups).map((p) => p.id));
    // keep products picked by hand, swap the ones the old choice added for the new ones
    const productIds = [
      ...new Set([...values.productIds.filter((id) => !before.has(id)), ...matching(nextCategories, groups)]),
    ].filter((id) => visible.has(id));

    const options = { shouldDirty: true, shouldValidate: isSubmitted };
    setValue("categories", nextCategories, options);
    setValue("groups", groups, options);
    setValue("productIds", productIds, options);
  }

  async function submit(v) {
    submissionSaved.current = false;
    clearTimeout(autosaveTimer.current);
    autosaveVersion.current += 1;
    const rawValues = watch();
    submittedValues.current = JSON.stringify(rawValues);
    try {
      await autosaveChain.current;
      const currentDraft = await db.form_drafts.get(formDraftId);
      const savedId = existing?.id ?? currentDraft?.remoteId ?? remoteId ?? ID.unique();
      await saveFormDraft({
        id: formDraftId,
        type: "sale",
        routeId: formDraftRouteId,
        targetId: editId ?? null,
        remoteId: editId ? currentDraft?.remoteId ?? null : savedId,
        localOnly,
        values: rawValues,
      });
      const id = await saveSale({
        ...saleInput(v, existing, "published"),
        id: savedId,
      });
      submissionSaved.current = true;
      setRemoteId(id);
      await deleteFormDraft(formDraftId);
      navigate("/sales");
    } catch (error) {
      setError("root", { message: error?.message ?? "Could not save the sale." });
    }
  }

  async function cancel() {
    clearTimeout(autosaveTimer.current);
    autosaveVersion.current += 1;
    try {
      await autosaveChain.current;
      const currentDraft = await db.form_drafts.get(formDraftId);
      await saveFormDraft({
        id: formDraftId,
        type: "sale",
        routeId: formDraftRouteId,
        targetId: editId ?? null,
        remoteId: currentDraft?.remoteId ?? remoteId,
        localOnly,
        values: watch(),
      });
      navigate("/sales");
    } catch (error) {
      setError("root", { message: error?.message ?? "The draft could not be saved." });
    }
  }

  const isFixed = values.discountType === "fixed";
  const minOrder = Number(values.minOrderAmount || 0);
  const runs =
    values.startsAt && values.endsAt
      ? `${fmtDate(`${values.startsAt}T00:00:00`)} to ${fmtDate(`${values.endsAt}T00:00:00`)}`
      : "Choose dates";
  const appliesTo = values.productIds.length ? countLabel(values.productIds.length, "product") : "All products";
  const autosaveMessage = {
    saving: "Saving draft on this device…",
    saved: "Draft saved on this device. Complete the required fields to sync it.",
    queued: "Draft saved on this device and queued to Appwrite.",
  }[autosaveStatus] ?? autosaveStatus;

  return (
    <PageShell>
      <PageHeader
        title={editId ? "Edit sale" : "New sale"}
        subtitle="Edits are saved on this device. New complete drafts sync as unpublished."
      />

      <form onSubmit={handleSubmit(submit)} className="grid items-start gap-5 sm:gap-6 lg:grid-cols-[1fr_20rem]" noValidate>
        <div className="min-w-0 space-y-5 sm:space-y-6">
          <Panel title="Basics" description="What customers see on the shop.">
            <div className="space-y-4">
              <TextInput label="Sale name" required placeholder="e.g. Eid Collection Sale" error={errors.title?.message} {...register("title")} />
              <TextInput label="Description" as="textarea" rows={3} placeholder="Optional" error={errors.description?.message} {...register("description")} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput label="Badge label" placeholder="e.g. Eid Sale" error={errors.badgeLabel?.message} {...register("badgeLabel")} />
                <TextInput label="Banner text" placeholder="Shown on the shop banner" error={errors.bannerText?.message} {...register("bannerText")} />
              </div>
            </div>
          </Panel>

          <Panel title="Discount">
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                name="discountType"
                control={control}
                render={({ field }) => <SelectInput label="Type" value={field.value} onChange={field.onChange} options={discountTypes} />}
              />
              <TextInput
                label={isFixed ? "Amount off" : "Percentage off"}
                required
                inputMode="numeric"
                suffix={isFixed ? "Rs" : "%"}
                placeholder={isFixed ? "e.g. 500" : "e.g. 20"}
                error={errors.discountValue?.message}
                {...register("discountValue")}
              />
              <TextInput
                label="Minimum price (Rs)"
                inputMode="numeric"
                placeholder="No minimum"
                error={errors.minOrderAmount?.message}
                {...register("minOrderAmount")}
              />
            </div>
          </Panel>

          <Panel
            title="Products"
            description="Pick categories or groups to add their products automatically, or choose products one by one. Leave everything empty to include every product."
          >
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <MultiSelect
                  label="Categories"
                  value={values.categories}
                  onChange={(next) => applySelection(next, values.groups)}
                  options={categoryOptions}
                  disabled={categoryOptions.length === 0}
                  placeholder={categoryOptions.length ? "All categories" : "No categories yet"}
                  searchPlaceholder="Search categories"
                  emptyText="No categories found"
                />
                <MultiSelect
                  label="Groups"
                  value={values.groups}
                  onChange={(next) => applySelection(values.categories, next)}
                  options={groupOptions}
                  disabled={groupOptions.length === 0}
                  placeholder={groupOptions.length ? "All groups" : "No groups available"}
                  searchPlaceholder="Search groups"
                  emptyText="No groups found"
                />
              </div>
              <MultiSelect
                label="Products"
                value={values.productIds}
                onChange={(next) => setValue("productIds", next, { shouldDirty: true, shouldValidate: isSubmitted })}
                options={productOptions}
                renderThumb={(option) => <ProductThumb product={option.product} />}
                disabled={productOptions.length === 0}
                placeholder={productOptions.length ? "All products" : "No products available"}
                searchPlaceholder="Search by name, SKU or category"
                emptyText="No products found"
                visibleRows={4}
                hint={
                  values.productIds.length
                    ? `${countLabel(values.productIds.length, "product")} will get this discount.`
                    : undefined
                }
                error={errors.productIds?.message}
              />
            </div>
          </Panel>

          <Panel title="Schedule" description="Runs from the start of the first day to the end of the last day.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                name="startsAt"
                control={control}
                render={({ field }) => (
                  <Field label="Start date" optional={false} error={errors.startsAt?.message} as="div">
                    <DatePicker
                      value={field.value}
                      onChange={field.onChange}
                      max={values.endsAt}
                      error={Boolean(errors.startsAt)}
                      placeholder="Choose start date"
                      aria-label="Start date"
                    />
                  </Field>
                )}
              />
              <Controller
                name="endsAt"
                control={control}
                render={({ field }) => (
                  <Field label="End date" optional={false} error={errors.endsAt?.message} as="div">
                    <DatePicker
                      value={field.value}
                      onChange={field.onChange}
                      min={values.startsAt}
                      error={Boolean(errors.endsAt)}
                      placeholder="Choose end date"
                      aria-label="End date"
                    />
                  </Field>
                )}
              />
            </div>
          </Panel>

          <Panel title="Rules">
            <div className="divide-y divide-border">
              <Controller
                name="active"
                control={control}
                render={({ field }) => <Switch label="Active" hint="Turn off to pause it without deleting." checked={field.value} onChange={field.onChange} />}
              />
              <Controller
                name="stackable"
                control={control}
                render={({ field }) => (
                  <Switch label="Can combine with other sales" hint="Off means it is the only discount on a product." checked={field.value} onChange={field.onChange} />
                )}
              />
            </div>
            <div className="mt-4">
              <TextInput label="Priority" inputMode="numeric" placeholder="0" error={errors.priority?.message} {...register("priority")} />
              <p className="mt-1.5 text-sm text-muted">When sales overlap, the higher number is used first.</p>
            </div>
          </Panel>
        </div>

        {/* Live preview: updates while you type */}
        <aside className="space-y-4 lg:sticky lg:top-16">
          <Panel title="Preview" description="How this sale will look in your list.">
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 basis-28">
                  <p className="break-words font-semibold leading-snug">{values.title?.trim() || "Untitled sale"}</p>
                  {values.badgeLabel?.trim() && <p className="mt-0.5 text-xs font-medium text-accent">Badge: {values.badgeLabel.trim()}</p>}
                </div>
                <StatusPill tone={values.active ? "success" : "warning"}>{values.active ? "Active" : "Paused"}</StatusPill>
              </div>
              <p className="text-2xl font-semibold text-accent">
                {formatDiscount({ discountType: values.discountType, discountValue: values.discountValue || 0 })}
              </p>
              {values.bannerText?.trim() && (
                <p className="break-words rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent">{values.bannerText.trim()}</p>
              )}
              <dl className="space-y-2 border-t border-border pt-3">
                <Row label="Applies to" value={<span className="font-medium">{appliesTo}</span>} />
                {values.categories.length > 0 && <Row label="Categories" value={<span className="font-medium">{values.categories.join(", ")}</span>} />}
                {values.groups.length > 0 && <Row label="Groups" value={<span className="font-medium">{values.groups.join(", ")}</span>} />}
                <Row label="Runs" value={<span className="font-medium">{runs}</span>} />
                <Row label="Minimum price" value={<span className="font-medium">{minOrder > 0 ? rs(minOrder) : "None"}</span>} />
                <Row label="Combining" value={<span className="font-medium">{values.stackable ? "Can combine" : "Stands alone"}</span>} />
              </dl>
            </div>
          </Panel>

          {errors.root && <p role="alert" className="text-sm text-error">{errors.root.message}</p>}
          {autosaveMessage && <p role="status" className="text-sm text-muted">{autosaveMessage}</p>}
          <div className="flex flex-col-reverse gap-3 sm:flex-row lg:flex-col-reverse">
            <ActionButton variant="secondary" onClick={cancel} className="w-full">Cancel</ActionButton>
            <ActionButton type="submit" loading={isSubmitting} disabled={Boolean(editId) && !existing} className="w-full">{editId ? "Save changes" : "Save sale"}</ActionButton>
          </div>
        </aside>
      </form>
    </PageShell>
  );
}