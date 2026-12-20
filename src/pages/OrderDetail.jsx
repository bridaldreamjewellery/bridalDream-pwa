import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { Controller, useForm } from "react-hook-form";
import { Link, useParams } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SelectInput from "../ui/custom/inputs/SelectInput";
import { db } from "../lib/db";
import { parseOrder, updateOrder } from "../lib/repo";
import { orderSchema } from "../schemas";
import OrderMessages from "../components/OrderMessages";
import { useFileUrl } from "../lib/files";
import { checkTotals, resolveItems } from "../lib/orderMessages";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const panel = "overflow-hidden rounded-2xl border border-border bg-surface p-4";
const statuses = ["pending", "confirmed", "processing", "dispatched", "delivered", "cancelled", "returned"].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

function Photo({ id, name }) {
  const src = useFileUrl(id);
  return (
    <span className="block h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-alt">
      {src && <img src={src} alt={name} className="h-full w-full object-cover" />}
    </span>
  );
}

function Info({ label, children, wide }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function Item({ line }) {
  const [cover, ...more] = line.images;
  const details = [["Colour", line.color], ["Code", line.sku], ["Material", line.material], ["Size", line.size]]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`)
    .join(", ");

  return (
    <li className="space-y-2 py-3 first:pt-0">
      <div className="flex gap-3">
        {cover ? (
          <Photo id={cover} name={line.name} />
        ) : (
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-surface-alt text-xs text-muted">No photo</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="break-words font-medium leading-snug">{line.name}</p>
          <p className="text-sm text-muted">{line.qty} x {line.unit === null ? "price not saved" : rs(line.unit)}</p>
          {details && <p className="break-words text-sm text-muted">{details}</p>}
        </div>
        <p className="shrink-0 font-medium">{line.total === null ? "—" : rs(line.total)}</p>
      </div>
      {more.length > 0 && (
        <div className="flex gap-2 overflow-x-auto">
          {more.map((imageId) => <Photo key={imageId} id={imageId} name={line.name} />)}
        </div>
      )}
      {line.link && (
        <a href={line.link} target="_blank" rel="noreferrer" className="inline-block rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text hover:bg-accent-soft">
          View product
        </a>
      )}
    </li>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const row = useLiveQuery(() => db.orders.get(id), [id]);
  const order = useMemo(() => parseOrder(row), [row]);
  const products = useLiveQuery(() => db.products.toArray(), [], []);
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      status: "confirmed",
    },
  });

  useEffect(() => {
    if (order) {
      reset({
        status: order.status ?? "confirmed",
      });
    }
  }, [order, reset]);

  async function submit(values) {
    try {
      await updateOrder(id, values);
    } catch (error) {
      setError("root", { message: error?.message ?? "Could not update the order." });
    }
  }

  if (!order) return <main className="mx-auto max-w-5xl px-6 py-8 text-muted">This order is not on this phone yet.</main>;

  const total = Number(order.total || 0);
  const lines = resolveItems(order.items, products);
  const problems = checkTotals(order, lines);
  const customer = order.customer ?? {};

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3 px-4 py-4">
      <header>
        <Link to="/orders" className="text-sm font-medium">Back to orders</Link>
        <h1 className="mt-1 break-words text-2xl font-semibold">{order.orderNumber}</h1>
        <p className="text-sm text-muted">Placed {order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"}</p>
      </header>

      <form onSubmit={handleSubmit(submit)} className={`${panel} space-y-2`}>
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <Controller name="status" control={control} render={({ field }) => <SelectInput label="Status" value={field.value} onChange={field.onChange} options={statuses} error={errors.status?.message} />} />
          </div>
          <ActionButton type="submit" loading={isSubmitting}>Save</ActionButton>
        </div>
        {errors.root && <p className="text-sm text-error">{errors.root.message}</p>}
      </form>

      {row && "isFake" in row && (
        <div className="flex items-center justify-between gap-3">
          <p className={`text-sm ${order.isFake ? "font-medium text-error" : "text-muted"}`}>
            {order.isFake ? "Marked as a fake order" : "Not marked as fake"}
          </p>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => submit(order.isFake ? { isFake: false, status: "pending" } : { isFake: true, status: "cancelled" })}
          >
            {order.isFake ? "Remove fake mark" : "Mark as fake"}
          </ActionButton>
        </div>
      )}

      <section className={`${panel} space-y-2`}>
        <h2 className="font-semibold">Customer</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <Info label="Name">{customer.name || "—"}</Info>
          <Info label="Phone">
            {customer.phone ? <a href={`tel:${customer.phone}`} className="text-accent">{customer.phone}</a> : "—"}
          </Info>
          <Info label="Address" wide>{[customer.address, customer.city].filter(Boolean).join(", ") || "—"}</Info>
          {customer.email && <Info label="Email" wide>{customer.email}</Info>}
          {customer.notes && <Info label="Notes" wide>{customer.notes}</Info>}
        </dl>
      </section>

      <section className={`${panel} space-y-2`}>
        <h2 className="font-semibold">Items</h2>
        <ul className="divide-y divide-border">
          {lines.map((line) => <Item key={line.key} line={line} />)}
        </ul>
        {problems.map((problem) => (
          <p key={problem} role="alert" className="text-sm text-error">{problem}</p>
        ))}
        <dl className="space-y-1 border-t border-border pt-2 text-sm">
          <Row label="Subtotal" value={rs(order.subtotal)} />
          <Row label="Discount" value={`− ${rs(order.discount)}`} />
          <Row label="Delivery" value={order.delivery ? rs(order.delivery) : "Free"} />
          <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{rs(total)}</dd></div>
          <Row label="Payment" value={order.paymentMethod || "—"} />
        </dl>
      </section>

      <OrderMessages key={order.id} order={order} />
    </div>
  );
}