import { useRegisterSW } from "virtual:pwa-register/react";
import { useDict } from "@/i18n";
import { Icon } from "@/components/Icon";

/**
 * Bandeau de mise à jour PWA (registerType: "prompt") : l'utilisateur décide
 * quand appliquer la nouvelle version. Aucune mise à jour silencieuse.
 */
export function PwaUpdateBanner() {
  const d = useDict();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.warn("[pwa] enregistrement du service worker impossible", error);
    },
  });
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

export function usePwaStatus() {
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
  } = useRegisterSW();
  return { offlineReady, needRefresh };
}
