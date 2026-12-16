import ActionButton from "../ui/custom/buttons/ActionButton";

export default function FilterBar({ options, value, onChange }) {
  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-border bg-surface px-2 py-2">
      <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {options.map((o) => (
          <ActionButton key={o.value} size="sm" className="shrink-0 whitespace-nowrap"
            variant={value === o.value ? "primary" : "secondary"} aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}>
            {o.label}{o.count === undefined ? "" : ` (${o.count})`}
          </ActionButton>
        ))}
      </div>
    </div>
  );
}