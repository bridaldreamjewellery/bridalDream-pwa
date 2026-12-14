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

/** A window over the page (a native <dialog>), like the one that opens to pick a file. */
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
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="pf-modal-head">
        <h2>{title}</h2>
        <button type="button" className="pf-icon-btn" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      {open && children}
    </dialog>
  );
}