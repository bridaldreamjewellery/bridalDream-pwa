// src/components/OrderMessages.jsx
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SelectInput from "../ui/custom/inputs/SelectInput";
import { db } from "../lib/db";
import { buildMessage, TEMPLATES, whatsappNumber } from "../lib/orderMessages";

const linkClass = "rounded-xl border border-border px-4 py-2 text-sm font-medium text-text hover:bg-accent-soft";

export default function OrderMessages({ order }) {
  const products = useLiveQuery(() => db.products.toArray(), [], []);
  const [chosen, setChosen] = useState(null); // null = follow the order's status
  const [draft, setDraft] = useState(null); // null = not edited by hand
  const [typedEmail, setTypedEmail] = useState("");
  const [copied, setCopied] = useState(false);

  const template = chosen ?? order.status ?? "pending";
  const message = buildMessage(template, order, products);
  const body = draft ?? message.body;
  const phone = whatsappNumber(order.customer?.phone);
  const email = (order.customer?.email ?? typedEmail).trim();

  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
    } catch {
      window.alert("Could not copy. Select the text and copy it instead.");
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-semibold">Send message</h2>

      <SelectInput
        label="Template"
        value={template}
        onChange={(e) => {
          setChosen(e?.target?.value ?? e);
          setDraft(null);
          setCopied(false);
        }}
        options={TEMPLATES.map(({ value, label }) => ({ value, label }))}
      />

      <label className="block space-y-1">
        <span className="text-sm text-muted">Message (you can edit it before sending)</span>
        <textarea
          rows={8}
          value={body}
          onChange={(e) => {
            setDraft(e.target.value);
            setCopied(false);
          }}
          className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text"
        />
      </label>

      {!order.customer?.email && (
        <label className="block space-y-1">
          <span className="text-sm text-muted">Customer email (this order has none)</span>
          <input
            type="email"
            value={typedEmail}
            onChange={(e) => setTypedEmail(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text"
          />
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {phone ? (
          <a className={linkClass} href={`https://wa.me/${phone}?text=${encodeURIComponent(body)}`} target="_blank" rel="noreferrer">
            Open in WhatsApp
          </a>
        ) : (
          <span className="text-sm text-error">No valid phone number for WhatsApp.</span>
        )}
        {email && (
          <a className={linkClass} href={`mailto:${encodeURIComponent(email).replace("%40", "@")}?subject=${encodeURIComponent(message.subject)}&body=${encodeURIComponent(body)}`}>
            Open in email
          </a>
        )}
        <ActionButton size="sm" variant="secondary" onClick={copy}>{copied ? "Copied" : "Copy message"}</ActionButton>
      </div>
    </section>
  );
}