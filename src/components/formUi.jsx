/*
  The small building blocks ProductForm uses.
  These are plain defaults so the form works straight away. To use the app's own
  inputs and buttons, change ONLY this file: keep the exported names and props,
  and re-export your components instead.
*/
import { forwardRef, useEffect, useRef, useState } from "react";
import "./productForm.css";

const cx = (...parts) => parts.filter(Boolean).join(" ");

export function Field({ label, hint, error, htmlFor, children }) {
  return (
    <div className={cx("pf-field", error && "has-error")}>
      {label && (
        <label className="pf-label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="pf-error" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="pf-hint">{hint}</p>
      )}
    </div>
  );
}

export const TextInput = forwardRef(function TextInput({ invalid, className, ...rest }, ref) {
  return <input ref={ref} className={cx("pf-input", className)} aria-invalid={invalid || undefined} {...rest} />;
});

export const TextArea = forwardRef(function TextArea({ invalid, ...rest }, ref) {
  return <textarea ref={ref} className="pf-input pf-textarea" aria-invalid={invalid || undefined} {...rest} />;
});

/**
 * Whole numbers only. onChange gets the text (digits). Typing letters does nothing.
 * prefix="Rs" shows a fixed label; stepper adds - and + buttons; max stops typing above it.
 */
export function NumberInput({ value, onChange, prefix, stepper = false, min = 0, max, invalid, ...rest }) {
  const clean = (raw) => {
    const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    return max !== undefined && Number(digits) > max ? String(max) : digits;
  };
  const bump = (step) => {
    const next = Math.min(max ?? Infinity, Math.max(min, (Number(value) || 0) + step));
    onChange(String(next));
  };

  return (
    <div className="pf-input pf-number">
      {stepper && (
        <button type="button" className="pf-step" aria-label="Less" disabled={rest.disabled} onClick={() => bump(-1)}>
          −
        </button>
      )}
      {prefix && (
        <span className="pf-prefix" aria-hidden="true">
          {prefix}
        </span>
      )}
      <input
        {...rest}
        className={stepper ? "is-center" : undefined}
        inputMode="numeric"
        autoComplete="off"
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(clean(e.target.value))}
      />
      {stepper && (
        <button type="button" className="pf-step" aria-label="More" disabled={rest.disabled} onClick={() => bump(1)}>
          +
        </button>
      )}
    </div>
  );
}

export function Select({ options, invalid, ...rest }) {
  return (
    <select className="pf-input pf-select" aria-invalid={invalid || undefined} {...rest}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Button({ variant = "primary", loading = false, children, className, ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx("pf-btn", `pf-btn-${variant}`, className)}
      disabled={loading || rest.disabled}
    >
      {loading ? "Please wait…" : children}
    </button>
  );
}

export function Toggle({ label, hint, checked, onChange, disabled }) {
  return (
    <label className={cx("pf-toggle", disabled && "is-disabled")}>
      <span className="pf-toggle-text">
        <span className="pf-toggle-label">{label}</span>
        {hint && <span className="pf-hint">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="pf-switch" aria-hidden="true" />
    </label>
  );
}

/** A list of short words (colours, tags). Enter or comma adds one. */
export function TagInput({ value, onChange, placeholder, max = 20, id }) {
  const [draft, setDraft] = useState("");

  const add = (raw) => {
    const word = raw.trim().replace(/\s+/g, " ");
    if (word && !value.includes(word) && value.length < max) onChange([...value, word]);
    setDraft("");
  };

  return (
    <div className="pf-input pf-tags">
      {value.map((tag) => (
        <span className="pf-chip" key={tag}>
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}>
            ×
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        enterKeyHint="done"
        placeholder={value.length ? "" : placeholder}
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value.slice(0, -1)) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => add(draft)}
      />
    </div>
  );
}

/**
 * A window over the page (a native <dialog>). Centred on large screens, a sheet from the
 * bottom on phones. The dialog has no padding, so a tap on the dim area is a tap outside it.
 */
export function Modal({ open, onClose, title, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="pf-modal"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="pf-modal-head">
        <h2>{title}</h2>
        <button type="button" className="pf-icon-btn" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="pf-modal-body">{open && children}</div>
    </dialog>
  );
}