import { Link } from "react-router";

// UI only. No form logic yet (react-hook-form and zod come later).
const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-4 text-base text-text placeholder:text-muted";
const panel = "space-y-4 rounded-2xl border border-border bg-surface p-6";

const categories = ["Bracelets", "Har", "Har sets", "Kundan sets", "Mala", "Earrings"];
const colors = ["Gold", "Silver", "Rose gold"];

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

function Check({ label }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" className="h-5 w-5 accent-accent" />
      <span>{label}</span>
    </label>
  );
}

export default function ProductForm() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header>
        <Link to="/products" className="text-sm font-medium">Back to products</Link>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Product details</h1>
        <p className="mt-1 text-sm text-muted">Saved on this phone first, then sent when you are online.</p>
      </header>

      <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
        <section className={panel}>
          <h2 className="text-xl font-semibold">Photos</h2>
          <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-alt p-4 text-center transition-colors hover:bg-accent-soft">
            <span className="font-medium">Take or choose a photo</span>
            <span className="text-sm text-muted">Use a plain light background</span>
            <input type="file" accept="image/*" capture="environment" className="sr-only" />
          </label>
          <div className="grid grid-cols-3 gap-3">
            {["Main", "Photo 2", "Photo 3"].map((n) => (
              <div key={n} className="flex aspect-square items-center justify-center rounded-xl bg-surface-alt text-xs text-muted">
                {n}
              </div>
            ))}
          </div>
        </section>

        <section className={panel}>
          <h2 className="text-xl font-semibold">Basic details</h2>
          <Field label="Name"><input className={inputClass} placeholder="Kundan bridal har set" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SKU"><input className={inputClass} placeholder="HS-014" /></Field>
            <Field label="Category">
              <select className={inputClass} defaultValue="">
                <option value="" disabled>Choose a category</option>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Description">
            <textarea rows={4} className={`${inputClass} py-3`} placeholder="What the customer should know" />
          </Field>
        </section>

        <section className={panel}>
          <h2 className="text-xl font-semibold">Price and stock</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Price (Rs)"><input inputMode="numeric" className={inputClass} placeholder="4650" /></Field>
            <Field label="Old price (Rs)" hint="Optional"><input inputMode="numeric" className={inputClass} placeholder="5200" /></Field>
            <Field label="Stock"><input inputMode="numeric" className={inputClass} placeholder="6" /></Field>
          </div>
          <Check label="Available to order" />
        </section>

        <section className={panel}>
          <h2 className="text-xl font-semibold">Options</h2>
          <div>
            <span className="mb-1 block text-sm font-medium">Colors</span>
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <span key={c} className="flex min-h-11 items-center rounded-xl border border-border px-4 text-sm">{c}</span>
              ))}
              <button type="button" className="min-h-11 rounded-xl border border-border px-4 text-sm font-medium transition-colors hover:bg-accent-soft">
                Add color
              </button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Material"><input className={inputClass} placeholder="Brass with kundan stones" /></Field>
            <Field label="Size info"><input className={inputClass} placeholder="Adjustable" /></Field>
          </div>
        </section>

        <section className={panel}>
          <h2 className="text-xl font-semibold">Shop display</h2>
          <Check label="Featured on the home page" />
          <Check label="New arrival" />
          <Check label="Can be returned" />
          <Field label="Return window (days)"><input inputMode="numeric" className={inputClass} placeholder="7" /></Field>
          <Field label="Status">
            <select className={inputClass} defaultValue="Active">
              <option>Active</option>
              <option>Archived</option>
            </select>
          </Field>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="submit" className="min-h-11 rounded-xl bg-accent px-6 font-medium text-on-accent transition-colors hover:bg-accent-hover">
            Save product
          </button>
          <Link to="/products" className="flex min-h-11 items-center justify-center rounded-xl border border-border px-6 font-medium transition-colors hover:bg-accent-soft">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}