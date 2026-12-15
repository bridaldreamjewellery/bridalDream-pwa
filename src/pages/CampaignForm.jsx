import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";
import ActionButton from "../ui/custom/buttons/ActionButton";
import DatePicker from "../ui/custom/inputs/DatePicker";
import { Field } from "../ui/custom/inputs/FormField";
import SelectInput from "../ui/custom/inputs/SelectInput";
import TextInput from "../ui/custom/inputs/TextInput";
import { db } from "../lib/db";
import { saveCampaign } from "../lib/repo";
import { describeScope, fmtDate, formatDiscount } from "../lib/campaigns";
import ProductMultiPicker from "../components/ProductMultiPicker";
import { ChipPicker, PageHeader, PageShell, Panel, Switch } from "../components/ui";

/* ---- validation (limits match the Appwrite Sales table) ---- */
const num = (message) => z.coerce.number({ invalid_type_error: message, error: message });
const text = (max, label) => z.string().trim().max(max, `${label} can be at most ${max} characters.`);

export const campaignSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a name for this campaign.").max(120, "Name can be at most 120 characters."),
    description: text(500, "Description"),
    bannerText: text(160, "Banner text"),
    badgeLabel: text(40, "Badge label"),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: num("Enter a number.").int("Use a whole number.").min(1, "Enter a discount of at least 1."),
    minOrderAmount: num("Enter a number.").int("Use a whole number.").min(0, "This cannot be negative."),
    scope: z.enum(["all", "category", "group", "products"]),
    categories: z.array(z.string()),
    groups: z.array(z.string()),
    productIds: z.array(z.string()),
    excludedProductIds: z.array(z.string()),
    startsAt: z.string().min(1, "Choose a start date."),
    endsAt: z.string().min(1, "Choose an end date."),
    active: z.boolean(),
    stackable: z.boolean(),
    priority: num("Enter a number.").int("Use a whole number.").min(-1000, "Lowest is -1000.").max(1000, "Highest is 1000."),
  })
  .superRefine((v, ctx) => {
    const add = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.discountType === "percentage" && v.discountValue > 100) add("discountValue", "A percentage cannot be more than 100.");
    if (v.startsAt && v.endsAt && v.endsAt < v.startsAt) add("endsAt", "The end date must be on or after the start date.");
    if (v.scope === "category" && v.categories.length === 0) add("categories", "Choose at least one category.");
    if (v.scope === "group" && v.groups.length === 0) add("groups", "Choose at least one group.");
    if (v.scope === "products" && v.productIds.length === 0) add("productIds", "Choose at least one product.");
  });

const discountTypes = [
  { value: "percentage", label: "Percentage off" },
  { value: "fixed", label: "Fixed amount off (Rs)" },
];
const scopes = [
  { value: "all", label: "All products" },
  { value: "category", label: "Certain categories" },
  { value: "group", label: "Certain groups" },
  { value: "products", label: "Chosen products" },
];

const orNull = (value) => (value?.trim() ? value.trim() : null);

export default function CampaignForm() {
  const navigate = useNavigate();
  const products = useLiveQuery(() => db.products.toArray(), [], []);
  const categories = useMemo(() => [...new Set(products.map((p) => p.category).filter(Boolean))].sort(), [products]);
  const groups = useMemo(() => [...new Set(products.map((p) => p.productGroup).filter(Boolean))].sort(), [products]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(campaignSchema),
    defaultValues: {
      title: "",
      description: "",
      bannerText: "",
      badgeLabel: "",
      discountType: "percentage",
      discountValue: "",
      minOrderAmount: "0",
      scope: "all",
      categories: [],
      groups: [],
      productIds: [],
      excludedProductIds: [],
      startsAt: "",
      endsAt: "",
      active: true,
      stackable: false,
      priority: "0",
    },
  });
  const values = watch();

  async function submit(v) {
    try {
      await saveCampaign({
        title: v.title,
        description: orNull(v.description),
        bannerText: orNull(v.bannerText),
        badgeLabel: orNull(v.badgeLabel),
        discountType: v.discountType,
        discountValue: v.discountValue,
        scope: v.scope,
        categories: v.scope === "category" ? v.categories : [],
        groups: v.scope === "group" ? v.groups : [],
        productIds: v.scope === "products" ? v.productIds : [],
        excludedProductIds: v.excludedProductIds,
        minOrderAmount: v.minOrderAmount,
        active: v.active,
        stackable: v.stackable,
        priority: v.priority,
        startsAt: new Date(`${v.startsAt}T00:00:00`).toISOString(),
        endsAt: new Date(`${v.endsAt}T23:59:59.999`).toISOString(),
      });
      navigate("/campaigns");
    } catch (error) {
      setError("root", { message: error?.message ?? "Could not save the campaign." });
    }
  }

  const summaryDiscount = formatDiscount({ discountType: values.discountType, discountValue: values.discountValue || 0 });
  const summaryScope = describeScope(values);
  const startIso = values.startsAt ? `${values.startsAt}T00:00:00` : "";
  const endIso = values.endsAt ? `${values.endsAt}T00:00:00` : "";

  return (
    <PageShell>
      <PageHeader
        back={{ to: "/campaigns", label: "Back to campaigns" }}
        title="New discount campaign"
        subtitle="Saved on this phone first and sent when online."
      />

      <form onSubmit={handleSubmit(submit)} className="space-y-6" noValidate>
        <Panel title="Basics" description="What customers see on the shop.">
          <div className="space-y-4">
            <TextInput label="Campaign name" required error={errors.title?.message} {...register("title")} />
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
              render={({ field }) => (
                <SelectInput label="Type" value={field.value} onChange={field.onChange} options={discountTypes} />
              )}
            />
            <TextInput
              label={values.discountType === "fixed" ? "Amount off" : "Percentage off"}
              required
              inputMode="numeric"
              suffix={values.discountType === "fixed" ? "Rs" : "%"}
              error={errors.discountValue?.message}
              {...register("discountValue")}
            />
            <TextInput
              label="Minimum order (Rs)"
              inputMode="numeric"
              placeholder="0 means no minimum"
              error={errors.minOrderAmount?.message}
              {...register("minOrderAmount")}
            />
          </div>
        </Panel>

        <Panel title="Applies to" description="Choose which products get this discount.">
          <div className="space-y-4">
            <Controller
              name="scope"
              control={control}
              render={({ field }) => (
                <SelectInput label="Products" value={field.value} onChange={field.onChange} options={scopes} />
              )}
            />

            {values.scope === "category" && (
              <Controller
                name="categories"
                control={control}
                render={({ field }) => (
                  <Field label="Categories" error={errors.categories?.message} as="div">
                    <ChipPicker options={categories} value={field.value} onChange={field.onChange} emptyText="Add products with categories first." />
                  </Field>
                )}
              />
            )}
            {values.scope === "group" && (
              <Controller
                name="groups"
                control={control}
                render={({ field }) => (
                  <Field label="Groups" error={errors.groups?.message} as="div">
                    <ChipPicker options={groups} value={field.value} onChange={field.onChange} emptyText="No product groups yet." />
                  </Field>
                )}
              />
            )}
            {values.scope === "products" && (
              <Controller
                name="productIds"
                control={control}
                render={({ field }) => (
                  <Field label="Products" error={errors.productIds?.message} as="div">
                    <ProductMultiPicker label="Products in this campaign" value={field.value} onChange={field.onChange} />
                  </Field>
                )}
              />
            )}

            <details className="rounded-xl border border-border bg-surface-alt p-3">
              <summary className="min-h-9 cursor-pointer text-sm font-medium">
                Leave out some products{values.excludedProductIds.length ? ` (${values.excludedProductIds.length})` : ""}
              </summary>
              <div className="mt-3">
                <Controller
                  name="excludedProductIds"
                  control={control}
                  render={({ field }) => (
                    <ProductMultiPicker label="Products left out" value={field.value} onChange={field.onChange} />
                  )}
                />
              </div>
            </details>
          </div>
        </Panel>

        <Panel title="Schedule" description="The campaign runs from the start of the first day to the end of the last day.">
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
              render={({ field }) => (
                <Switch label="Active" hint="Turn off to pause it without deleting." checked={field.value} onChange={field.onChange} />
              )}
            />
            <Controller
              name="stackable"
              control={control}
              render={({ field }) => (
                <Switch label="Can combine with other campaigns" hint="Off means it is the only discount on a product." checked={field.value} onChange={field.onChange} />
              )}
            />
          </div>
          <div className="mt-4">
            <TextInput
              label="Priority"
              inputMode="numeric"
              placeholder="0"
              error={errors.priority?.message}
              {...register("priority")}
            />
            <p className="mt-1.5 text-sm text-muted">When campaigns overlap, the higher number is used first.</p>
          </div>
        </Panel>

        <Panel title="Summary">
          <dl className="space-y-2 text-sm">
            <div className="flex flex-wrap justify-between gap-x-4"><dt className="text-muted">Discount</dt><dd className="font-medium">{summaryDiscount}</dd></div>
            <div className="flex flex-wrap justify-between gap-x-4"><dt className="text-muted">Applies to</dt><dd className="min-w-0 break-words text-right font-medium">{summaryScope}</dd></div>
            <div className="flex flex-wrap justify-between gap-x-4"><dt className="text-muted">Runs</dt><dd className="font-medium">{values.startsAt && values.endsAt ? `${fmtDate(startIso)} to ${fmtDate(endIso)}` : "Choose dates"}</dd></div>
          </dl>
        </Panel>

        {errors.root && <p role="alert" className="text-sm text-error">{errors.root.message}</p>}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <ActionButton variant="secondary" onClick={() => navigate("/campaigns")} className="w-full sm:w-auto">
            Cancel
          </ActionButton>
          <ActionButton type="submit" loading={isSubmitting} className="w-full sm:w-auto">
            Save campaign
          </ActionButton>
        </div>
      </form>
    </PageShell>
  );
}