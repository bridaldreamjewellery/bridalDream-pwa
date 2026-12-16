import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { RefreshCw } from "lucide-react";
import ActionButton from "../ui/custom/buttons/ActionButton";
import { db } from "../lib/db";
import { syncNow } from "../lib/sync";

export default function SyncBar() {
  const [online, setOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);
  const pending = useLiveQuery(() => db.outbox.where("status").equals("pending").count(), [], 0);
  const lastSync = useLiveQuery(async () => (await db.meta.get("lastSyncAt"))?.value ?? null, [], null);

  useEffect(() => {
    const set = () => setOnline(navigator.onLine);
    const sync = (event) => {
      setSyncing(event.detail.state === "syncing");
      if (event.detail.state === "offline") setOnline(false);
      if (event.detail.state === "ok") setOnline(navigator.onLine);
    };
    window.addEventListener("online", set);
    window.addEventListener("offline", set);
    window.addEventListener("bd:sync", sync);
    return () => {
      window.removeEventListener("online", set);
      window.removeEventListener("offline", set);
      window.removeEventListener("bd:sync", sync);
    };
  }, []);

  const last = lastSync ? new Date(lastSync).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "not yet";

  return (
    <div role="status" className="sticky top-[env(safe-area-inset-top)] z-10 border-b border-border bg-bg">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-6 py-1 text-sm">
        <p className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${online ? "bg-success" : "bg-warning"}`} />
          <span className="font-medium">{online ? "Online" : "Offline"}</span>
          <span className="truncate text-muted">
            {pending > 0 ? `${pending} waiting to send` : online ? `Synced ${last}` : "Saved on this phone"}
          </span>
        </p>
        <ActionButton
          size="sm"
          variant="secondary"
          disabled={!navigator.onLine || syncing}
          icon={RefreshCw}
          onClick={syncNow}
          className={syncing ? "[&_svg]:animate-spin" : ""}
        >
          {syncing ? "Syncing" : "Sync now"}
        </ActionButton>
      </div>
    </div>
  );
}
