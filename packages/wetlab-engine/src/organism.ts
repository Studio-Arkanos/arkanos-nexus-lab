/**
 * Effet d'un échantillon sur un **organisme modèle pédagogique**.
 *
 * Positionnement de sécurité (repris mot pour mot dans l'interface) :
 * - il ne s'agit **pas** d'un test de toxicité : aucune dose létale, aucun DL50, aucune donnée
 *   écotoxicologique n'est utilisée ni calculée ;
 * - la réponse est une fonction **monotone et bornée** de trois écarts aux conditions de confort
 *   (pH, température, osmolarité) plus un terme de « charge organique » lié à la présence d'éthanol ;
 * - tous les nombres sont des modèles : ils ne doivent jamais être transposés à un organisme réel.
 */
import type { LabOrganismResult, ModelOrganismId, ModelOrganismSpec } from "./types";
import { MODEL_ORGANISMS } from "./types";

export const ORGANISM_MODEL_VERSION = "organism-response-v1";

export interface OrganismInput {
  organismId: ModelOrganismId;
  ph: number;
  temperatureC: number;
  /** Osmolarité estimée du mélange (mOsm/L) : somme des concentrations en mmol/L × facteur de dissociation. */
  osmolarityMOsm: number;
  /** Présence d'éthanol (fraction volumique 0–1) — illustre une charge organique. */
  ethanolFraction: number;
}

export const ORGANISM_DISCLAIMER_FR =
  "Modèle strictement pédagogique : aucune donnée de toxicité, aucune dose létale, aucun test sur organisme vivant. Les valeurs affichées sont des illustrations mathématiques bornées, sans valeur réglementaire, clinique ou écotoxicologique.";

export function findOrganism(id: ModelOrganismId): ModelOrganismSpec {
  const found = MODEL_ORGANISMS.find((o) => o.id === id);
  if (found) return found;
  const fallback = MODEL_ORGANISMS[0];
  if (!fallback) throw new Error("Aucun organisme modèle disponible.");
  return fallback;
}

/** Écart normalisé à une zone de confort [lo, hi] : 0 dans la zone, positif hors de la zone. */
function comfortGap(value: number, [lo, hi]: [number, number], scale: number): number {
  if (value < lo) return (lo - value) / scale;
  if (value > hi) return (value - hi) / scale;
  return 0;
}

export interface OrganismResponse {
  /** Facteur multiplicatif appliqué à l'indicateur de base (0,15 à 2,2). */
  factor: number;
  severity: 0 | 1 | 2 | 3;
  effectFr: string;
  explanationFr: string;
  gaps: { ph: number; temperature: number; osmolarity: number; ethanol: number };
}

/**
 * Réponse normalisée (fonction de pénalité quadratique bornée). Purement déterministe :
 * aucune dépendance au temps, aucune simulation stochastique.
 */
export function organismResponse(input: OrganismInput): OrganismResponse {
  const org = findOrganism(input.organismId);
  const gapPh = comfortGap(input.ph, org.phComfort, 1.5);
  const gapT = comfortGap(input.temperatureC, org.tempComfort, 8);
  const gapOsm = comfortGap(input.osmolarityMOsm, org.osmolarityComfort, Math.max(40, org.osmolarityComfort[1]));
  const ethanol = Math.max(0, Math.min(0.2, input.ethanolFraction)) / 0.2;

  const penalty = Math.min(3.5, 0.9 * gapPh ** 2 + 0.5 * gapT ** 2 + 0.35 * gapOsm ** 2 + 0.6 * ethanol ** 2);
  // L'indicateur peut augmenter légèrement en cas de stress modéré (réaction d'adaptation),
  // puis chuter fortement : modèle en cloche, borné entre 0,15 et 2,2.
  const bell = Math.exp(-((penalty - 0.8) ** 2) / 2.2);
  const factor = Math.round(Math.min(2.2, Math.max(0.15, 0.15 + 2.05 * bell)) * 100) / 100;
  const severity: 0 | 1 | 2 | 3 = penalty < 0.25 ? 0 : penalty < 1 ? 1 : penalty < 2 ? 2 : 3;

  const effectFr =
    severity === 0
      ? "inchangé"
      : severity === 1
        ? "léger stress (indicateur perturbé)"
        : severity === 2
          ? "stress marqué (indicateur fortement modifié)"
          : "activité très réduite (conditions hors zone de confort)";

  const parts: string[] = [];
  if (gapPh > 0) parts.push(`pH ${input.ph.toFixed(2)} hors zone ${org.phComfort[0]}–${org.phComfort[1]}`);
  if (gapT > 0) parts.push(`température ${input.temperatureC.toFixed(0)} °C hors zone ${org.tempComfort[0]}–${org.tempComfort[1]} °C`);
  if (gapOsm > 0) parts.push(`osmolarité ${Math.round(input.osmolarityMOsm)} mOsm/L hors zone ${org.osmolarityComfort[0]}–${org.osmolarityComfort[1]} mOsm/L`);
  if (ethanol > 0) parts.push(`charge organique modèle (éthanol ${(input.ethanolFraction * 100).toFixed(0)} % vol.)`);

  const explanationFr =
    parts.length === 0
      ? `Le mélange est dans la zone de confort de l'organisme modèle : l'indicateur « ${org.observableFr.toLowerCase()} » reste proche de sa valeur de référence (${org.baselineBpm}).`
      : `Écarts pris en compte : ${parts.join(" ; ")}. La fonction de réponse (${ORGANISM_MODEL_VERSION}) applique une pénalité quadratique bornée puis une courbe en cloche : l'indicateur est multiplié par ${factor.toFixed(2)}.`;

  return { factor, severity, effectFr, explanationFr, gaps: { ph: gapPh, temperature: gapT, osmolarity: gapOsm, ethanol } };
}

/** Construit le résultat complet affiché (observable, effet, explication, avertissement). */
export function evaluateOrganism(input: OrganismInput): LabOrganismResult {
  const org = findOrganism(input.organismId);
  const response = organismResponse(input);
  const baseline = org.baselineBpm;
  const observed = Math.max(1, Math.round(baseline * response.factor));
  return {
    organismId: org.id,
    organismNameFr: org.nameFr,
    observableFr: org.observableFr,
    baseline,
    observed,
    unit: org.observableFr.includes("cils") ? "cycles/min" : org.observableFr.includes("cardiaque") ? "bat./min" : org.observableFr.includes("CO₂") ? "unités rel./min" : "%",
    effectFr: response.effectFr,
    severity: response.severity,
    explanationFr: response.explanationFr,
    disclaimerFr: ORGANISM_DISCLAIMER_FR,
  };
}

/**
 * Osmolarité estimée du mélange (mOsm/L), à partir des concentrations (mmol/L) et du nombre
 * de particules dissociées de chaque espèce (facteur de van 't Hoff simplifié).
 */
export function estimateOsmolarity(
  concentrationsMmolPerL: Array<{ particles: number; mmolPerL: number }>,
): number {
  return concentrationsMmolPerL.reduce((sum, c) => sum + Math.max(0, c.particles) * Math.max(0, c.mmolPerL), 0);
}
