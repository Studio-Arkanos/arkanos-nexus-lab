import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { PerformanceProfile } from "@nexus-lab/simulation-contracts";
import { applyPreferencesToDocument, DEFAULT_PREFERENCES, settingsStore, type Preferences } from "@/storage/settings";
import { detectCapabilities, recommendProfile, type Capabilities, type ProfileRecommendation } from "@/services/capabilities";
import { setLocale } from "@/i18n";

interface Ctx {
  prefs: Preferences;
  ready: boolean;
  update: (patch: Partial<Preferences>) => Promise<void>;
  /** Capacités détectées une fois au démarrage (cahier des charges §12). */
  capabilities: Capabilities;
  recommendation: ProfileRecommendation;
  /** Profil effectif : préférence manuelle, ou recommandation si `auto`. */
  profile: PerformanceProfile;
}

const EMPTY_CAPS: Capabilities = {
  webgl: false,
  webgl2: false,
  wasm: false,
  indexedDb: false,
  serviceWorker: false,
  webCrypto: false,
  workers: false,
  deviceMemoryGb: null,
  hardwareConcurrency: null,
  saveData: false,
  prefersReducedMotion: false,
  touch: false,
  viewportWidth: null,
};

const PreferencesCtx = createContext<Ctx>({
  prefs: DEFAULT_PREFERENCES,
  ready: false,
  update: async () => undefined,
  capabilities: EMPTY_CAPS,
  recommendation: { profile: "standard", reasons: ["default"] },
  profile: "standard",
});

function applyProfileToDocument(profile: PerformanceProfile): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.profile = profile;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);
  const [capabilities] = useState<Capabilities>(() => detectCapabilities());
  const recommendation = useMemo(() => recommendProfile(capabilities), [capabilities]);
  const profile: PerformanceProfile = prefs.performanceProfile === "auto" ? recommendation.profile : prefs.performanceProfile;

  useEffect(() => {
    let cancelled = false;
    settingsStore.load().then((p) => {
      if (cancelled) return;
      setPrefs(p);
      applyPreferencesToDocument(p);
      setLocale(p.locale);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => applyProfileToDocument(profile), [profile]);

  const update = useCallback(async (patch: Partial<Preferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      applyPreferencesToDocument(next);
      setLocale(next.locale);
      void settingsStore.save(next).catch(() => undefined);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ prefs, ready, update, capabilities, recommendation, profile }), [prefs, ready, update, capabilities, recommendation, profile]);
  return <PreferencesCtx.Provider value={value}>{children}</PreferencesCtx.Provider>;
}

export function usePreferences() {
  return useContext(PreferencesCtx);
}
