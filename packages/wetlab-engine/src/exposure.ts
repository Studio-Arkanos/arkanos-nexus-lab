/**
 * Exposition modèle d'un **composé assemblé** (atome par atome, liaison par liaison).
 *
 * Rôle : traduire une identité chimique publique — formule brute, masse molaire, groupes
 * fonctionnels détectés par connectivité, charge apportée au milieu — en quelques descripteurs
 * bornés que les modèles `organism-response` et `blood-response` savent consommer.
 *
 * Positionnement de sécurité (repris mot pour mot dans l'interface) :
 * - aucune donnée de toxicité, aucune dose létale, aucun DL50, aucune pharmacocinétique ;
 * - aucune indication thérapeutique, aucune posologie : le composé n'est qu'une **identité
 *   chimique** mise en relation avec des compartiments modèles ;
 * - tous les descripteurs sont des fonctions mathématiques bornées, déterministes, sans aléatoire,
 *   et ne doivent jamais être extrapolés à un organisme réel.
 */
import type { ModelOrganismId } from "./types";
import { findOrganism } from "./organism";
import type { OrganismInput } from "./organism";
import type { BloodInput } from "./blood";

export const EXPOSURE_MODEL_VERSION = "compound-exposure-v1";

export const EXPOSURE_DISCLAIMER_FR =
  "Modèle pédagogique d'exposition : le composé est décrit uniquement par sa formule, sa masse molaire et ses groupes fonctionnels. Aucune donnée de toxicité, aucune dose, aucune indication thérapeutique, aucun effet pharmacologique n'est calculé ni affiché.";

/** pKa pédagogique des acides faibles carboxyliques (acide acétique ≈ 4,76). */
const ACID_PKA = 4.76;

/** Charge maximale simulée d'un échantillon dans le milieu modèle (mg/L). */
export const EXPOSURE_MAX_LOAD_MG_PER_L = 500;

/** Descripteurs lisibles : chacun est borné et accompagné de sa justification. */
export interface ExposureDescriptor {
  id: "polarite" | "squelette-carbone" | "acidite" | "particules" | "aromaticite";
  labelFr: string;
  value: number;
  /** 0–100 pour la polarité, nombre brut sinon. */
  displayFr: string;
  explanationFr: string;
}

export interface CompoundExposureInput {
  /** Composition atomique du graphe (symbole → nombre d'atomes), hydrogènes inclus. */
  composition: Record<string, number>;
  molarMassGPerMol?: number | null;
  /** Groupes fonctionnels détectés par connectivité (`carboxyle`, `alcool`, `amine`, `cetone`…). */
  functionalGroupIds?: readonly string[];
  /** Nombre de cycles aromatiques détectés. */
  aromaticRings?: number;
  /** Charge apportée au milieu modèle (mg/L), 0–500. */
  loadMgPerL?: number;
  /** pH du milieu modèle. */
  mediumPh?: number;
  /** Température du milieu modèle (°C). */
  mediumTemperatureC?: number;
}

export interface CompoundExposure {
  modelVersion: string;
  formulaFr: string | null;
  molarMassGPerMol: number | null;
  /** Concentration massique retenue (mg/L), bornée. */
  loadMgPerL: number;
  /** Concentration molaire correspondante (mmol/L). */
  concentrationMmolPerL: number;
  descriptors: ExposureDescriptor[];
  /** Indice de polarité 0–100 (hétéroatomes / atomes lourds). */
  polarityIndex: number;
  /** Charge organique équivalente pour les modèles (0–1), proxy de l'éthanol du modèle sanguin. */
  organicLoad: number;
  /** Charge acide équivalente (mmol/L) estimée à partir des groupes acides et du pH du milieu. */
  acidLoadMmolPerL: number;
  /** Particules dissociées estimées par molécule (van 't Hoff simplifié). */
  particlesPerMolecule: number;
  warningsFr: string[];
  disclaimerFr: string;
}

const ACID_GROUPS = new Set(["carboxyle", "sulfonique", "phenol"]);
const BASIC_GROUPS = new Set(["amine"]);
const CHARGED_GROUPS = new Set(["carboxyle", "sulfonique", "amine", "halogenure"]);

/** Formule brute de Hill à partir d'une composition (les erreurs d'ordre sont évitées). */
function hillFormula(composition: Record<string, number>): string {
  const entries = Object.entries(composition).filter(([, n]) => n > 0);
  if (entries.length === 0) return "";
  const hasCarbon = entries.some(([s]) => s === "C");
  const order = (symbol: string) => {
    if (!hasCarbon) return [0, symbol] as const;
    if (symbol === "C") return [-2, symbol] as const;
    if (symbol === "H") return [-1, symbol] as const;
    return [1, symbol] as const;
  };
  return entries
    .sort((a, b) => {
      const oa = order(a[0]);
      const ob = order(b[0]);
      return oa[0] !== ob[0] ? oa[0] - ob[0] : oa[1].localeCompare(ob[1]);
    })
    .map(([symbol, n]) => (n === 1 ? symbol : `${symbol}${n}`))
    .join("");
}

const HETERO = new Set(["N", "O", "S", "P", "F", "Cl", "Br", "I", "B", "Si", "Se"]);

/**
 * Construit l'exposition modèle. Fonction pure : même entrée → même sortie, aucune horloge,
 * aucun aléatoire, aucune lecture réseau.
 */
export function compoundExposure(input: CompoundExposureInput): CompoundExposure {
  const composition = Object.fromEntries(
    Object.entries(input.composition).filter(([, n]) => Number.isFinite(n) && n > 0),
  );
  const heavy = Object.entries(composition).reduce((sum, [s, n]) => (s === "H" ? sum : sum + n), 0);
  const hydrogens = composition["H"] ?? 0;
  const hetero = Object.entries(composition).reduce((sum, [s, n]) => (HETERO.has(s) ? sum + n : sum), 0);
  const carbons = composition["C"] ?? 0;

  const formulaFr = hillFormula(composition) || null;
  const molarMass = typeof input.molarMassGPerMol === "number" && input.molarMassGPerMol > 0 ? input.molarMassGPerMol : null;

  const loadMgPerL = Math.max(0, Math.min(EXPOSURE_MAX_LOAD_MG_PER_L, Number.isFinite(input.loadMgPerL) ? (input.loadMgPerL as number) : 0));
  const concentrationMmolPerL =
    molarMass === null || loadMgPerL === 0 ? 0 : round((loadMgPerL / molarMass) * 1, 3);

  const groups = input.functionalGroupIds ?? [];
  const acidGroups = groups.filter((g) => ACID_GROUPS.has(g)).length;
  const baseGroups = groups.filter((g) => BASIC_GROUPS.has(g)).length;
  const chargedGroups = groups.filter((g) => CHARGED_GROUPS.has(g)).length;
  const mediumPh = clamp(Number.isFinite(input.mediumPh) ? (input.mediumPh as number) : 7.4, 0, 14);

  const polarityIndex = heavy === 0 ? 0 : Math.round((100 * hetero) / heavy);
  // Fraction ionisée simplifiée (Henderson–Hasselbalch, pKa pédagogique de 4,8 pour un acide faible) :
  // pH < pKa → forme protonée majoritaire, pH > pKa → forme ionisée majoritaire.
  const ionizedFraction = acidGroups > 0 ? 1 / (1 + 10 ** (ACID_PKA - mediumPh)) : 0;
  const organicLoad = clamp((carbons / (carbons + 6)) * (1 - polarityIndex / 220), 0, 1);
  const acidLoadMmolPerL = round(concentrationMmolPerL * (acidGroups * ionizedFraction + baseGroups * 0.35), 3);
  const particlesPerMolecule = 1 + chargedGroups;

  const descriptors: ExposureDescriptor[] = [
    {
      id: "polarite",
      labelFr: "Indice de polarité",
      value: polarityIndex,
      displayFr: `${polarityIndex} / 100`,
      explanationFr:
        hetero === 0
          ? "Aucun hétéroatome : le squelette est purement carboné, donc très peu polaire dans ce modèle."
          : `${hetero} hétéroatome(s) pour ${heavy} atome(s) lourd(s) : plus l'indice est élevé, plus le composé est décrit comme polaire.`,
    },
    {
      id: "squelette-carbone",
      labelFr: "Squelette carboné",
      value: carbons,
      displayFr: `${carbons} C · ${hydrogens} H`,
      explanationFr: "Comptage direct de la composition : il décrit l'ampleur du squelette, pas une propriété biologique.",
    },
    {
      id: "acidite",
      labelFr: "Groupes acides / basiques",
      value: acidGroups + baseGroups,
      displayFr: `${acidGroups} acide(s) · ${baseGroups} basique(s)`,
      explanationFr:
        acidGroups + baseGroups === 0
          ? "Aucun groupe acide ou basique détecté par connectivité : la charge du milieu n'est pas modifiée par ce composé dans le modèle."
          : `Au pH ${mediumPh.toFixed(2)}, la fraction ionisée estimée des acides faibles vaut ${(ionizedFraction * 100).toFixed(0)} % (pKa pédagogique 4,8).`,
    },
    {
      id: "particules",
      labelFr: "Particules par molécule",
      value: particlesPerMolecule,
      displayFr: `${particlesPerMolecule}`,
      explanationFr: "Facteur de van 't Hoff simplifié utilisé pour l'osmolarité du milieu (1 + groupes ionisables).",
    },
    {
      id: "aromaticite",
      labelFr: "Cycles aromatiques",
      value: input.aromaticRings ?? 0,
      displayFr: `${input.aromaticRings ?? 0}`,
      explanationFr: "Détectés par la théorie des cycles du graphe (règle de Hückel simplifiée sur les cycles pairs).",
    },
  ];

  const warningsFr: string[] = [];
  if (formulaFr === null) warningsFr.push("Composition vide : aucun descripteur ne peut être calculé.");
  if (molarMass === null && formulaFr !== null) {
    warningsFr.push("Masse molaire indisponible : la concentration molaire n'est pas calculée (statut « non disponible »).");
  }
  if (loadMgPerL >= EXPOSURE_MAX_LOAD_MG_PER_L) {
    warningsFr.push(`Charge d'échantillon bornée à ${EXPOSURE_MAX_LOAD_MG_PER_L} mg/L : le modèle ne va pas au-delà.`);
  }

  return {
    modelVersion: EXPOSURE_MODEL_VERSION,
    formulaFr,
    molarMassGPerMol: molarMass,
    loadMgPerL,
    concentrationMmolPerL,
    descriptors,
    polarityIndex,
    organicLoad,
    acidLoadMmolPerL,
    particlesPerMolecule,
    warningsFr,
    disclaimerFr: EXPOSURE_DISCLAIMER_FR,
  };
}

/** Milieu modèle fourni par la paillasse (pH, température, osmolarité de base). */
export interface ExposureMedium {
  ph: number;
  temperatureC: number;
  osmolarityMOsm: number;
}

/** Traduit une exposition en entrée du modèle « organisme ». */
export function toOrganismInput(
  exposure: CompoundExposure,
  organismId: ModelOrganismId,
  medium: ExposureMedium,
): OrganismInput {
  const org = findOrganism(organismId);
  const osmolarity = medium.osmolarityMOsm + exposure.concentrationMmolPerL * exposure.particlesPerMolecule;
  // Le modèle organisme ne connaît qu'une « charge organique » ; on l'alimente avec le proxy du composé.
  return {
    organismId: org.id,
    ph: clamp(medium.ph - exposure.acidLoadMmolPerL / 40, 0, 14),
    temperatureC: medium.temperatureC,
    osmolarityMOsm: Math.max(0, osmolarity),
    ethanolFraction: clamp(exposure.organicLoad * (exposure.loadMgPerL / EXPOSURE_MAX_LOAD_MG_PER_L), 0, 0.2),
  };
}

/** Traduit une exposition en entrée du modèle « sang & composantes ». */
export function toBloodInput(exposure: CompoundExposure, medium: ExposureMedium): BloodInput {
  return {
    ph: clamp(medium.ph - exposure.acidLoadMmolPerL / 40, 0, 14),
    temperatureC: medium.temperatureC,
    osmolarityMOsm: Math.max(1, medium.osmolarityMOsm + exposure.concentrationMmolPerL * exposure.particlesPerMolecule),
    organicLoad: clamp(exposure.organicLoad * (exposure.loadMgPerL / EXPOSURE_MAX_LOAD_MG_PER_L), 0, 0.2),
    particles: clamp(exposure.concentrationMmolPerL / 50, 0, 1),
    acidLoadMmolPerL: exposure.acidLoadMmolPerL,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function round(v: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}
