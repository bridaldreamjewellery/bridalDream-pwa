import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SearchInput from "../ui/custom/inputs/SearchInput";
import SelectInput from "../ui/custom/inputs/SelectInput";
import TextInput from "../ui/custom/inputs/TextInput";
import { getCachedUser } from "../lib/auth";
import { db } from "../lib/db";
import { recordSale } from "../lib/repo";
import { counterSaleSchema } from "../schemas";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const paymentMethods = ["cash", "card", "transfer", "credit"].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));

function applies(campaign, product) {
  if (!campaign.active) return false;
  const now = Date.now();
  if (campaign.startsAt && Date.parse(campaign.startsAt) > now) return false;
  if (campaign.endsAt && Date.parse(campaign.endsAt) < now) return false;
  if (campaign.scope === "category") return campaign.categories?.includes(product.category);
  if (campaign.scope === "group") return campaign.groups?.includes(product.productGroup);
  if (campaign.scope === "products") return campaign.productIds?.includes(product.id);
  return campaign.scope === "all";
}

function counterPrice(product, campaigns) {
  let price = Number(product.price || 0);
  for (const campaign of campaigns.filter((item) => applies(item, product))) {
    const next =
      campaign.discountType === "percentage"
        ? price * (1 - Number(campaign.discountValue) / 100)
        : price - Number(campaign.discountValue);
    price = Math.min(price, Math.max(0, Math.round(next)));
  }
  return price;
}

export default function NewSale() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState({});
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
  const campaigns = useLiveQuery(() => db.sales.toArray(), [], []);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(counterSaleSchema),
    defaultValues: { paymentMethod: "cash", customerName: "", customerPhone: "", note: "" },
  });

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    return products
      .filter((product) => product.status === "active" && product.inStock !== false)
      .filter((product) => !q || `${product.name} ${product.sku ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, search]);
  const lines = Object.values(cart);
  const total = lines.reduce((sum, line) => sum + counterPrice(line.product, campaigns) * line.quantity, 0);

  function changeQuantity(product, delta) {
    setCart((current) => {
      const old = current[product.id]?.quantity ?? 0;
      const quantity = Math.min(product.available, Math.max(0, old + delta));
      if (!quantity) {
        const next = { ...current };
        delete next[product.id];
        return next;
      }
      return { ...current, [product.id]: { product, quantity } };
    });
  }

  async function submit(values) {
    try {
      const user = await getCachedUser();
      await recordSale({
        ...values,
        user,
        lines: lines.map((line) => ({
          product: line.product,
          quantity: line.quantity,
          unitPrice: line.product.price,
          finalPrice: counterPrice(line.product, campaigns),
        })),
      });
      navigate("/sales");
    } catch (error) {
      setError("root", { message: error?.message ?? "Could not record the sale." });
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl">New counter sale</h1>
        <p className="mt-1 text-sm text-muted">Saved on this phone first and sent when online.</p>
      </header>

      <form onSubmit={handleSubmit(submit)} className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section className="space-y-4">
          <SearchInput value={search} onSearch={setSearch} placeholder="Search product name or SKU" />
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {shown.map((product) => {
              const quantity = cart[product.id]?.quantity ?? 0;
              return (
                <li key={product.id} className="flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{product.name}</p>
                    <p className="text-sm text-muted">{product.sku || "No SKU"} · {rs(counterPrice(product, campaigns))}</p>
                    <p className={`text-sm ${product.available ? "text-success" : "text-error"}`}>
                      {product.available ? `${product.available} available` : "Sold out"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      disabled={!quantity}
                      onClick={() => changeQuantity(product, -1)}
                    >
                      −
                    </ActionButton>
                    <span className="w-6 text-center tabular-nums">{quantity}</span>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      disabled={!product.available || quantity >= product.available}
                      onClick={() => changeQuantity(product, 1)}
                    >
                      +
                    </ActionButton>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="space-y-4 rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Sale details</h2>
          <Controller
            name="paymentMethod"
            control={control}
            render={({ field }) => (
              <SelectInput label="Payment method" value={field.value} onChange={field.onChange} options={paymentMethods} />
            )}
          />
          <TextInput label="Customer name" placeholder="Optional" error={errors.customerName?.message} {...register("customerName")} />
          <TextInput label="Customer phone" inputMode="tel" placeholder="03xx xxx xxxx" error={errors.customerPhone?.message} {...register("customerPhone")} />
          <TextInput label="Note" as="textarea" rows={2} placeholder="Optional" error={errors.note?.message} {...register("note")} />

          <div className="border-t border-border pt-4">
            <div className="flex justify-between text-lg font-semibold">
              <span>Total</span>
              <span>{rs(total)}</span>
            </div>
            <p className="mt-1 text-sm text-muted">{lines.reduce((sum, line) => sum + line.quantity, 0)} items</p>
          </div>

          {errors.root && <p className="text-sm text-error">{errors.root.message}</p>}
          <ActionButton type="submit" loading={isSubmitting} disabled={!lines.length} className="w-full">
            Record sale
          </ActionButton>
        </section>
      </form>
    </div>
  );
}
