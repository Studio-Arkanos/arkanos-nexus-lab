/**
 * Séquences d'animation déterministes du laboratoire virtuel.
 *
 * Chaque image (frame) décrit l'état visuel de la verrerie : niveau de remplissage, intensité
 * des bulles, des couleurs, de la turbidité et tourbillons d'agitation. L'interface ne fait
 * qu'afficher ces valeurs (elle n'invente aucune animation) : les tests peuvent donc vérifier
 * que la séquence est reproductible et physiquement cohérente (volume croissant, bulles quand
 * un gaz est formé, etc.).
 */
import type { LabAnimationFrame, LabReactionRecord, LabSolutionState } from "./types";

export const ANIMATION_FPS = 2;
export const ANIMATION_DURATION_S = 6;

export interface AnimationInput {
  solution: LabSolutionState;
  /** Capacité du récipient (mL) pour normaliser le niveau de remplissage. */
  capacityMl: number;
  records: LabReactionRecord[];
  /** Nombre d'images souhaitées (12 par défaut : 2 images/s sur 6 s). */
  frames?: number;
  /** Graine de tourbillon déterministe (par défaut 7). */
  seed?: number;
}

/**
 * Génère la séquence : montée du niveau de remplissage (0 → niveau final exprimé en fraction
 * du récipient), effervescence si un gaz est formé, montée de la couleur et de la turbidité.
 */
export function buildAnimation(input: AnimationInput): LabAnimationFrame[] {
  const count = Math.max(4, Math.min(48, input.frames ?? 12));
  const capacity = Math.max(1, input.capacityMl);
  const finalFill = Math.min(1, input.solution.volumeMl / capacity);
  const bubbleIntensity = input.solution.bubbling ? 1 : 0;
  const turbidity = Math.min(1, input.solution.turbidity);
  const seed = input.seed ?? 7;
  const rnd = mulberry32(seed);

  const captions = captionSequence(input.records, input.solution);
  const frames: LabAnimationFrame[] = [];
  for (let i = 0; i < count; i++) {
    const t = Math.round(((i / (count - 1)) * ANIMATION_DURATION_S) * 100) / 100;
    // Croissance douce (easing out) du niveau de remplissage.
    const p = i / (count - 1);
    const eased = 1 - Math.pow(1 - p, 2.2);
    const swirl = Array.from({ length: 5 }, (_, k) => {
      const angle = rnd() * Math.PI * 2 + p * Math.PI * 2;
      const radius = 0.08 + rnd() * 0.22;
      return {
        x: Math.round((0.5 + Math.cos(angle) * radius) * 1000) / 1000,
        y: Math.round((0.5 + Math.sin(angle) * radius * 0.6) * 1000) / 1000,
        r: Math.round((0.02 + rnd() * 0.035 + k * 0.002) * 1000) / 1000,
      };
    });
    frames.push({
      t,
      fillLevel: Math.round(eased * finalFill * 1000) / 1000,
      bubbleIntensity: Math.round(bubbleIntensity * Math.min(1, p * 1.4) * 100) / 100,
      colorIntensity: Math.round(Math.min(1, 0.35 + eased * 0.65) * 100) / 100,
      turbidity: Math.round(turbidity * Math.min(1, p * 1.2) * 1000) / 1000,
      swirl,
      captionFr: captions[Math.min(captions.length - 1, Math.floor(p * captions.length))] ?? "Mélange",
    });
  }
  return frames;
}

function captionSequence(records: LabReactionRecord[], solution: LabSolutionState): string[] {
  const out: string[] = ["Versement et homogénéisation"];
  for (const r of records) {
    out.push(`${r.titleFr} — ${r.convertedPercent} % converti`);
  }
  if (solution.bubbling) out.push("Effervescence : dégagement gazeux simulé");
  if (solution.turbidity > 0.02) out.push("Apparition d'un précipité");
  out.push(`Mélange stable — ${solution.volumeMl.toFixed(1)} mL · ${solution.colorLabelFr}`);
  return out;
}

/** Générateur pseudo-aléatoire déterministe (mulberry32) : aucune dépendance à Math.random. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Séquence d'animation d'un schéma réactionnel (transfert d'électrons, virage d'indicateur). */
export interface SchematicStep {
  index: number;
  electronFlow: "none" | "forward";
  highlight: "reactants" | "transition" | "products";
  captionFr: string;
}

export function buildSchematicSteps(equation: string): SchematicStep[] {
  const [left, right] = equation.split(/->|<->|=|\u2192|\u21cc/);
  const reactants = (left ?? "").trim() || "réactifs";
  const products = (right ?? "").trim() || "produits";
  return [
    { index: 0, electronFlow: "none", highlight: "reactants", captionFr: `Réactifs en présence : ${reactants}` },
    { index: 1, electronFlow: "forward", highlight: "transition", captionFr: "Rupture et formation de liaisons (état de transition schématique)" },
    { index: 2, electronFlow: "forward", highlight: "products", captionFr: `Produits formés : ${products}` },
  ];
}
