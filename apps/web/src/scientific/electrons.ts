/**
 * Structure électronique pédagogique.
 *
 * À partir de la configuration électronique publiée (ex. "[Ar]4s2 3d6"), on
 * calcule le nombre d'électrons par couche (nombre quantique principal n).
 * C'est la seule grandeur utilisée par le schéma « modèle de Bohr » : aucune
 * orbite réelle n'est simulée.
 *
 * Les cœurs de gaz nobles sont développés récursivement. Une configuration
 * marquée « (predicted) » est signalée comme telle par l'appelant.
 */
import { fail, ok, type Result } from "@nexus-lab/domain";

const NOBLE_CORES: Record<string, string> = {
  He: "1s2",
  Ne: "[He]2s2 2p6",
  Ar: "[Ne]3s2 3p6",
  Kr: "[Ar]4s2 3d10 4p6",
  Xe: "[Kr]5s2 4d10 5p6",
  Rn: "[Xe]6s2 4f14 5d10 6p6",
  Og: "[Rn]7s2 5f14 6d10 7p6",
};

const SUBSHELL_RE = /(\d)([spdfg])(\d+)/g;

export interface ElectronShells {
  shells: number[]; // index 0 = n=1
  totalElectrons: number;
  predicted: boolean;
}

export function electronShells(configuration: string): Result<ElectronShells> {
  const predicted = /predicted/i.test(configuration);
  const cleaned = configuration.replace(/\(predicted\)/i, "").trim();
  const shells: number[] = [];
  const addSub = (n: number, count: number) => {
    while (shells.length < n) shells.push(0);
    shells[n - 1] = (shells[n - 1] ?? 0) + count;
  };
  const expand = (conf: string, depth: number): Result<void> => {
    if (depth > 8) return fail("Cœur de gaz noble récursif.");
    const core = conf.match(/^\[([A-Z][a-z]?)\]/);
    let rest = conf;
    if (core) {
      const sym = core[1] as string;
      const coreConf = NOBLE_CORES[sym];
      if (!coreConf) return fail(`Cœur inconnu : [${sym}].`);
      const r = expand(coreConf, depth + 1);
      if (!r.ok) return r;
      rest = conf.slice(core[0].length);
    }
    let matched = false;
    for (const m of rest.matchAll(SUBSHELL_RE)) {
      matched = true;
      const n = Number(m[1]);
      const count = Number(m[3]);
      if (n < 1 || n > 8 || count < 1 || count > 18) return fail(`Sous-couche invalide : ${m[0]}.`);
      addSub(n, count);
    }
    if (!matched && rest.trim()) return fail(`Configuration illisible : « ${rest.trim()} ».`);
    return ok(undefined);
  };
  const r = expand(cleaned, 0);
  if (!r.ok) return r;
  const totalElectrons = shells.reduce((a, b) => a + b, 0);
  if (totalElectrons === 0) return fail("Aucun électron trouvé.");
  return ok({ shells, totalElectrons, predicted });
}

/**
 * Électrons de valence (approximation scolaire) :
 * - blocs s et p : électrons de la couche n la plus élevée ;
 * - blocs d et f : non calculés ici (définition ambiguë) → null.
 */
export function valenceElectronsApprox(shells: number[], block: "s" | "p" | "d" | "f"): number | null {
  if (block === "d" || block === "f") return null;
  return shells[shells.length - 1] ?? null;
}
