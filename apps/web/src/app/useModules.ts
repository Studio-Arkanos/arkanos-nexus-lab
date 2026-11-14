import { useEffect, useState } from "react";
import type { EngineManifest } from "@nexus-lab/simulation-contracts";
import { engineRegistry } from "@/scientific/engines/registry";
import { usePreferences } from "./PreferencesContext";
import { resolveModules, type ResolvedModule } from "./modules";

export interface ModulesState {
  engines: EngineManifest[];
  modules: ResolvedModule[];
  ready: boolean;
}

/**
 * Statut effectif des modules et des moteurs : interrogé à l'exécution
 * (`isAvailable()` de chaque moteur + capacités détectées), jamais déduit
 * d'une simple déclaration.
 */
export function useModules(): ModulesState {
  const { capabilities } = usePreferences();
  const [state, setState] = useState<ModulesState>({ engines: [], modules: resolveModules([], capabilities), ready: false });
  useEffect(() => {
    let cancelled = false;
    engineRegistry.manifests().then((engines) => {
      if (cancelled) return;
      setState({ engines, modules: resolveModules(engines, capabilities), ready: true });
    });
    return () => {
      cancelled = true;
    };
  }, [capabilities]);
  return state;
}
