/**
 * Registre des modules de l'application (cahier des charges §3.3 et §5).
 *
 * Chaque module déclare son statut, ses capacités, ses moteurs et prérequis de
 * plateforme, ses limites et sa route. Le statut EFFECTIF est calculé par
 * `resolveModuleStatus()` à partir du registre des moteurs et des capacités
 * détectées : un module ne peut jamais apparaître « disponible » si un moteur
 * requis n'est pas opérationnel ou si une capacité obligatoire manque.
 */
import type { ModuleManifest, ModuleStatus, PlatformRequirement } from "@nexus-lab/domain";
import type { EngineManifest } from "@nexus-lab/simulation-contracts";
import {
  ASSISTANT_ENGINE_ID,
  BIOLAB_ENGINE_ID,
  CRYSTAL_LATTICE_SOLVER_ID,
  EQUATION_BALANCER_ID,
  MASS_ENGINE_ID,
  MECHANICS_ENGINE_ID,
  STRUCTURE_ENGINE_ID,
  VIRTUAL_LAB_ENGINE_ID,
  WETLAB_ENGINE_ID,
} from "@/scientific/engines/registry";
import type { Capabilities } from "@/services/capabilities";

export const MODULES: readonly ModuleManifest[] = [
  {
    id: "periodic-table",
    labelKey: "elements",
    version: "1.1.0",
    status: "available",
    capabilities: ["element-sheets-118", "search", "filters", "compare", "electron-configuration", "sources-per-value"],
    requiresEngines: [],
    requiresPlatform: [],
    dependsOn: [],
    limits: [
      "Propriétés issues du tableau périodique PubChem (valeurs manquantes affichées « donnée indisponible »).",
      "Pas d'isotopes ni de données spectroscopiques dans cette version.",
    ],
    route: "/elements",
    phase: 1,
  },
  {
    id: "molecules",
    labelKey: "molecules",
    version: "2.0.0",
    status: "available",
    capabilities: [
      "library-30",
      "molecule-studio-editor",
      "rdkit-wasm-worker",
      "smiles-mol-import",
      "export-mol-svg-png",
      "pubchem-online-search",
      "formula-parsing",
      "molar-mass",
      "mass-composition",
      "exact-mass",
      "viewer-2d",
      "viewer-3d-optional",
      "sdf-structure-check",
    ],
    requiresEngines: [MASS_ENGINE_ID, STRUCTURE_ENGINE_ID],
    requiresPlatform: [],
    dependsOn: ["periodic-table"],
    limits: [
      "Bibliothèque embarquée de 30 composés ; recherche PubChem en ligne optionnelle avec cache local daté (hors ligne : cache uniquement).",
      "Chimio-informatique L2 via RDKit.js en Web Worker (SMILES, MOL V2000/V3000, coordonnées 2D, valence, stéréochimie CIP, masse exacte) ; entrée InChI non prise en charge.",
      "Vue 3D optionnelle (WebGL requis) ; repli 2D explicite et aucune génération locale de conformère 3D.",
    ],
    route: "/molecules",
    phase: 2,
  },
  {
    id: "library",
    labelKey: "library",
    version: "1.0.0",
    status: "available",
    capabilities: ["sources", "model-versions", "history"],
    requiresEngines: [],
    requiresPlatform: [],
    dependsOn: ["periodic-table", "molecules"],
    limits: ["Contenu limité aux sources et modèles réellement utilisés par l'application."],
    route: "/bibliotheque",
    phase: 1,
  },
  {
    id: "projects",
    labelKey: "projects",
    version: "1.0.0",
    status: "available",
    capabilities: ["local-projects", "notes", "export-json", "import-json", "backup-bundle"],
    requiresEngines: [],
    requiresPlatform: ["indexedDb"],
    dependsOn: [],
    limits: ["Stockage local uniquement (IndexedDB) ; aucune synchronisation ni compte dans cette version.", "Export JSON limité à 2 Mio par fichier."],
    route: "/projets",
    phase: 1,
  },
  {
    id: "settings",
    labelKey: "settings",
    version: "1.1.0",
    status: "available",
    capabilities: ["accessibility", "performance-profile", "capabilities-report"],
    requiresEngines: [],
    requiresPlatform: [],
    dependsOn: [],
    limits: [],
    route: "/parametres",
    phase: 1,
  },
  {
    id: "simulations",
    labelKey: "simulations",
    version: "1.0.0",
    status: "available",
    capabilities: [
      "equation-balancer-bigint",
      "element-charge-conservation",
      "curated-reactions-catalog",
      "virtual-lab-5-experiments",
      "csv-json-export",
    ],
    requiresEngines: [EQUATION_BALANCER_ID, VIRTUAL_LAB_ENGINE_ID],
    requiresPlatform: [],
    dependsOn: ["molecules"],
    limits: [
      "L'équilibrage vérifie uniquement la conservation des atomes et des charges (aucune évaluation thermodynamique/cinétique).",
      "Les 5 expériences virtuelles sont des modèles idéalisés et prédéfinis à visée pédagogique ; aucune consigne opératoire.",
    ],
    route: "/simulations",
    phase: 3,
  },
  {
    id: "lab",
    labelKey: "lab",
    version: "1.0.0",
    status: "available",
    capabilities: [
      "wetlab-vessels-and-tools",
      "wetlab-acid-base-equilibrium",
      "wetlab-indicators-and-titration",
      "wetlab-precipitation-and-redox",
      "wetlab-molecule-builder",
      "wetlab-model-organisms",
      "wetlab-animations-and-schematics",
      "csv-json-report",
    ],
    requiresEngines: [WETLAB_ENGINE_ID],
    requiresPlatform: [],
    dependsOn: ["periodic-table", "molecules"],
    limits: [
      "Modèle L1 à l'équilibre : volumes additifs, activité = concentration, aucune cinétique temporelle réelle.",
      "L'effet sur organisme modèle est une fonction mathématique bornée ; aucune donnée de toxicité, aucune dose létale.",
      "Aucun protocole opératoire et aucune substance dangereuse : le laboratoire reste strictement virtuel.",
    ],
    route: "/labo",
    phase: 6,
  },
  {
    id: "materials",
    labelKey: "materials",
    version: "1.0.0",
    status: "available",
    capabilities: [
      "curated-materials-12",
      "properties-with-conditions-and-sources",
      "side-by-side-comparator",
      "crystal-lattice-3d-viewer",
      "sdf-v2000-unit-cell-export",
    ],
    requiresEngines: [CRYSTAL_LATTICE_SOLVER_ID],
    requiresPlatform: [],
    dependsOn: ["periodic-table"],
    limits: [
      "Fiches limitées à 12 matériaux de référence sourcés ; toute propriété non sourcée ou sans objet reste explicitement indisponible.",
      "Aucune extrapolation de propriété macroscopique (module d'Young, résistance, conductivité) à partir de la seule maille cristalline.",
    ],
    route: "/materiaux",
    phase: 4,
  },
  {
    id: "biolab",
    labelKey: "biolab",
    version: "1.0.0",
    status: "available",
    capabilities: [
      "cell-atlas-3-models-v2",
      "canonical-bdna-3d-pdb",
      "reference-biomolecules-links",
      "educational-simulations-8",
      "computed-scene-diagrams",
      "csv-export-and-safety-guard",
    ],
    requiresEngines: [BIOLAB_ENGINE_ID],
    requiresPlatform: [],
    dependsOn: [],
    limits: [
      "Modèles purement pédagogiques et abstraits : cinétique de Michaelis-Menten, osmose idéale, dogme central, respiration cellulaire, photosynthèse, mitose, dialyse et potentiel d'action.",
      "Aucune posologie, aucun diagnostic clinique et aucun protocole de culture ou de modification génétique.",
      "Les effets d'un échantillon sur organismes modèles sont traités dans le module Labo de chimie (fonction mathématique bornée, sans donnée de toxicité).",
    ],
    route: "/biolab",
    phase: 4,
  },
  {
    id: "assistant",
    labelKey: "assistant",
    version: "1.0.0",
    status: "available",
    capabilities: [
      "pedagogical-qa-3-levels",
      "deterministic-engine-delegation",
      "offline-glossary-and-quiz",
      "structured-report-builder",
      "optional-remote-connector",
    ],
    requiresEngines: [ASSISTANT_ENGINE_ID],
    requiresPlatform: [],
    dependsOn: ["library"],
    limits: [
      "Fonctionne 100 % hors ligne sur les données embarquées et les moteurs déterministes locaux (aucun service payant obligatoire).",
      "Ne remplace ni RDKit L2, ni Virtual Lab L3, ni BioLab L3, et exclut tout protocole opératoire ou diagnostic médical.",
      "Le connecteur rédactionnel distant est désactivé par défaut et indisponible hors ligne.",
    ],
    route: "/assistant",
    phase: 5,
  },
  {
    id: "physics",
    labelKey: "physics",
    version: "1.0.0",
    status: "available",
    capabilities: [
      "free-fall",
      "projectile-motion",
      "simple-pendulum",
      "uncertainty-propagation-gum",
      "unit-conversion-si",
      "trajectory-sampling",
      "csv-json-export",
    ],
    requiresEngines: [MECHANICS_ENGINE_ID],
    requiresPlatform: [],
    dependsOn: [],
    limits: [
      "Mécanique classique idéalisée uniquement : ni frottement de l'air, ni poussée d'Archimède, ni rotation du corps, aucune correction relativiste.",
      "Les solutions sont analytiques et exactes dans le modèle choisi (aucune intégration à pas de temps) ; la gravité est un paramètre d'entrée propagé, jamais une constante cachée.",
      "Le pendule est linéarisé (sin θ ≈ θ) : la période affichée sous-estime la période réelle d'environ θ₀²/16 (≈ 0,16 % à 10°, avertissement au-delà de 15°).",
      "Le convertisseur d'unités couvre les grandeurs SI du programme (longueur, masse, temps, vitesse, accélération, force, énergie, puissance, pression, quantité de matière, température, angle) et rien de plus.",
    ],
    route: "/physique",
    phase: 4,
  },
  {
    id: "study",
    labelKey: "study",
    version: "1.0.0",
    // Remis en pause le 2026-11-25, sur décision du commanditaire, pour une raison éditoriale et non
    // technique : une seule leçon rédigée (≈ 3 800 caractères, 6 exercices) ne fait pas un manuel. Le
    // socle est solide et payé — contenu séparé, exercices recalculés par les moteurs, progression
    // locale — mais il n'y a pas encore de cours à mettre dedans. On rouvrira quand il y aura de quoi
    // écrire, pas avant : un module presque vide dessert le produit plus qu'il ne l'enrichit.
    // Réactivation = repasser ce statut à "available" (voir ADR 0024).
    status: "paused",
    capabilities: [
      "chemistry-curriculum-3-years",
      "three-reading-levels",
      "engine-checked-exercises",
      "tool-prefill-links",
      "local-progress",
      "no-tracking",
    ],
    requiresEngines: [],
    requiresPlatform: [],
    dependsOn: ["periodic-table", "molecules", "simulations", "physics"],
    limits: [
      "Module en pause : l'accès est retiré du menu et de l'accueil. Le contenu et le code restent dans l'application, intacts et testés ; seules les adresses directes affichent un écran d'explication.",
      "Contenu réellement disponible à la pause : une leçon de Seconde (la mole) et six exercices. C'est trop peu pour tenir la promesse d'un programme : la pause est éditoriale, pas technique.",
      "Les exercices sont vérifiés par calcul déterministe local, à partir des moteurs scientifiques existants ; aucune réponse n'est écrite en dur dans le contenu.",
      "La progression (leçons ouvertes, exercices réussis, tentatives) est stockée uniquement sur l'appareil. Aucun score, aucun classement, aucune transmission. Les données déjà enregistrées ne sont pas effacées par la pause.",
      "Le mode Étude simplifie les blocs techniques mais n'adapte pas encore tous les textes de l'application : certaines pages restent écrites pour un public initié.",
    ],
    route: "/etude",
    phase: 4,
  },
];



export interface ResolvedModule {
  manifest: ModuleManifest;
  /** Statut effectif après vérification des moteurs et des capacités. */
  status: ModuleStatus;
  /** Moteurs requis mais indisponibles à l'exécution. */
  missingEngines: string[];
  /** Capacités de plateforme requises mais absentes. */
  missingPlatform: PlatformRequirement[];
}

function hasCapability(c: Capabilities, req: PlatformRequirement): boolean {
  switch (req) {
    case "webgl":
      return c.webgl;
    case "wasm":
      return c.wasm;
    case "indexedDb":
      return c.indexedDb;
    case "serviceWorker":
      return c.serviceWorker;
    case "online":
      return typeof navigator === "undefined" ? false : navigator.onLine;
  }
}

/**
 * Dégrade le statut déclaré en fonction de l'état réel :
 * - `planned` / `disabled` / `paused` : inchangé (ce sont des états voulus, pas des constats) ;
 * - moteur requis indisponible → `disabled` (jamais « disponible ») ;
 * - capacité de plateforme manquante → `disabled`.
 */
export function resolveModuleStatus(manifest: ModuleManifest, engines: EngineManifest[], caps: Capabilities): ResolvedModule {
  const missingEngines = manifest.requiresEngines.filter((id) => !engines.some((e) => e.id === id && e.available));
  const missingPlatform = manifest.requiresPlatform.filter((p) => !hasCapability(caps, p));
  let status = manifest.status;
  if (status === "available" || status === "experimental") {
    if (missingEngines.length > 0 || missingPlatform.length > 0) status = "disabled";
  }
  return { manifest, status, missingEngines, missingPlatform };
}

export function resolveModules(engines: EngineManifest[], caps: Capabilities): ResolvedModule[] {
  return MODULES.map((m) => resolveModuleStatus(m, engines, caps));
}

export function moduleById(id: string): ModuleManifest | null {
  return MODULES.find((m) => m.id === id) ?? null;
}
