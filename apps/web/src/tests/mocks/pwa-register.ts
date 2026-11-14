/** Doublure de `virtual:pwa-register/react` pour les tests (aucun service worker en environnement de test). */
import { useState } from "react";

export function useRegisterSW(_opts?: unknown) {
  const needRefresh = useState(false);
  const offlineReady = useState(false);
  return {
    needRefresh,
    offlineReady,
    updateServiceWorker: async (_reload?: boolean) => undefined,
  };
}
