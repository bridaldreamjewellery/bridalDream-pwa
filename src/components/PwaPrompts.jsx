import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import ActionButton from "../ui/custom/buttons/ActionButton";

export default function PwaPrompts() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (dismissed || (!installPrompt && !needRefresh)) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-2xl border border-border bg-surface p-4 shadow-soft">
      <p className="font-medium">{needRefresh ? "A new version is ready" : "Install the admin app"}</p>
      <p className="mt-1 text-sm text-muted">
        {needRefresh ? "Update after you finish any current sale." : "Use it from your home screen, even with a weak connection."}
      </p>
      <div className="mt-3 flex gap-3">
        <ActionButton
          size="sm"
          onClick={() => {
            if (needRefresh) updateServiceWorker(true);
            else installPrompt?.prompt();
          }}
        >
          {needRefresh ? "Update now" : "Install"}
        </ActionButton>
        <ActionButton size="sm" variant="secondary" onClick={() => setDismissed(true)}>
          Not now
        </ActionButton>
      </div>
    </div>
  );
}
