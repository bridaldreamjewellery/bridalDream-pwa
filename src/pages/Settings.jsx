// UI only. No sync, backup or logout logic yet. Placeholder values below.
const panel = "space-y-4 rounded-2xl border border-border bg-surface p-6";
const secondary =
  "min-h-11 rounded-xl border border-border px-5 font-medium transition-colors hover:bg-accent-soft";
const primary =
  "min-h-11 rounded-xl bg-accent px-5 font-medium text-on-accent transition-colors hover:bg-accent-hover";

const issues = [
  { id: "i1", what: "Product: Pearl mala", error: "Price must be a whole number." },
  { id: "i2", what: "Order BD-261208-T9R4", error: "You do not have access to this." },
];

function Row({ label, value, tone = "" }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={`text-right ${tone}`}>{value}</dd>
    </div>
  );
}

export default function Settings() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl">Settings</h1>
      </header>

      <section className={panel}>
        <h2 className="text-xl font-semibold">Account</h2>
        <dl className="space-y-2">
          <Row label="Name" value="Shop owner" />
          <Row label="Email" value="owner@example.com" />
          <Row label="Role" value="Admin" />
        </dl>
        <p className="text-sm text-muted">You cannot log out while changes are waiting to be sent.</p>
        <button type="button" className={secondary}>Log out</button>
      </section>

      <section className={panel}>
        <h2 className="text-xl font-semibold">Sync</h2>
        <dl className="space-y-2">
          <Row label="Connection" value="Online" tone="text-success" />
          <Row label="Changes waiting to send" value="3" tone="text-warning" />
          <Row label="Last sync" value="Today, 4:36 pm" />
        </dl>
        <button type="button" className={primary}>Sync now</button>
      </section>

      <section className={panel}>
        <h2 className="text-xl font-semibold">Sync issues</h2>
        {issues.length === 0 ? (
          <p className="text-muted">Nothing needs fixing. All changes were accepted.</p>
        ) : (
          <ul className="divide-y divide-border">
            {issues.map((i) => (
              <li key={i.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="font-medium">{i.what}</p>
                  <p className="text-sm text-error">{i.error}</p>
                </div>
                <div className="flex gap-3">
                  <button type="button" className={secondary}>Try again</button>
                  <button type="button" className={`${secondary} text-error`}>Discard</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={panel}>
        <h2 className="text-xl font-semibold">Backup</h2>
        <p className="text-sm text-muted">
          Two backup files are kept on this phone. The live file updates after every change. The daily file is
          refreshed once every 24 hours.
        </p>
        <dl className="space-y-2">
          <Row label="Live backup" value="Updated 4:36 pm (182 KB)" />
          <Row label="Daily backup" value="Copied yesterday, 4:30 pm" />
          <Row label="Next daily copy" value="Today, 4:30 pm" />
        </dl>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" className={primary}>Save backup to phone</button>
          <button type="button" className={secondary}>Restore from backup</button>
        </div>
        <p className="text-sm text-muted">
          Clearing the app’s data or uninstalling it erases these files. Save a copy to your phone to keep it safe.
        </p>
      </section>

      <section className={panel}>
        <h2 className="text-xl font-semibold">This app</h2>
        <dl className="space-y-2">
          <Row label="Installed" value="Yes" tone="text-success" />
          <Row label="Protected storage" value="On" tone="text-success" />
          <Row label="Version" value="1.0.0" />
        </dl>
        <button type="button" className={secondary}>Install app</button>
      </section>
    </div>
  );
}