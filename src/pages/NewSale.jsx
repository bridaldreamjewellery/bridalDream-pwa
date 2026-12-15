import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import { Field } from "../ui/custom/inputs/FormField";
import SearchSelect from "../ui/custom/inputs/SearchSelect";
import SelectInput from "../ui/custom/inputs/SelectInput";
import TextInput from "../ui/custom/inputs/TextInput";
import { getCachedUser } from "../lib/auth";
import { db } from "../lib/db";
import { recordSale } from "../lib/repo";
import { formatDiscount, priceWithSales, rs } from "../lib/sales";
import { counterSaleSchema } from "../schemas";
import { PageHeader, PageShell, Panel, StatusPill } from "../components/ui";

const paymentMethods = ["cash", "card", "transfer", "credit"].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));

const productLabel = (product) => (product.sku ? `${product.name} — ${product.sku}` : product.name);

/** Record one counter sale (a product sold in the shop). */
export default function NewSale() {
  const navigate = useNavigate();
  const [category, setCategory] = useState("");
  const [group, setGroup] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");

  const products = useLiveQuery(async () => {
    const rows = await db.products.toArray();
    const unsent = await db.shop_sales.where("syncStatus").anyOf(["pending", "failed"]).toArray();
    return rows.map((product) => {
      const sold = unsent
        .filter((sale) => sale.status !== "voided")
        .flatMap((sale) => {
          try {
            return JSON.parse(sale.items);
          } catch {
            return [];
          }
        })
        .filter((item) => item.productId === product.id)
        .reduce((sum, item) => sum + Number(item.quantity || 0), 0);
      return { ...product, available: Math.max(0, Number(product.stock || 0) - sold) };
    });
  }, [], []);
  const discounts = useLiveQuery(() => db.sales.toArray(), [], []);

  const {
    control, register, handleSubmit, setError, clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(counterSaleSchema),
    defaultValues: { paymentMethod: "cash", customerName: "", customerPhone: "", note: "" },
  });

  const sellable = useMemo(
    () => products.filter((p) => p.status === "active" && p.inStock !== false).sort((a, b) => a.name.localeCompare(b.name)),
    [products],
  );
  const categories = useMemo(() => [...new Set(sellable.map((p) => p.category).filter(Boolean))].sort(), [sellable]);
  const groups = useMemo(
    () => [...new Set(sellable.filter((p) => !category || p.category === category).map((p) => p.productGroup).filter(Boolean))].sort(),
    [sellable, category],
  );
  const filteredProducts = useMemo(
    () => sellable.filter((p) => !category || p.category === category).filter((p) => !group || p.productGroup === group),
    [sellable, category, group],
  );
  const productOptions = useMemo(() => filteredProducts.map(productLabel), [filteredProducts]);

  const selectedProduct = sellable.find((p) => p.id === selectedProductId);
  const priced = selectedProduct ? priceWithSales(selectedProduct, discounts) : { price: 0, applied: [] };
  const total = priced.price;

  function changeCategory(value) {
    clearErrors("root");
    setCategory(value);
    setGroup("");
    setSelectedProductId("");
  }
  function changeGroup(value) {
    clearErrors("root");
    setGroup(value);
    setSelectedProductId("");
  }
  function changeProduct(value) {
    clearErrors("root");
    if (!value) return setSelectedProductId("");
    const product = filteredProducts.find((item) => productLabel(item) === value);
    if (!product) return;
    setSelectedProductId(product.id);
    setCategory(product.category);
    setGroup(product.productGroup || "");
  }

  async function submit(values) {
    if (!selectedProduct) return setError("root", { message: "Please choose a product." });
    if (!selectedProduct.available) return setError("root", { message: "This product is sold out." });
    try {
      const user = await getCachedUser();
      await recordSale({
        ...values,
        user,
        lines: [{ product: selectedProduct, quantity: 1, unitPrice: selectedProduct.price, finalPrice: total }],
      });
      navigate("/sales/counter");
    } catch (error) {
      setError("root", { message: error?.message ?? "Could not record the sale." });
    }
  }

  return (
    <PageShell>
      <PageHeader
        back={{ to: "/sales/counter", label: "Back to counter sales" }}
        title="New counter sale"
        subtitle="Saved on this phone first and sent when online."
      />

      <form onSubmit={handleSubmit(submit)} className="grid gap-5 sm:gap-6 lg:grid-cols-[1fr_22rem]" noValidate>
        <Panel title="Choose a product" className="space-y-4">
          <div className="space-y-4">
            <Field label="Category" as="div">
              <SearchSelect options={categories} value={category} onChange={changeCategory} placeholder="Select category" searchPlaceholder="Search categories" creatable={false} aria-label="Category" />
            </Field>
            <Field label="Group" optional as="div">
              <SearchSelect options={groups} value={group} onChange={changeGroup} placeholder="Select group" searchPlaceholder="Search groups" creatable={false} disabled={!category} aria-label="Group" />
            </Field>
            <Field label="Product" as="div">
              <SearchSelect
                options={productOptions}
                value={selectedProduct ? productLabel(selectedProduct) : ""}
                onChange={changeProduct}
                placeholder="Select product"
                searchPlaceholder="Search products"
                creatable={false}
                disabled={!category}
                menuMinWidth={280}
                aria-label="Product"
              />
            </Field>

            {selectedProduct && (
              <div className="space-y-3 rounded-xl border border-border bg-surface-alt p-3 min-[360px]:p-4">
                <div className="min-w-0">
                  <p className="break-words font-medium">{selectedProduct.name}</p>
                  <p className="mt-0.5 break-words text-sm text-muted">
                    {[selectedProduct.sku, selectedProduct.category, selectedProduct.productGroup].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {priced.applied.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {priced.applied.map((sale) => (
                      <StatusPill key={sale.id} tone="accent">{sale.title}: {formatDiscount(sale)}</StatusPill>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className={`text-sm ${selectedProduct.available ? "text-success" : "text-error"}`}>
                    {selectedProduct.available ? `${selectedProduct.available} available` : "Sold out"}
                  </span>
                  <span className="text-right">
                    {total !== Number(selectedProduct.price) && (
                      <span className="mr-2 text-sm text-muted line-through">{rs(selectedProduct.price)}</span>
                    )}
                    <span className="font-semibold">{rs(total)}</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        </Panel>

        <Panel title="Sale details" className="space-y-4 lg:self-start">
          <div className="space-y-4">
            <Controller
              name="paymentMethod"
              control={control}
              render={({ field }) => <SelectInput label="Payment method" value={field.value} onChange={field.onChange} options={paymentMethods} />}
            />
            <TextInput label="Customer name" placeholder="Optional" error={errors.customerName?.message} {...register("customerName")} />
            <TextInput label="Customer phone" inputMode="tel" placeholder="03xx xxx xxxx" error={errors.customerPhone?.message} {...register("customerPhone")} />
            <TextInput label="Note" as="textarea" rows={2} placeholder="Optional" error={errors.note?.message} {...register("note")} />

            <div className="flex items-baseline justify-between gap-4 border-t border-border pt-4 text-lg font-semibold">
              <span>Total</span>
              <span>{rs(total)}</span>
            </div>

            {errors.root && <p role="alert" className="text-sm text-error">{errors.root.message}</p>}
            <ActionButton type="submit" loading={isSubmitting} disabled={!selectedProduct || !selectedProduct.available} className="w-full">
              Create sale
            </ActionButton>
          </div>
        </Panel>
      </form>
    </PageShell>
  );
}