// UI only. No cart or sale logic yet. Placeholder data below.
const rs = (n) => `Rs ${n.toLocaleString("en-PK")}`;
const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-4 text-base text-text placeholder:text-muted";
const panel = "rounded-2xl border border-border bg-surface";

const results = [
  { id: "p1", name: "Kundan bridal har set", sku: "HS-014", price: 4650, stock: 6 },
  { id: "p2", name: "Pearl mala", sku: "ML-007", price: 1500, stock: 2 },
  { id: "p3", name: "Gold plated bracelet", sku: "BR-021", price: 850, stock: 0 },
];

const cart = [
  { id: "p1", name: "Kundan bridal har set", color: "Gold", qty: 1, unit: 4650 },
  { id: "p2", name: "Pearl mala", color: null, qty: 2, unit: 1500 },
];

const payments = ["Cash", "Card", "Transfer", "Credit"];
const activePayment = "Cash";

export default function NewSale() {
  const subtotal = cart.reduce((n, l) => n + l.unit * l.qty, 0);
  const discount = 250;
  const total = subtotal - discount;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-6 py-8">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl">New sale</h1>
        <p className="mt-1 text-sm text-muted">Works without internet. The sale is saved on this phone and sent later.</p>
      </header>

      <div className="grid gap-8 md:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Find a product</h2>
          <input type="search" placeholder="Search by name or SKU" className={inputClass} />
          <ul className={`${panel} divide-y divide-border`}>
            {results.map((p) => (
              <li key={p.id} className="flex items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-sm text-muted">{p.sku}, {rs(p.price)}</p>
                  <p className={`text-sm ${p.stock === 0 ? "text-error" : "text-muted"}`}>
                    {p.stock === 0 ? "Out of stock" : `${p.stock} in stock`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={p.stock === 0}
                  className="min-h-11 shrink-0 rounded-xl border border-border px-4 text-sm font-medium transition-colors hover:bg-accent-soft disabled:opacity-50"
                >
                  Add
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Cart</h2>
          <ul className={`${panel} divide-y divide-border`}>
            {cart.map((l) => (
              <li key={l.id} className="space-y-3 p-4">
                <div className="flex justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{l.name}</p>
                    {l.color && <p className="text-sm text-muted">{l.color}</p>}
                  </div>
                  <p className="shrink-0 font-medium">{rs(l.unit * l.qty)}</p>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button type="button" aria-label="Decrease quantity" className="min-h-11 w-11 rounded-xl border border-border text-lg transition-colors hover:bg-accent-soft">−</button>
                    <span className="w-8 text-center">{l.qty}</span>
                    <button type="button" aria-label="Increase quantity" className="min-h-11 w-11 rounded-xl border border-border text-lg transition-colors hover:bg-accent-soft">+</button>
                  </div>
                  <button type="button" className="min-h-11 px-2 text-sm text-error">Remove</button>
                </div>
              </li>
            ))}
          </ul>

          <dl className={`${panel} space-y-2 p-4`}>
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{rs(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd>− {rs(discount)}</dd></div>
            <div className="flex justify-between border-t border-border pt-2 text-lg font-semibold"><dt>Total</dt><dd>{rs(total)}</dd></div>
          </dl>
        </section>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Payment</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {payments.map((p) => (
            <button
              key={p}
              type="button"
              className={`min-h-11 rounded-xl border px-4 text-sm font-medium transition-colors ${
                p === activePayment ? "border-accent bg-accent-soft text-accent" : "border-border bg-surface hover:bg-accent-soft"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Customer name (optional)</span>
            <input className={inputClass} placeholder="Ayesha Khan" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Phone (optional)</span>
            <input type="tel" className={inputClass} placeholder="0300 1234567" />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Note (optional)</span>
          <input className={inputClass} placeholder="Anything to remember about this sale" />
        </label>
        <button
          type="button"
          className="min-h-11 w-full rounded-xl bg-accent px-6 font-medium text-on-accent transition-colors hover:bg-accent-hover sm:w-auto"
        >
          Complete sale, {rs(total)}
        </button>
      </section>
    </div>
  );
}