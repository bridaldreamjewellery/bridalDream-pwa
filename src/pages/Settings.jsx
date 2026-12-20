import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import { getCachedUser, logout } from "../lib/auth";
import { db } from "../lib/db";
import { setTypedDelete, typedDeleteOn } from "../lib/prefs";
import { discardLine, retryAllFailed, retryLine, syncNow } from "../lib/sync";

const panel = "overflow-hidden space-y-4 rounded-2xl border border-border bg-surface p-6";

function Row({ label, value, tone = "" }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={`text-right ${tone}`}>{value}</dd>
    </div>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState("");
  const [typedDelete, setTyped] = useState(typedDeleteOn);
  const pending = useLiveQuery(() => db.outbox.where("status").equals("pending").count(), [], 0);
  const failed = useLiveQuery(() => db.outbox.where("status").equals("failed").toArray(), [], []);
  const lastSync = useLiveQuery(async () => (await db.meta.get("lastSyncAt"))?.value ?? null, [], null);

  useEffect(() => {
    getCachedUser().then(setUser);
  }, []);

  async function signOut() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      setMessage(error.message);
    }
  }

  const last = lastSync ? new Date(lastSync).toLocaleString() : "Not yet";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header><h1 className="text-3xl font-semibold sm:text-4xl">Settings</h1></header>

      <section className={panel}>
        <h2 className="text-xl font-semibold">Account</h2>
        <dl className="space-y-2">
          <Row label="Name" value={user?.name || "Admin"} />
          <Row label="Email" value={user?.email || "—"} />
          <Row label="Role" value="Admin" />
        </dl>
        {message && <p className="text-sm text-error">{message}</p>}
        <ActionButton variant="secondary" onClick={signOut}>Log out</ActionButton>
      </section>

      <section className={panel}>
        <h2 className="text-xl font-semibold">This device</h2>
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-medium">Type DELETE to confirm</span>
            <span className="block text-sm text-muted">
              When off, deleting products and orders asks only OK or Cancel. Saved on this device, not your account.
            </span>
          </span>
          <input
            type="checkbox"
            className="h-5 w-5 shrink-0"
            checked={typedDelete}
            onChange={(e) => {
              setTypedDelete(e.target.checked);
              setTyped(e.target.checked);
            }}
          />
        </label>
      </section>

      <section className={panel}>
        <h2 className="text-xl font-semibold">Sync</h2>
        <dl className="space-y-2">
          <Row label="Connection" value={navigator.onLine ? "Online" : "Offline"} tone={navigator.onLine ? "text-success" : "text-warning"} />
          <Row label="Changes waiting to send" value={pending} tone={pending ? "text-warning" : ""} />
          <Row label="Last sync" value={last} />
        </dl>
        <ActionButton onClick={syncNow} disabled={!navigator.onLine}>Sync now</ActionButton>
      </section>

      <section className={panel}>
        <h2 className="text-xl font-semibold">Sync issues</h2>
        {failed.length === 0 ? (
          <p className="text-muted">Nothing needs fixing. All changes were accepted.</p>
        ) : (
          <ul className="divide-y divide-border">
            {failed.map((line) => (
              <li key={line.seq} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="font-medium">{line.table}: {line.rowId}</p>
                  <p className="text-sm text-error">{line.lastError}</p>
                </div>
                <div className="flex gap-3">
                  <ActionButton variant="secondary" onClick={() => retryLine(line.seq)}>Try again</ActionButton>
                  <ActionButton variant="secondary" onClick={() => discardLine(line.seq)} className="text-error">Discard</ActionButton>
                </div>
              </li>
            ))}
            <li className="pt-4"><ActionButton variant="secondary" onClick={retryAllFailed}>Try all again</ActionButton></li>
          </ul>
        )}
      </section>
    </div>
  );
}