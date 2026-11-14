import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { applyPreferencesToDocument, DEFAULT_PREFERENCES, settingsStore, type Preferences } from "@/storage/settings";
import { setLocale } from "@/i18n";

interface Ctx {
  prefs: Preferences;
  ready: boolean;
  update: (patch: Partial<Preferences>) => Promise<void>;
}

const PreferencesCtx = createContext<Ctx>({ prefs: DEFAULT_PREFERENCES, ready: false, update: async () => undefined });

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);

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

  const update = useCallback(async (patch: Partial<Preferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      applyPreferencesToDocument(next);
      setLocale(next.locale);
      void settingsStore.save(next).catch(() => undefined);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ prefs, ready, update }), [prefs, ready, update]);
  return <PreferencesCtx.Provider value={value}>{children}</PreferencesCtx.Provider>;
}

export function usePreferences() {
  return useContext(PreferencesCtx);
}
