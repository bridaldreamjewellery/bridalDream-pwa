// Shared page building blocks. Only theme tokens from index.css are used
// (bg-bg, bg-surface, bg-surface-alt, border-border, text-muted, text-accent, bg-accent-soft,
// text-success / warning / error, shadow-soft). Nothing in the theme changes.
// Padding steps: 12px under 360px wide, 16px up to 640px, 24px above.
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";

export const tones = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  error: "bg-error/10 text-error",
  accent: "bg-accent-soft text-accent",
  neutral: "bg-surface-alt text-muted",
};

/** Page wrapper: same width everywhere, tighter side padding on very small phones. */
export function PageShell({ children, className = "" }) {
  return (
    <div className={`mx-auto w-full min-w-0 max-w-5xl space-y-5 px-3 py-5 min-[360px]:px-4 sm:space-y-6 sm:px-6 sm:py-8 ${className}`}>
      {children}
    </div>
  );
}

/** Title, short help line, optional back link and one action. Stacks under 640px. */
export function PageHeader({ title, subtitle, action, back }) {
  return (
    <header className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-accent">
            <ArrowLeft size={16} aria-hidden="true" />
            {back.label}
          </Link>
        )}
        <h1 className="break-words text-2xl font-semibold leading-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0 [&>*]:w-full sm:[&>*]:w-auto">{action}</div>}
    </header>
  );
}

/** A bordered section with an optional title row. `flush` removes the padding (for lists that touch the edges). */
export function Panel({ title, description, action, children, className = "", flush = false, as: Tag = "section" }) {
  const head = (title || action) && (
    <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${flush ? "p-3 min-[360px]:p-4 sm:px-6" : "mb-4"}`}>
      <div className="min-w-0">
        {title && <h2 className="text-lg font-semibold">{title}</h2>}
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
  return (
    <Tag className={`min-w-0 overflow-hidden rounded-2xl border border-border bg-surface ${flush ? "" : "p-3 min-[360px]:p-4 sm:p-6"} ${className}`}>
      {head}
      {children}
    </Tag>
  );
}

/** A list container with dividers and a rounded border. */
export function ListCard({ children, className = "" }) {
  return (
    <ul className={`divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface ${className}`}>
      {children}
    </ul>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-surface px-4 py-10 text-center">
      {Icon && (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Icon size={22} aria-hidden="true" />
        </span>
      )}
      <div className="max-w-xs space-y-1">
        <p className="font-semibold">{title}</p>
        {text && <p className="text-sm text-muted">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatusPill({ tone = "neutral", children, className = "" }) {
  return (
    <span className={`inline-flex max-w-full items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone] ?? tones.neutral} ${className}`}>
      {children}
    </span>
  );
}

/** A number with a label, for the row of totals at the top of a page. */
export function Stat({ label, value, icon: Icon }) {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-surface p-3 min-[360px]:p-4">
      <div className="flex items-center gap-2 text-muted">
        {Icon && <Icon size={16} className="shrink-0" aria-hidden="true" />}
        <span className="truncate text-xs min-[360px]:text-sm">{label}</span>
      </div>
      <p className="mt-1 truncate text-xl font-semibold min-[360px]:text-2xl">{value}</p>
    </div>
  );
}

/** Switch between the two kinds of sales. current = "discounts" | "counter". */
export function SalesTabs({ current }) {
  const tabs = [
    { key: "discounts", to: "/sales", label: "Discounts" },
    { key: "counter", to: "/sales/counter", label: "Counter sales" },
  ];
  return (
    <div role="tablist" aria-label="Sales" className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-alt p-1">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          to={tab.to}
          role="tab"
          aria-selected={current === tab.key}
          className={`flex min-h-10 items-center justify-center truncate rounded-lg px-2 text-sm transition-colors ${
            current === tab.key ? "bg-surface font-semibold text-accent shadow-soft" : "text-muted hover:text-text"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}

/** label on the left, value on the right; wraps instead of overflowing on narrow screens. */
export function Row({ label, value, tone = "" }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className={`min-w-0 break-words text-right ${tone}`}>{value}</dd>
    </div>
  );
}

/** Small label above a value, for grids of facts. */
export function Meta({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium">{children}</dd>
    </div>
  );
}

/** One row of filter buttons that scrolls sideways when it does not fit. */
export function FilterChips({ options, value, onChange }) {
  return (
    <div
      role="group"
      aria-label="Filter"
      className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 min-[360px]:-mx-4 min-[360px]:px-4 sm:-mx-6 sm:px-6"
    >
      {options.map((option) => (
        <span key={option.value} className="shrink-0">
          <ActionButton size="sm" variant={value === option.value ? "primary" : "secondary"} onClick={() => onChange(option.value)}>
            {option.label}
            {option.count !== undefined ? ` (${option.count})` : ""}
          </ActionButton>
        </span>
      ))}
    </div>
  );
}

/** On / off switch with a label. */
export function Switch({ checked, onChange, label, hint, disabled }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 ${
          checked ? "bg-accent" : "bg-border"
        }`}
      >
        <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}

/** Tap-to-select chips for picking several values (categories, groups). */
export function ChipPicker({ options, value, onChange, emptyText = "Nothing to choose from yet." }) {
  if (options.length === 0) return <p className="text-sm text-muted">{emptyText}</p>;
  const toggle = (item) => onChange(value.includes(item) ? value.filter((entry) => entry !== item) : [...value, item]);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((item) => {
        const on = value.includes(item);
        return (
          <button
            key={item}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(item)}
            className={`min-h-10 max-w-full truncate rounded-full border px-3.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              on ? "border-accent bg-accent-soft font-medium text-accent" : "border-border bg-surface text-text hover:bg-surface-alt"
            }`}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}