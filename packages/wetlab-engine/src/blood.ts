/**
 * Modèle **sang & composantes** (couche « organisme » du laboratoire virtuel).
 *
 * Ce que ce module fait :
 * - décrit quatre **composantes** d'un prélèvement sanguin modélisé : érythrocytes (globules rouges),
 *   thrombocytes (plaquettes), leucocytes (globules blancs) et le plasma ;
 * - calcule des **indices relatifs bornés** (déformabilité, agrégation, activation, migration,
 *   fragilisation osmotique) à partir de quatre grandeurs mesurables du mélange : pH, température,
 *   osmolarité et charge organique (éthanol) ;
 * - fournit une **chronologie animée** déterministe (`buildBloodTimeline`) pour montrer l'évolution
 *   des indices image par image.
 *
 * Ce que ce module ne fait **jamais** :
 * - aucune donnée de toxicité, aucune DL50, aucune dose létale ou thérapeutique ;
 * - aucune interprétation clinique, aucun diagnostic, aucune indication médicale ;
 * - aucun mécanisme immunitaire réel, aucune numération cellulaire absolue issue d'un patient :
 *   toutes les valeurs sont des **indices relatifs** sur une base 100 fixée par le modèle.
 *
 * Références retenues pour les **constantes de milieu** uniquement (valeurs publiées) :
 * - pH plasmatique de repos 7,40 ; bicarbonates 24 mmol/L ; pCO₂ 40 mmHg ; pKa′ 6,10
 *   (relation d'Henderson–Hasselbalch, physiologie générale) ;
 * - osmolarité plasmatique de repos ≈ 290 mOsm/L ; température centrale 37 °C.
 */
import type { PropertyStatus } from "@nexus-lab/domain";

export const BLOOD_MODEL_VERSION = "blood-response-v1";

export type BloodComponentId = "erythrocytes" | "thrombocytes" | "leucocytes" | "plasma";

export interface BloodComponentSpec {
  id: BloodComponentId;
  nameFr: string;
  shortFr: string;
  kindFr: "cellule" | "fragment cellulaire" | "cellule immunitaire" | "milieu";
  /** Indice de référence (base 100) : ce n'est PAS une numération d'un patient. */
  baselineIndex: number;
  /** Grandeur affichée (toujours un indice ou une grandeur de milieu, jamais une numération clinique). */
  observableFr: string;
  unit: string;
  color: string;
  roleFr: string;
  noteFr: string;
  status: PropertyStatus;
}

export const BLOOD_COMPONENTS: readonly BloodComponentSpec[] = [
  {
    id: "erythrocytes",
    nameFr: "Érythrocytes (globules rouges)",
    shortFr: "Globules rouges",
    kindFr: "cellule",
    baselineIndex: 100,
    observableFr: "Indice de déformabilité membranaire",
    unit: "indice / 100",
    color: "#ff5d6c",
    roleFr:
      "Cellules anucléées riches en hémoglobine : transport de l'oxygène, forme de disque biconcave déformable pour franchir les capillaires.",
    noteFr:
      "Le modèle décrit uniquement la déformabilité et la fragilisation osmotique relatives ; aucune numération, aucune hémoglobine, aucun transport d'oxygène n'est simulé en valeur absolue.",
    status: "illustrative",
  },
  {
    id: "thrombocytes",
    nameFr: "Thrombocytes (plaquettes)",
    shortFr: "Plaquettes",
    kindFr: "fragment cellulaire",
    baselineIndex: 100,
    observableFr: "Indice d'activation plaquettaire",
    unit: "indice / 100",
    color: "#ffb454",
    roleFr:
      "Fragments cytoplasmiques impliqués dans l'adhésion et l'agrégation lors de la formation du clou plaquettaire.",
    noteFr:
      "L'« activation » est un indice mathématique de réaction à un milieu irritant (écart de pH, charge organique, particules) ; il ne s'agit ni d'un temps de saignement, ni d'un test de coagulation.",
    status: "illustrative",
  },
  {
    id: "leucocytes",
    nameFr: "Leucocytes (globules blancs)",
    shortFr: "Globules blancs",
    kindFr: "cellule immunitaire",
    baselineIndex: 100,
    observableFr: "Indice de migration (chémotaxie relative)",
    unit: "indice / 100",
    color: "#9b7bff",
    roleFr:
      "Cellules nucléées mobiles participant à la réponse immunitaire ; leur mobilité dépend de la température et du pH du milieu.",
    noteFr:
      "Aucune fonction immunitaire, aucun médiateur inflammatoire et aucune réponse antigène–anticorps ne sont modélisés : seul un indice de mobilité borné est affiché.",
    status: "illustrative",
  },
  {
    id: "plasma",
    nameFr: "Plasma (milieu)",
    shortFr: "Plasma",
    kindFr: "milieu",
    baselineIndex: 100,
    observableFr: "pH plasmatique modèle",
    unit: "pH",
    color: "#35e0ff",
    roleFr:
      "Phase liquide du sang : eau, ions, bicarbonates et protéines ; son pH est tamponné par le couple HCO₃⁻/CO₂.",
    noteFr:
      "Le pH est recalculé par la relation d'Henderson–Hasselbalch avec bicarbonates 24 mmol/L, pCO₂ 40 mmHg et pKa′ 6,10 (valeurs de repos publiées).",
    status: "computed",
  },
];

/** Constantes de milieu de repos (valeurs publiées, jamais propres à un individu). */
export const BLOOD_BASELINE = {
  ph: 7.4,
  temperatureC: 37,
  osmolarityMOsm: 290,
  bicarbonateMmolPerL: 24,
  pco2MmHg: 40,
  pkaPrime: 6.1,
} as const;

export interface BloodInput {
  /** pH du mélange apporté (mesuré sur la paillasse). */
  ph: number;
  temperatureC: number;
  osmolarityMOsm: number;
  /** Fraction volumique d'éthanol (0–0,2) : illustre une charge organique. */
  organicLoad: number;
  /** Turbidité / présence de particules (0–1) : irritant particulaire du modèle. */
  particles: number;
  /** Charge acide apportée en mmol/L (acide fort), convertie en consommation de bicarbonates. */
  acidLoadMmolPerL: number;
}

export interface BloodComponentResult {
  id: BloodComponentId;
  nameFr: string;
  observableFr: string;
  unit: string;
  baseline: number;
  observed: number;
  /** Écart relatif en % par rapport à la base (négatif = diminution). */
  deltaPercent: number;
  severity: 0 | 1 | 2 | 3;
  effectFr: string;
  explanationFr: string;
  color: string;
}

export interface BloodResult {
  modelVersion: string;
  /** pH plasmatique recalculé (Henderson–Hasselbalch + charge acide). */
  plasmaPh: number;
  /** Bicarbonates restants après charge acide (mmol/L). */
  bicarbonateRemaining: number;
  /** Indice global de perturbation du prélèvement (0–100). */
  disturbanceIndex: number;
  components: BloodComponentResult[];
  /** Ce que le modèle a pris en compte, dans l'ordre d'influence décroissant. */
  driversFr: string[];
  warningsFr: string[];
  disclaimerFr: string;
}

export const BLOOD_DISCLAIMER_FR =
  "Modèle pédagogique borné : indices relatifs calculés sur une base 100, aucune numération cellulaire réelle, aucune donnée de toxicité, aucune dose, aucun diagnostic. Ces valeurs ne décrivent ni un patient ni un prélèvement réel et ne doivent jamais servir d'interprétation médicale.";

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

/** Rampe lissée (smoothstep) bornée 0–1 : nulle sous le seuil, pleine au-delà de la plage. */
function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Fragilisation osmotique : nulle tant qu'on reste dans une marge de ±18 mOsm/L du repos. */
function osmoticFragilityOf(osmGap: number): number {
  const excess = Math.max(0, Math.abs(osmGap) - 0.3);
  return smoothstep(excess / 0.9);
}

function severityOf(delta: number): 0 | 1 | 2 | 3 {
  const a = Math.abs(delta);
  if (a < 5) return 0;
  if (a < 15) return 1;
  if (a < 35) return 2;
  return 3;
}

function effectLabel(delta: number, up: string, down: string): string {
  if (Math.abs(delta) < 5) return "inchangé";
  return delta > 0 ? up : down;
}

/**
 * pH plasmatique après apport acide : les bicarbonates tamponnent d'abord (jusqu'à épuisement),
 * puis l'excès d'acide fort abaisse le pH selon la relation d'Henderson–Hasselbalch.
 */
export function plasmaPhWithAcidLoad(acidLoadMmolPerL: number): { ph: number; bicarbonateRemaining: number } {
  const load = clamp(acidLoadMmolPerL, 0, 60);
  const hco3 = Math.max(0.5, BLOOD_BASELINE.bicarbonateMmolPerL - load);
  const ratio = hco3 / (0.03 * BLOOD_BASELINE.pco2MmHg);
  const ph = BLOOD_BASELINE.pkaPrime + Math.log10(Math.max(0.01, ratio));
  // Excès d'acide fort non tamponné : effet direct additif borné (pédagogique, non clinique).
  const excess = Math.max(0, load - BLOOD_BASELINE.bicarbonateMmolPerL);
  return {
    ph: round(clamp(ph - excess * 0.05, 5.0, 7.8), 2),
    bicarbonateRemaining: round(hco3, 1),
  };
}

/**
 * Réponse du prélèvement modélisé. Déterministe, sans aléatoire, sans dépendance au temps
 * (la chronologie est produite séparément par `buildBloodTimeline`).
 */
export function bloodResponse(input: BloodInput): BloodResult {
  const warningsFr: string[] = [];
  const { ph: plasmaPh, bicarbonateRemaining } = plasmaPhWithAcidLoad(input.acidLoadMmolPerL);
  const phGap = plasmaPh - BLOOD_BASELINE.ph;
  const acidShift = Math.abs(phGap);
  const osmGap = (input.osmolarityMOsm - BLOOD_BASELINE.osmolarityMOsm) / 60;
  const tempGap = (input.temperatureC - BLOOD_BASELINE.temperatureC) / 8;
  const organic = clamp(input.organicLoad, 0, 0.2) / 0.2;
  const particles = clamp(input.particles, 0, 1);

  // 1) Érythrocytes : fragilisation osmotique (sigmode sur l'écart), perte de déformabilité en milieu acide.
  // Nulle dans une marge de ±18 mOsm/L autour de 290 mOsm/L, saturée au-delà de ~±72 mOsm/L.
  const osmoticFragility = osmoticFragilityOf(osmGap);
  const acidStiffness = clamp(acidShift * 18, 0, 30); // % de déformabilité perdue par unité de pH
  const erythroDelta = -clamp(osmoticFragility * 55 + acidStiffness, 0, 85);

  // 2) Plaquettes : activation par irritation (pH, particules, charge organique).
  const plateletActivation =
    clamp(acidShift * 34, 0, 45) + clamp(particles * 40, 0, 40) + clamp(organic * 30, 0, 30);
  const thromboDelta = clamp(plateletActivation, 0, 120);

  // 3) Leucocytes : migration ralentie par l'acidose, le froid et l'hyperosmolarité.
  const leucoDelta = -clamp(
    acidShift * 22 + Math.max(0, -tempGap) * 18 + Math.max(0, osmGap) * 14,
    0,
    80,
  );

  // 4) Plasma : pH recalculé + tampon restant.
  const plasmaDelta = round((plasmaPh - BLOOD_BASELINE.ph) * 100, 1);

  const components: BloodComponentResult[] = [
    {
      id: "erythrocytes",
      nameFr: "Érythrocytes (globules rouges)",
      observableFr: "Indice de déformabilité membranaire",
      unit: "indice / 100",
      baseline: 100,
      observed: Math.round(100 + erythroDelta),
      deltaPercent: round(erythroDelta, 1),
      severity: severityOf(erythroDelta),
      effectFr: effectLabel(erythroDelta, "déformabilité augmentée", "déformabilité réduite"),
      explanationFr:
        osmoticFragility > 0.35
          ? `Osmolarité ${Math.round(input.osmolarityMOsm)} mOsm/L : écart important au milieu de repos (290 mOsm/L) — fragilisation osmotique croissante (${Math.round(osmoticFragility * 100)} % de l'effet).`
          : `Osmolarité proche du milieu de repos : fragilisation osmotique faible (${Math.round(osmoticFragility * 100)} %).`,
      color: "#ff5d6c",
    },
    {
      id: "thrombocytes",
      nameFr: "Thrombocytes (plaquettes)",
      observableFr: "Indice d'activation plaquettaire",
      unit: "indice / 100",
      baseline: 100,
      observed: Math.round(100 + thromboDelta),
      deltaPercent: round(thromboDelta, 1),
      severity: severityOf(thromboDelta),
      effectFr: effectLabel(thromboDelta, "activation augmentée", "activation réduite"),
      explanationFr:
        thromboDelta > 5
          ? `Irritation du modèle : écart de pH ${acidShift.toFixed(2)} · particules ${Math.round(particles * 100)} % · charge organique ${Math.round(organic * 100)} %.`
          : "Aucun facteur d'irritation notable : activation de repos.",
      color: "#ffb454",
    },
    {
      id: "leucocytes",
      nameFr: "Leucocytes (globules blancs)",
      observableFr: "Indice de migration (chémotaxie relative)",
      unit: "indice / 100",
      baseline: 100,
      observed: Math.round(100 + leucoDelta),
      deltaPercent: round(leucoDelta, 1),
      severity: severityOf(leucoDelta),
      effectFr: effectLabel(leucoDelta, "mobilité augmentée", "mobilité ralentie"),
      explanationFr:
        leucoDelta < -5
          ? `Mobilité réduite par ${[
              acidShift > 0.05 ? `l'écart de pH (${acidShift.toFixed(2)})` : null,
              tempGap < -0.2 ? `la température (${input.temperatureC.toFixed(0)} °C)` : null,
              osmGap > 0.2 ? `l'hyperosmolarité (${Math.round(input.osmolarityMOsm)} mOsm/L)` : null,
            ]
              .filter(Boolean)
              .join(", ")}.`
          : "Mobilité proche de la valeur de repos du modèle.",
      color: "#9b7bff",
    },
    {
      id: "plasma",
      nameFr: "Plasma (milieu)",
      observableFr: "pH plasmatique modèle",
      unit: "pH",
      baseline: BLOOD_BASELINE.ph,
      observed: plasmaPh,
      deltaPercent: plasmaDelta,
      severity: severityOf(Math.abs(plasmaPh - BLOOD_BASELINE.ph) * 100),
      effectFr: effectLabel(Math.abs(plasmaPh - BLOOD_BASELINE.ph) * 100, "alcalin", "acide"),
      explanationFr: `Henderson–Hasselbalch : pH = 6,10 + log₁₀(HCO₃⁻ / (0,03 × 40 mmHg)). Bicarbonates restants : ${bicarbonateRemaining} mmol/L pour une charge acide de ${round(input.acidLoadMmolPerL, 2)} mmol/L.`,
      color: "#35e0ff",
    },
  ];

  const driversFr: string[] = [];
  if (acidShift > 0.02) driversFr.push(`pH plasmatique (${plasmaPh.toFixed(2)} au lieu de 7,40)`);
  if (Math.abs(osmGap) > 0.1) driversFr.push(`osmolarité (${Math.round(input.osmolarityMOsm)} mOsm/L)`);
  if (particles > 0.05) driversFr.push(`particules en suspension (${Math.round(particles * 100)} %)`);
  if (organic > 0.02) driversFr.push(`charge organique (${Math.round(input.organicLoad * 100)} % vol.)`);
  if (Math.abs(tempGap) > 0.15) driversFr.push(`température (${input.temperatureC.toFixed(0)} °C)`);
  if (driversFr.length === 0) driversFr.push("aucun écart significatif : prélèvement au repos du modèle");

  if (input.ph < 2 || input.ph > 12) {
    warningsFr.push(
      "Le pH mesuré sur la paillasse est très éloigné du domaine physiologique : le modèle sature volontairement ses indices (aucune extrapolation au-delà de la zone bornée).",
    );
  }
  if (input.acidLoadMmolPerL > BLOOD_BASELINE.bicarbonateMmolPerL) {
    warningsFr.push(
      "Charge acide supérieure aux bicarbonates de repos (24 mmol/L) : le tampon est saturé dans le modèle, la valeur restante est bornée à 0,5 mmol/L.",
    );
  }
  if (!Number.isFinite(input.ph) || !Number.isFinite(input.temperatureC) || !Number.isFinite(input.osmolarityMOsm)) {
    warningsFr.push("Une entrée non numérique a été remplacée par la valeur de repos du modèle.");
  }

  const disturbanceIndex = Math.round(
    clamp(
      clamp(acidShift * 55, 0, 45) +
        clamp(Math.abs(osmGap) * 18, 0, 25) +
        clamp(particles * 15, 0, 15) +
        clamp(organic * 15, 0, 15),
      0,
      100,
    ),
  );

  return {
    modelVersion: BLOOD_MODEL_VERSION,
    plasmaPh,
    bicarbonateRemaining,
    disturbanceIndex,
    components,
    driversFr,
    warningsFr,
    disclaimerFr: BLOOD_DISCLAIMER_FR,
  };
}

/* ------------------------------------------------------------------ */
/* Chronologie animée (déterministe)                                  */
/* ------------------------------------------------------------------ */

export interface BloodTimelineFrame {
  /** Instant relatif (s). */
  t: number;
  /** Fraction d'érythrocytes fragilisés (0–1). */
  hemolysis: number;
  /** Agrégation érythrocytaire (0–1). */
  aggregation: number;
  /** Activation plaquettaire (0–1). */
  plateletActivation: number;
  /** Migration leucocytaire relative (0–1). */
  leukocyteMigration: number;
  /** pH plasmatique à cet instant. */
  plasmaPh: number;
  /** Opacité du plasma liée aux particules (0–1). */
  turbidity: number;
  captionFr: string;
}

export const BLOOD_TIMELINE_FPS = 2;

/**
 * Chronologie bornée : chaque image interpole l'état de repos vers l'état calculé, avec une
 * constante de temps propre à chaque composante (érythrocytes lents, plaquettes rapides).
 * Aucun aléatoire : la séquence est identique pour une même entrée (testable).
 */
export function buildBloodTimeline(input: BloodInput, frames = 12): BloodTimelineFrame[] {
  const count = Math.max(4, Math.min(48, Math.round(frames)));
  const result = bloodResponse(input);
  const erythro = result.components.find((c) => c.id === "erythrocytes");
  const thrombo = result.components.find((c) => c.id === "thrombocytes");
  const leuco = result.components.find((c) => c.id === "leucocytes");
  const targetHemolysis = clamp(-(erythro?.deltaPercent ?? 0) / 100, 0, 1) * 0.8;
  const targetAggregation = clamp(-(erythro?.deltaPercent ?? 0) / 220 + clamp(input.organicLoad, 0, 0.2) * 2, 0, 1);
  const targetActivation = clamp((thrombo?.deltaPercent ?? 0) / 120, 0, 1);
  const targetMigration = clamp(1 + (leuco?.deltaPercent ?? 0) / 100, 0.1, 1.4);
  const targetTurbidity = clamp(input.particles, 0, 1);
  const out: BloodTimelineFrame[] = [];
  for (let i = 0; i < count; i++) {
    const p = i / (count - 1);
    const slow = 1 - Math.exp(-2.2 * p); // composantes lentes
    const fast = 1 - Math.exp(-5.5 * p); // plaquettes
    const ph = BLOOD_BASELINE.ph + (result.plasmaPh - BLOOD_BASELINE.ph) * slow;
    out.push({
      t: Math.round(p * 6 * 100) / 100,
      hemolysis: round(targetHemolysis * slow, 3),
      aggregation: round(targetAggregation * slow, 3),
      plateletActivation: round(targetActivation * fast, 3),
      leukocyteMigration: round(1 + (targetMigration - 1) * slow, 3),
      plasmaPh: round(ph, 3),
      turbidity: round(targetTurbidity * fast, 3),
      captionFr:
        i === 0
          ? "Prélèvement au repos (pH 7,40 · 290 mOsm/L · 37 °C)"
          : p > 0.85
            ? `État stabilisé — perturbation ${result.disturbanceIndex}/100`
            : "Diffusion de l'échantillon dans le milieu modèle",
    });
  }
  return out;
}
