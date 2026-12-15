// src/ui/custom/inputs/MultiSelect.jsx
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import useDropdownPosition, { LIST_SCROLL, listHeight } from './useDropdownPosition';

// Searchable dropdown where any number of options can be ticked.
//   options     : [{ value, label, description? }]
//   value       : array of selected values
//   onChange    : (nextArray) => void
//   renderThumb : (option) => node, optional picture shown before each row (product photos)
//   disabled    : greys the field out and ignores the pointer (pointer-events-none)
// Keyboard: arrows move, Enter ticks, Esc closes.
export default function MultiSelect({
  label,
  value = [],
  onChange,
  options = [],
  placeholder = 'Select…',
  searchPlaceholder = 'Search',
  emptyText = 'Nothing found',
  error,
  hint,
  disabled = false,
  required = false,
  renderThumb,
  align = 'auto',
  menuMinWidth = 260,
  visibleRows = 5,
  className = '',
  'aria-label': ariaLabel,
}) {
  const id = useId();
  const rootRef = useRef(null);
  const anchorRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(false);

  // reserve = search box (53px) + select-all row (37px) + border (2px)
  const { place, narrow } = useDropdownPosition(anchorRef, open, {
    minWidth: menuMinWidth,
    align,
    reserve: 92,
    rows: visibleRows,
  });
  const dropUp = Boolean(place?.dropUp);

  const q = query.trim().toLowerCase();
  const rows = useMemo(
    () => (q ? options.filter((o) => `${o.label} ${o.description ?? ''}`.toLowerCase().includes(q)) : options),
    [options, q],
  );
  const selected = useMemo(() => new Set(value), [value]);
  const firstLabel = options.find((o) => selected.has(o.value))?.label;
  const allOn = rows.length > 0 && rows.every((o) => selected.has(o.value));

  const toggle = (v) => onChange(selected.has(v) ? value.filter((x) => x !== v) : [...value, v]);
  const toggleAll = () => {
    const ids = rows.map((o) => o.value);
    onChange(allOn ? value.filter((x) => !ids.includes(x)) : [...new Set([...value, ...ids])]);
  };

  const close = (refocus = true) => {
    setOpen(false);
    setQuery('');
    if (refocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) {
      setShown(false);
      return undefined;
    }
    let second;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setShown(true));
    });
    searchRef.current?.focus();
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) close(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const onSearchKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, rows.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault(); // never submit the surrounding form
      if (rows[active]) toggle(rows[active].value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      close(false);
    }
  };

  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const hasThumbs = Boolean(renderThumb);

  return (
    <div className={`${className} ${disabled ? 'pointer-events-none opacity-60' : ''}`} ref={rootRef}>
      {label && (
        <label htmlFor={`${id}-trigger`} className="mb-2 block text-[0.8rem] font-medium text-muted lg:text-sm">
          {label}
          {required && <span className="ml-0.5 text-error" aria-hidden="true">*</span>}
        </label>
      )}

      <div ref={anchorRef} className="relative min-w-0">
        <button
          ref={triggerRef}
          id={`${id}-trigger`}
          type="button"
          role="combobox"
          aria-label={label ? undefined : ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          disabled={disabled}
          onClick={() => (open ? close() : setOpen(true))}
          onKeyDown={(e) => {
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !open) {
              e.preventDefault();
              setOpen(true);
            }
          }}
          className={`flex h-12 w-full min-w-0 items-center justify-between gap-2 rounded-md border bg-bg text-left outline-none transition focus-visible:border-accent focus-visible:ring-4 focus-visible:ring-accent/15 motion-reduce:transition-none lg:h-[3.25rem] ${
            narrow ? 'pl-2.5 text-sm' : 'pl-3.5 text-base'
          } ${value.length ? (narrow ? 'pr-14' : 'pr-16') : narrow ? 'pr-2.5' : 'pr-3.5'} ${error ? 'border-error' : 'border-border'}`}
        >
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            {value.length ? (
              <>
                {firstLabel && (
                  <span className="min-w-0 truncate rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
                    {firstLabel}
                  </span>
                )}
                {value.length > 1 && (
                  <span className="shrink-0 rounded-full bg-surface-alt px-2 py-0.5 text-xs font-medium text-muted">
                    {firstLabel ? `+${value.length - 1}` : `${value.length} selected`}
                  </span>
                )}
                {!firstLabel && value.length === 1 && <span className="text-sm text-text">1 selected</span>}
              </>
            ) : (
              <span className="truncate text-muted/60">{placeholder}</span>
            )}
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={`shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {value.length > 0 && !disabled && (
          <button
            type="button"
            aria-label="Clear selection"
            onClick={() => onChange([])}
            className={`absolute inset-y-0 flex w-7 items-center justify-center rounded-sm text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-accent ${
              narrow ? 'right-7' : 'right-9'
            }`}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}

        {open && (
          <div
            style={place ? { left: place.left, width: place.width, maxHeight: place.panelMax } : undefined}
            className={`absolute z-30 overflow-hidden rounded-md border border-border bg-surface shadow-soft transition duration-150 ease-out motion-reduce:transition-none ${
              place ? '' : 'left-0 right-0'
            } ${dropUp ? 'bottom-full mb-1.5 origin-bottom' : 'top-full mt-1.5 origin-top'} ${
              shown ? 'translate-y-0 scale-100 opacity-100' : `scale-95 opacity-0 ${dropUp ? 'translate-y-1' : '-translate-y-1'}`
            }`}
          >
            <div className="relative border-b border-border p-2">
              <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onSearchKey}
                aria-label="Filter options"
                aria-controls={`${id}-list`}
                aria-activedescendant={rows.length ? `${id}-opt-${active}` : undefined}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-sm border border-border bg-bg pl-8 pr-2 text-sm text-text outline-none placeholder:text-muted/60 focus:border-accent"
              />
            </div>

            <div className="flex h-9 items-center justify-between gap-3 border-b border-border px-3 text-xs">
              <span className="tabular-nums text-muted" aria-live="polite">
                {value.length} selected · {rows.length}/{options.length}
              </span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={toggleAll}
                disabled={rows.length === 0}
                className="font-medium text-accent disabled:opacity-50"
              >
                {allOn ? 'Clear shown' : 'Select all shown'}
              </button>
            </div>

            <ul
              ref={listRef}
              id={`${id}-list`}
              role="listbox"
              aria-multiselectable="true"
              aria-label={label || ariaLabel}
              style={{ maxHeight: place?.listMax ?? listHeight(visibleRows) }}
              className={`p-1 outline-none ${LIST_SCROLL}`}
            >
              {rows.length === 0 && <li className="flex h-9 items-center px-3 text-sm text-muted">{emptyText}</li>}
              {rows.map((o, i) => {
                const on = selected.has(o.value);
                return (
                  <li
                    key={o.value}
                    id={`${id}-opt-${i}`}
                    role="option"
                    aria-selected={on}
                    data-index={i}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => toggle(o.value)}
                    className={`flex cursor-pointer items-center gap-3 rounded-sm px-3 text-sm ${
                      hasThumbs || o.description ? 'min-h-12 py-1.5' : 'h-9'
                    } ${i === active ? 'bg-surface-alt' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded border transition-colors ${
                        on ? 'border-accent bg-accent text-on-accent' : 'border-border bg-bg'
                      }`}
                    >
                      {on && <Check size={13} />}
                    </span>
                    {hasThumbs && renderThumb(o)}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-text">{o.label}</span>
                      {o.description && <span className="block truncate text-xs text-muted">{o.description}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {(error || hint) && (
        <p id={messageId} className={`mt-2 text-sm ${error ? 'text-error' : 'text-muted'}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}