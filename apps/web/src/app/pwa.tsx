import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Icon } from "@/components/Icon";
import { useDict } from "@/i18n";

interface PwaSnapshot {
  offlineReady: boolean;
  needRefresh: boolean;
}

let snapshot: PwaSnapshot = { offlineReady: false, needRefresh: false };
const listeners = new Set<(next: PwaSnapshot) => void>();

function publishPwaSnapshot(next: PwaSnapshot): void {
  if (snapshot.offlineReady === next.offlineReady && snapshot.needRefresh === next.needRefresh) return;
  snapshot = next;
  for (const fn of listeners) fn(next);
}

/**
 * Bandeau de mise à jour PWA (registerType: "prompt") : l'utilisateur décide
 * quand appliquer la nouvelle version. Vérifie activement les mises à jour au
 * retour sur l'onglet et à la reconnexion.
 */
export function PwaUpdateBanner() {
  const d = useDict();
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | undefined>(undefined);
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, reg) {
      setRegistration(reg);
      void reg?.update();
    },
    onRegisterError(error) {
      console.warn("[pwa] enregistrement du service worker impossible", error);
    },
  });

  useEffect(() => {
    publishPwaSnapshot({ offlineReady, needRefresh });
  }, [offlineReady, needRefresh]);

  useEffect(() => {
    if (!registration || typeof window === "undefined" || typeof document === "undefined") return;
    const check = () => {
      void registration.update().catch(() => undefined);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") check();
    };
    window.addEventListener("online", check);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(check, 60 * 60 * 1000);
    return () => {
      window.removeEventListener("online", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
    };
  }, [registration]);

  if (!needRefresh) return null;
  return (
    <div className="pwa-banner" role="status">
      <Icon name="refresh" size={18} />
      <span>{d.status.updateAvailable}</span>
      <button type="button" className="btn btn--primary btn--sm" onClick={() => void updateServiceWorker(true)}>
        {d.status.update}
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setNeedRefresh(false)}>
        {d.status.later}
      </button>
    </div>
  );
}

export function usePwaStatus(): PwaSnapshot {
  const [state, setState] = useState<PwaSnapshot>(snapshot);
  useEffect(() => {
    setState(snapshot);
    listeners.add(setState);
    return () => {
      listeners.delete(setState);
    };
  }, []);
  return state;
}
