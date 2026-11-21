/**
 * Moteur « physics-mechanics » (1.0.0) — expériences de mécanique classique (niveau L1).
 *
 * Ce que ce moteur calcule, et ce qu'il ne calcule pas
 * ---------------------------------------------------
 * Trois expériences fermées, chacune résoluble analytiquement :
 *
 * 1. **Chute libre** — un corps lâché sans vitesse initiale (ou avec), sans frottement.
 * 2. **Tir balistique** — un projectile lancé dans un plan vertical, sans frottement.
 * 3. **Pendule simple** — petites oscillations (approximation des petits angles).
 *
 * Aucune de ces expériences n'intègre d'équation différentielle par pas de temps : les solutions
 * sont **exactes** dans le modèle choisi, ce qui les rend reproductibles au bit près. C'est un choix
 * délibéré : une simulation à pas variable donnerait des résultats dépendants du pas, impossibles à
 * vérifier par un élève.
 *
 * Limites assumées (affichées à l'utilisateur)
 * --------------------------------------------
 * - Pas de frottement de l'air, pas de poussée d'Archimède, pas de rotation du corps.
 * - `g` est une **constante d'expérience**, jamais une valeur cachée : sa valeur et son incertitude
 *   sont des paramètres d'entrée, et elles sont propagées jusqu'au résultat.
 * - Le pendule est linéarisé (sin θ ≈ θ) : l'erreur relative sur la période est d'environ θ₀²/16,
 *   soit ≈ 0,16 % à 10°. Au-delà de 15°, un avertissement est émis.
 * - Aucune correction relativiste ni quantique.
 */

import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationIssue,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";
import type { Measurement } from "../units/uncertainty";

export const MECHANICS_ENGINE_ID = "physics-mechanics";
export const MECHANICS_ENGINE_VERSION = "1.0.0";

export type MechanicsExperiment = "free-fall" | "projectile" | "pendulum";

export interface MechanicsInput {
  experiment: MechanicsExperiment;
  /** Gravité en m/s² (valeur et incertitude-type). Par défaut 9,81 ± 0,01. */
  gravity?: Measurement;
  /** Chute libre : hauteur de chute en m, et vitesse initiale verticale en m/s (positive vers le haut). */
  height?: number;
  initialSpeed?: number;
  /** Tir balistique : vitesse initiale en m/s et angle de tir en degrés au-dessus de l'horizontale. */
  launchSpeed?: number;
  launchAngleDeg?: number;
  /** Pendule : longueur en m, angle initial en degrés. */
  length?: number;
  amplitudeDeg?: number;
  /** Incertitudes-types optionnelles, même unité que la grandeur associée. */
  heightUncertainty?: number;
  speedUncertainty?: number;
  lengthUncertainty?: number;
}

export interface MechanicsPoint {
  t: number;
  x: number;
  y: number;
}

export interface MechanicsResult {
  experiment: MechanicsExperiment;
  experimentLabel: string;
  /** Grandeurs principales du résultat, avec leur incertitude-type. */
  output: {
    /** Chute libre : durée de chute et vitesse d'impact. */
    duration?: Measurement;
    impactSpeed?: Measurement;
    /** Balistique : portée, hauteur maximale, durée de vol. */
    range?: Measurement;
    maxHeight?: Measurement;
    flightTime?: Measurement;
    /** Pendule : période et fréquence. */
    period?: Measurement;
    frequency?: Measurement;
  };
  /** Trajectoire échantillonnée, pour la tracé. Déterministe : pas fixe. */
  trajectory: MechanicsPoint[];
  /** Écart relatif du modèle linéarisé du pendule (0 pour les autres expériences). */
  pendulumLinearizationError?: number;
  units: Record<string, string>;
}

const DEFAULT_G: Measurement = { value: 9.81, uncertainty: 0.01, symbol: "g" };

const LABELS: Record<MechanicsExperiment, string> = {
  "free-fall": "Chute libre (sans frottement)",
  projectile: "Tir balistique (sans frottement)",
  pendulum: "Pendule simple (petites oscillations)",
};

function fail(errors: ValidationIssue[], code: string, message: string): void {
  errors.push({ code, message, severity: "error" });
}

export function createMechanicsEngine(): ScientificEngine<MechanicsInput, MechanicsResult> {
  const spec = { id: MECHANICS_ENGINE_ID, version: MECHANICS_ENGINE_VERSION, modelLevel: "L1" as const };

  return {
    id: spec.id,
    version: spec.version,
    name: "Mécanique classique (NEXUS LAB)",
    modelLevel: spec.modelLevel,
    capabilities: ["free-fall", "projectile-motion", "simple-pendulum", "uncertainty-propagation"],

    async isAvailable() {
      return true;
    },

    validateInput(input: unknown): ValidationResult {
      const issues: ValidationIssue[] = [];
      if (!input || typeof input !== "object") {
        fail(issues, "input", "Entrée absente ou invalide.");
        return { valid: false, issues };
      }
      const i = input as MechanicsInput;
      if (!["free-fall", "projectile", "pendulum"].includes(i.experiment)) {
        fail(issues, "experiment", "Expérience inconnue : attendu « free-fall », « projectile » ou « pendulum ».");
      }
      const g = i.gravity ?? DEFAULT_G;
      if (!(g.value > 0)) fail(issues, "gravity", "La gravité doit être strictement positive.");
      if (!(g.uncertainty >= 0)) fail(issues, "gravity", "L'incertitude sur la gravité doit être positive ou nulle.");

      if (i.experiment === "free-fall") {
        if (typeof i.height !== "number" || !Number.isFinite(i.height) || i.height < 0) {
          fail(issues, "height", "La hauteur de chute doit être un nombre positif ou nul.");
        }
        if (i.initialSpeed !== undefined && !Number.isFinite(i.initialSpeed)) {
          fail(issues, "initialSpeed", "La vitesse initiale doit être un nombre fini.");
        }
      }
      if (i.experiment === "projectile") {
        if (typeof i.launchSpeed !== "number" || !(i.launchSpeed > 0)) {
          fail(issues, "launchSpeed", "La vitesse de lancement doit être strictement positive.");
        }
        if (i.launchAngleDeg === undefined || i.launchAngleDeg < 0 || i.launchAngleDeg >= 90) {
          fail(issues, "launchAngle", "L'angle de tir doit être compris entre 0 et 90° (exclu).");
        }
      }
      if (i.experiment === "pendulum") {
        if (typeof i.length !== "number" || !(i.length > 0)) {
          fail(issues, "length", "La longueur du pendule doit être strictement positive.");
        }
        if (i.amplitudeDeg === undefined || i.amplitudeDeg <= 0 || i.amplitudeDeg > 90) {
          fail(issues, "amplitude", "L'amplitude doit être comprise entre 0 et 90° (exclu).");
        }
      }
      return { valid: issues.every((x) => x.severity !== "error"), issues };
    },

    async run(input: MechanicsInput, context?: EngineContext): Promise<EngineResult<MechanicsResult>> {
      const startedAt = Date.now();
      const validation = this.validateInput(input);
      if (!validation.valid) {
        const meta = await startMetadata({
          engine: spec,
          method: `physics-mechanics-${input?.experiment ?? "inconnu"}-v1`,
          input,
          now: context?.now,
        });
        return {
          ok: false,
          error: validation.issues.map((x) => x.message).join(" "),
          unsupported: false,
          metadata: finishMetadata(meta, "error", startedAt),
        };
      }

      const warnings: string[] = [];
      const g = input.gravity ?? DEFAULT_G;
      const method = `physics-mechanics-${input.experiment}-v1 (solution analytique exacte)`;

      if (input.experiment === "free-fall") return runFreeFall(input, g, method, startedAt, warnings, context);
      if (input.experiment === "projectile") return runProjectile(input, g, method, startedAt, warnings, context);
      return runPendulum(input, g, method, startedAt, warnings, context);
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Chute libre                                                                */
/* -------------------------------------------------------------------------- */

async function runFreeFall(
  input: MechanicsInput,
  g: Measurement,
  method: string,
  startedAt: number,
  warnings: string[],
  context?: EngineContext,
): Promise<EngineResult<MechanicsResult>> {
  const h = input.height as number;
  const v0 = input.initialSpeed ?? 0;
  const hU = input.heightUncertainty ?? 0;
  const v0U = input.speedUncertainty ?? 0;

  // Temps de chute : résout h = v0·t + ½·g·t²  →  t = (−v0 + √(v0² + 2gh)) / g
  const disc = v0 * v0 + 2 * g.value * h;
  if (disc < 0) {
    const meta = await startMetadata({ engine: { id: MECHANICS_ENGINE_ID, version: MECHANICS_ENGINE_VERSION, modelLevel: "L1" }, method, input, now: context?.now });
    return { ok: false, error: "Aucune solution physique (discriminant négatif).", unsupported: false, metadata: finishMetadata(meta, "error", startedAt) };
  }
  const root = Math.sqrt(disc);
  const t = (root - v0) / g.value;
  const vImpact = v0 - g.value * t;

  // t dépend de g, h et v0 : gradient analytique plutôt que numérique, pour rester exact.
  // ∂t/∂h = 1/√(v0²+2gh) ; ∂t/∂v0 = (v0/√(…)) − 1) / g ; ∂t/∂g = −t/g
  const dtdh = 1 / root;
  const dtdv0 = (v0 / root - 1) / g.value;
  const dtdg = -t / g.value;
  const duration: Measurement = {
    value: t,
    uncertainty: Math.sqrt((dtdh * hU) ** 2 + (dtdv0 * v0U) ** 2 + (dtdg * g.uncertainty) ** 2),
    symbol: "t",
  };

  // Vitesse d'impact : v = −√(v0² + 2gh) (orientée vers le bas).
  const dvdh = -g.value / root;
  const dvdv0 = -v0 / root;
  const dvdg = -h / root;
  const impactSpeed: Measurement = {
    value: Math.abs(vImpact),
    uncertainty: Math.sqrt((dvdh * hU) ** 2 + (dvdv0 * v0U) ** 2 + (dvdg * g.uncertainty) ** 2),
    symbol: "v",
  };

  const trajectory: MechanicsPoint[] = [];
  const steps = 40;
  // Si le corps est lancé vers le haut, la trajectoire remonte avant de descendre : on échantillonne
  // jusqu'au sol, pas jusqu'à la durée théorique seule.
  for (let i = 0; i <= steps; i++) {
    const ti = (t * i) / steps;
    const y = h + v0 * ti - 0.5 * g.value * ti * ti;
    trajectory.push({ t: ti, x: 0, y: Math.max(0, y) });
  }

  const meta = await startMetadata({
    engine: { id: MECHANICS_ENGINE_ID, version: MECHANICS_ENGINE_VERSION, modelLevel: "L1" },
    method,
    input,
    units: { duration: "s", impactSpeed: "m/s", height: "m", gravity: "m/s²" },
    assumptions: [
      "Chute verticale sans frottement ; la vitesse initiale est verticale (positive vers le haut).",
      "Gravité uniforme sur toute la hauteur de chute.",
    ],
    limitations: [
      "Sans frottement de l'air, la vitesse d'impact est un majorant : un objet réel arrive moins vite.",
      "Le temps de réaction, la rotation du corps et la poussée d'Archimède ne sont pas modélisés.",
    ],
    warnings,
    now: context?.now,
  });

  return {
    ok: true,
    value: {
      experiment: "free-fall",
      experimentLabel: LABELS["free-fall"],
      output: { duration, impactSpeed },
      trajectory,
      units: { duration: "s", impactSpeed: "m/s" },
    },
    metadata: finishMetadata(meta, "completed", startedAt),
  };
}

/* -------------------------------------------------------------------------- */
/* Tir balistique                                                             */
/* -------------------------------------------------------------------------- */

async function runProjectile(
  input: MechanicsInput,
  g: Measurement,
  method: string,
  startedAt: number,
  warnings: string[],
  context?: EngineContext,
): Promise<EngineResult<MechanicsResult>> {
  const v = input.launchSpeed as number;
  const angle = ((input.launchAngleDeg as number) * Math.PI) / 180;
  const vU = input.speedUncertainty ?? 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const flightTime: Measurement = {
    value: (2 * v * sin) / g.value,
    uncertainty: Math.sqrt(
      ((2 * sin) / g.value * vU) ** 2 + ((-2 * v * sin) / g.value ** 2 * g.uncertainty) ** 2,
    ),
    symbol: "t",
  };
  const range: Measurement = {
    value: (v * v * Math.sin(2 * angle)) / g.value,
    uncertainty: Math.sqrt(
      ((2 * v * Math.sin(2 * angle)) / g.value * vU) ** 2 +
        ((-v * v * Math.sin(2 * angle)) / g.value ** 2 * g.uncertainty) ** 2,
    ),
    symbol: "x",
  };
  const maxHeight: Measurement = {
    value: (v * v * sin * sin) / (2 * g.value),
    uncertainty: Math.sqrt(
      ((v * sin * sin) / g.value * vU) ** 2 + ((-v * v * sin * sin) / (2 * g.value ** 2) * g.uncertainty) ** 2,
    ),
    symbol: "y",
  };

  const trajectory: MechanicsPoint[] = [];
  const steps = 40;
  const T = flightTime.value;
  for (let i = 0; i <= steps; i++) {
    const t = (T * i) / steps;
    trajectory.push({
      t,
      x: v * cos * t,
      y: Math.max(0, v * sin * t - 0.5 * g.value * t * t),
    });
  }

  if (input.launchAngleDeg !== undefined && input.launchAngleDeg < 5) {
    warnings.push(
      "Angle de tir inférieur à 5° : la portée est très sensible à l'angle, une incertitude même faible sur celui-ci la fait beaucoup varier.",
    );
  }

  const meta = await startMetadata({
    engine: { id: MECHANICS_ENGINE_ID, version: MECHANICS_ENGINE_VERSION, modelLevel: "L1" },
    method,
    input,
    units: { range: "m", maxHeight: "m", flightTime: "s", launchSpeed: "m/s", gravity: "m/s²" },
    assumptions: [
      "Tir dans un plan vertical, sans frottement, depuis le sol (hauteur initiale nulle).",
      "Gravité uniforme ; l'angle est mesuré par rapport à l'horizontale.",
    ],
    limitations: [
      "Sans frottement, la portée réelle est toujours inférieure à celle calculée.",
      "La hauteur de départ est supposée nulle : un tir depuis une table n'est pas pris en charge dans cette version.",
      "L'incertitude sur l'angle n'est pas propagée (seules la vitesse et la gravité le sont).",
    ],
    warnings,
    now: context?.now,
  });

  return {
    ok: true,
    value: {
      experiment: "projectile",
      experimentLabel: LABELS.projectile,
      output: { range, maxHeight, flightTime },
      trajectory,
      units: { range: "m", maxHeight: "m", flightTime: "s" },
    },
    metadata: finishMetadata(meta, "completed", startedAt),
  };
}

/* -------------------------------------------------------------------------- */
/* Pendule simple                                                             */
/* -------------------------------------------------------------------------- */

async function runPendulum(
  input: MechanicsInput,
  g: Measurement,
  method: string,
  startedAt: number,
  warnings: string[],
  context?: EngineContext,
): Promise<EngineResult<MechanicsResult>> {
  const L = input.length as number;
  const amplitude = input.amplitudeDeg as number;
  const LU = input.lengthUncertainty ?? 0;
  const theta0 = (amplitude * Math.PI) / 180;

  // Période des petites oscillations : T = 2π√(L/g).
  // Propagation en valeur relative (GUM, variables indépendantes) :
  //   u(T)/T = ½·√((uL/L)² + (ug/g)²)
  // Écrite explicitement plutôt que via `combineProduct`, car l'exposant ½ s'applique au produit
  // (L/g) entier et non à chacun de ses facteurs — la forme développée évite toute ambiguïté.
  const T = 2 * Math.PI * Math.sqrt(L / g.value);
  const period: Measurement = {
    value: T,
    uncertainty: T * 0.5 * Math.sqrt((LU / L) ** 2 + (g.uncertainty / g.value) ** 2),
    symbol: "T",
  };
  const frequency: Measurement = {
    value: 1 / period.value,
    uncertainty: period.uncertainty / period.value ** 2,
    symbol: "f",
  };

  // Erreur relative de la linéarisation : T_exact/T_lin ≈ 1 + θ₀²/16, donc l'écart vaut θ₀²/16.
  const pendulumLinearizationError = theta0 ** 2 / 16;
  if (amplitude > 15) {
    warnings.push(
      `Amplitude de ${amplitude.toFixed(1)}° : l'approximation des petits angles sous-estime la période d'environ ${(pendulumLinearizationError * 100).toFixed(2)} %. Utiliser la valeur affichée comme borne inférieure.`,
    );
  }

  // Trajectoire angulaire sur une période complète (déplacement, pas temps réel d'intégration).
  const trajectory: MechanicsPoint[] = [];
  const steps = 40;
  const omega = (2 * Math.PI) / period.value;
  for (let i = 0; i <= steps; i++) {
    const t = (period.value * i) / steps;
    trajectory.push({ t, x: L * Math.sin(theta0 * Math.cos(omega * t)), y: L - L * Math.cos(theta0 * Math.cos(omega * t)) });
  }

  const meta = await startMetadata({
    engine: { id: MECHANICS_ENGINE_ID, version: MECHANICS_ENGINE_VERSION, modelLevel: "L1" },
    method,
    input,
    units: { period: "s", frequency: "Hz", length: "m", amplitude: "°", gravity: "m/s²" },
    assumptions: [
      "Pendule simple : masse ponctuelle au bout d'un fil inextensible et sans masse.",
      "Approximation des petits angles (sin θ ≈ θ) pour la période.",
      "Oscillations libres, sans amortissement ni frottement.",
    ],
    limitations: [
      "La période affichée sous-estime la période réelle de θ₀²/16 en valeur relative ; au-delà de 15°, l'écart dépasse 0,2 %.",
      "L'amplitude n'est pas propagée dans l'incertitude : seule la longueur et la gravité le sont.",
      "Un pendule physique (tige, masse étendue) n'est pas pris en charge : le moment d'inertie n'est pas modélisable ici.",
    ],
    warnings,
    now: context?.now,
  });

  return {
    ok: true,
    value: {
      experiment: "pendulum",
      experimentLabel: LABELS.pendulum,
      output: { period, frequency },
      trajectory,
      pendulumLinearizationError,
      units: { period: "s", frequency: "Hz" },
    },
    metadata: finishMetadata(meta, "completed", startedAt),
  };
}
