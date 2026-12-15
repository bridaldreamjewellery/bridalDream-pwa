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

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const panel = "rounded-2xl border border-border bg-surface p-6";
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

export default function OrderDetail() {
  const { id } = useParams();
  const row = useLiveQuery(() => db.orders.get(id), [id]);
  const order = useMemo(() => parseOrder(row), [row]);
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
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header>
        <Link to="/orders" className="text-sm font-medium">Back to orders</Link>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">{order.orderNumber}</h1>
        <p className="mt-1 text-sm text-muted">Placed {order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <section className={`${panel} space-y-3`}>
          <h2 className="text-xl font-semibold">Customer</h2>
          <dl className="space-y-2">
            <Row label="Name" value={order.customer?.name || "—"} />
            <Row label="Phone" value={order.customer?.phone || "—"} />
            <Row label="City" value={order.customer?.city || "—"} />
            <Row label="Address" value={order.customer?.address || "—"} />
            <Row label="Notes" value={order.customer?.notes || "—"} />
          </dl>
        </section>

        <section className={`${panel} space-y-3`}>
          <h2 className="text-xl font-semibold">Items</h2>
          <ul className="divide-y divide-border">
            {order.items.map((item) => (
              <li key={`${item.name}-${item.color ?? ""}`} className="flex justify-between gap-4 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-sm text-muted">{item.color ? `${item.color}, ` : ""}{item.qty} x {rs(item.unit)}</p>
                </div>
                <p className="shrink-0">{rs(item.qty * item.unit)}</p>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-border pt-3">
            <Row label="Subtotal" value={rs(order.subtotal)} />
            <Row label="Discount" value={`− ${rs(order.discount)}`} />
            <Row label="Delivery" value={order.delivery ? rs(order.delivery) : "Free"} />
            <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{rs(total)}</dd></div>
            <Row label="Payment" value={order.paymentMethod || "—"} />
          </dl>
        </section>
      </div>

      <form onSubmit={handleSubmit(submit)} className={`${panel} space-y-4`}>
        <h2 className="text-xl font-semibold">Update order</h2>
        <Controller name="status" control={control} render={({ field }) => <SelectInput label="Status" value={field.value} onChange={field.onChange} options={statuses} error={errors.status?.message} />} />
        {errors.root && <p className="text-sm text-error">{errors.root.message}</p>}
        <ActionButton type="submit" loading={isSubmitting}>Save changes</ActionButton>
      </form>
    </div>
  );
}
