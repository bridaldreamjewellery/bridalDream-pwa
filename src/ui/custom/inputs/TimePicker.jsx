import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';

// Custom time popover (same look as DatePicker). value / onChange use 'HH:mm' (24h).
//   <TimePicker value="14:30" onChange={setTime} disabled aria-label="Start time" />
const pad = (n) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const BASE_MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

const split = (value) => {
  const [h, m] = (value || '12:00').split(':').map(Number);
  const hour24 = Number.isFinite(h) ? h : 12;
  return { minute: Number.isFinite(m) ? m : 0, pm: hour24 >= 12, hour12: hour24 % 12 || 12 };
};
const join = (hour12, minute, pm) => `${pad((hour12 % 12) + (pm ? 12 : 0))}:${pad(minute)}`;

function Column({ items, selected, onPick, label }) {
  const box = useRef(null);
  useEffect(() => {
    const node = box.current?.querySelector('[data-on="true"]');
    if (node && box.current) box.current.scrollTop = node.offsetTop - box.current.clientHeight / 2 + node.clientHeight / 2;
  }, [selected]);
  return (
    <div ref={box} role="listbox" aria-label={label} className="relative h-44 flex-1 overflow-y-auto scroll-smooth px-0.5 [scrollbar-width:thin]">
      {items.map((item) => (
        <button
          key={item}
          type="button"
          role="option"
          aria-selected={item === selected}
          data-on={item === selected}
          onClick={() => onPick(item)}
          className={`mb-0.5 grid h-9 w-full place-items-center rounded-md text-sm tabular-nums transition-colors ${
            item === selected ? 'bg-accent-tone-1 font-semibold text-white' : 'text-text hover:bg-surface-alt'
          }`}
        >
          {pad(item)}
        </button>
      ))}
    </div>
  );
}

export default function TimePicker({ value, onChange, disabled = false, error = false, 'aria-label': ariaLabel, className = '' }) {
  const root = useRef(null);
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const t = split(value);
  const minutes = BASE_MINUTES.includes(t.minute) ? BASE_MINUTES : [...BASE_MINUTES, t.minute].sort((a, b) => a - b);

  useEffect(() => {
    if (!open) return undefined;
    const rect = root.current?.getBoundingClientRect();
    setDropUp(Boolean(rect) && window.innerHeight - rect.bottom < 290 && rect.top > 290);
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('mousedown', away);
    document.addEventListener('touchstart', away, { passive: true });
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('touchstart', away);
      document.removeEventListener('keydown', esc, true);
    };
  }, [open]);

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  const set = (patch) => {
    const next = { hour12: t.hour12, minute: t.minute, pm: t.pm, ...patch };
    onChange(join(next.hour12, next.minute, next.pm));
  };

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 w-full items-center gap-2 rounded-md border bg-surface px-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          error ? 'border-error' : open ? 'border-accent-tone-1' : 'border-border hover:border-accent-tone-1/60'
        }`}
      >
        <Clock size={16} className="shrink-0 text-accent-tone-1" aria-hidden="true" />
        <span className="flex-1 truncate tabular-nums text-text">
          {pad(t.hour12)}:{pad(t.minute)} <span className="text-muted">{t.pm ? 'PM' : 'AM'}</span>
        </span>
      </button>

      <div
        role="dialog"
        aria-label="Choose a time"
        className={`absolute right-0 z-50 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface p-3 shadow-soft transition-all duration-200 ${
          dropUp ? 'bottom-full mb-1.5 origin-bottom' : 'top-full mt-1.5 origin-top'
        } ${open ? 'visible scale-100 opacity-100' : 'invisible scale-95 opacity-0'}`}
      >
        <div className="flex gap-1">
          <Column items={HOURS} selected={t.hour12} label="Hour" onPick={(hour12) => set({ hour12 })} />
          <Column items={minutes} selected={t.minute} label="Minute" onPick={(minute) => set({ minute })} />
          <div className="flex w-14 flex-col gap-1">
            {[false, true].map((pm) => (
              <button
                key={String(pm)}
                type="button"
                onClick={() => set({ pm })}
                aria-pressed={t.pm === pm}
                className={`grid h-9 place-items-center rounded-md text-xs font-medium transition-colors ${
                  t.pm === pm ? 'bg-accent-tone-1 text-white' : 'text-muted hover:bg-surface-alt hover:text-text'
                }`}
              >
                {pm ? 'PM' : 'AM'}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 flex justify-between border-t border-border pt-2 text-xs">
          <button
            type="button"
            onClick={() => { const n = new Date(); onChange(`${pad(n.getHours())}:${pad(n.getMinutes())}`); }}
            className="rounded-md px-2 py-1 font-medium text-accent-tone-1 transition-colors hover:bg-surface-alt"
          >
            Now
          </button>
          <button type="button" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-muted transition-colors hover:bg-surface-alt hover:text-text">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}