/**
 * @nexus-lab/domain — types du domaine scientifique, indépendants de l'interface.
 * Toute valeur affichée porte un statut de provenance explicite.
 * Aucune dépendance d'exécution : ce paquet ne contient que des types et
 * deux constructeurs de `Result`.
 */

export type PropertyStatus = "measured" | "database" | "computed" | "illustrative" | "unknown";

export interface ScientificSource {
  id: string;
  provider: string;
  recordId?: string;
  title?: string;
  url?: string;
  apiUrl?: string;
  documentationUrl?: string;
  retrievedAt: string;
  publishedAt?: string;
  license?: string;
  notes?: string;
  /** Transformations appliquées par NEXUS LAB entre la source et le fichier embarqué (cahier des charges §9.4). */
  transformations?: string[];
  /** Statut de vérification du jeu : `unverified`, `automated` (tests automatisés) ou `reviewed` (relecture humaine). */
  verification?: VerificationStatus;
}

export type VerificationStatus = "unverified" | "automated" | "reviewed";

export interface ScientificProperty {
  key: string;
  label: string;
  value: number | string | null;
  unit?: string;
  status: PropertyStatus;
  method?: string;
  conditions?: Record<string, string | number>;
  uncertainty?: string;
  sourceIds: string[];
  note?: string;
}

export type ElementBlock = "s" | "p" | "d" | "f";

export interface ChemicalElement {
  atomicNumber: number;
  symbol: string;
  name: string;
  nameFr: string;
  atomicWeight: number | null;
  atomicWeightRaw: string | null;
  group: number | null;
  period: number;
  block: ElementBlock;
  category: string | null;
  electronConfiguration: string | null;
  electronConfigurationPredicted: boolean;
  electronegativity: number | null;
  atomicRadius_pm: number | null;
  ionizationEnergy_eV: number | null;
  electronAffinity_eV: number | null;
  oxidationStates: string | null;
  standardState: string | null;
  meltingPoint_K: number | null;
  boilingPoint_K: number | null;
  density_g_cm3: number | null;
  yearDiscovered: string | null;
  cpkHexColor: string | null;
}

export interface ElementDataset {
  schemaVersion: number;
  datasetId: string;
  retrievedAt: string;
  source: ScientificSource;
  units: Record<string, string>;
  elements: ChemicalElement[];
}

export interface MoleculeSummary {
  id: string;
  cid: number;
  nameFr: string;
  title: string | null;
  iupacName: string | null;
  formula: string | null;
  molecularWeight: number | null;
  category: string;
  has2d: boolean;
  has3d: boolean;
  /** Origine de la structure 3D (absent = conformère PubChem lorsque `has3d` est vrai). */
  sdf3dOrigin?: Structure3dOrigin;
  inchikey: string | null;
}

/**
 * Origine d'une structure 3D embarquée :
 * - `pubchem-conformer` : conformère théorique calculé par PubChem (statut « computed ») ;
 * - `nexus-diatomic-from-measured-re` : molécule diatomique construite par NEXUS LAB à partir
 *   de la distance internucléaire d'équilibre expérimentale (re) publiée par le NIST ;
 * - `nexus-unit-cell-from-measured-lattice` : maille conventionnelle d'un cristal ionique construite
 *   par NEXUS LAB à partir d'un paramètre de maille mesuré (diffraction) publié dans la COD.
 * Dans les deux derniers cas, les coordonnées sont « calculées » (géométrie idéale) à partir
 * d'une grandeur « mesurée » : les deux statuts sont affichés.
 */
export type Structure3dOrigin = "pubchem-conformer" | "nexus-diatomic-from-measured-re" | "nexus-unit-cell-from-measured-lattice";

/** Information géométrique expérimentale attachée à une fiche (optionnelle, sourcée). */
export interface MoleculeGeometryInfo {
  kind: "diatomic" | "crystal-unit-cell";
  status: PropertyStatus;
  /** Identifiant de la source dans `provenance[]`. */
  sourceId: string;
  /** Diatomiques : distance internucléaire d'équilibre re (Å) et état électronique. */
  internuclearDistance_A?: number;
  electronicState?: string;
  /** Cristaux : paramètre de maille a (Å), distance premier voisin (Å), groupe d'espace, conditions. */
  latticeParameter_A?: number;
  nearestNeighbourDistance_A?: number;
  spaceGroup?: string;
  temperature_K?: number;
  /** Rayons ioniques (Å) utilisés pour la représentation « espace rempli » d'un cristal ionique. */
  ionicRadii_A?: Record<string, number>;
  note?: string;
}

export interface MoleculeRecord {
  schemaVersion: number;
  id: string;
  cid: number;
  nameFr: string;
  title: string | null;
  iupacName: string | null;
  category: string;
  formula: string | null;
  molecularWeight: number | null;
  exactMass: number | null;
  monoisotopicMass: number | null;
  smiles: string | null;
  connectivitySmiles: string | null;
  inchi: string | null;
  inchikey: string | null;
  charge: number | null;
  xlogp: number | null;
  tpsa: number | null;
  hBondDonorCount: number | null;
  hBondAcceptorCount: number | null;
  rotatableBondCount: number | null;
  heavyAtomCount: number | null;
  structures: {
    sdf2d: string | null;
    sdf3d: string | null;
    /** Absent sur les fiches antérieures au schéma 2 : vaut alors `pubchem-conformer` si `sdf3d` est présent. */
    sdf3dOrigin?: Structure3dOrigin;
  };
  /** Géométrie expérimentale de référence (diatomiques, cristaux) ; absente si non documentée. */
  geometry?: MoleculeGeometryInfo;
  provenance: ScientificSource[];
}

export interface MoleculeIndex {
  schemaVersion: number;
  datasetId: string;
  generatedAt: string;
  source: Omit<ScientificSource, "id" | "retrievedAt">;
  count: number;
  molecules: MoleculeSummary[];
}

/** Résultat explicite : jamais d'estimation silencieuse. */
export type Result<T, E = string> =
  | { ok: true; value: T }
  | { ok: false; error: E; unsupported?: boolean };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const fail = <E>(error: E, unsupported = false): Result<never, E> => ({
  ok: false,
  error,
  unsupported,
});

/* ---------------- Manifestes de modules (cahier des charges §3.3) ---------------- */

/**
 * - `available` : opérationnel et vérifié à l'exécution ;
 * - `experimental` : opérationnel mais présenté comme tel ;
 * - `planned` : pas encore construit ;
 * - `disabled` : présent mais indisponible sur cet appareil (moteur ou capacité manquante) ;
 * - `paused` : **volontairement mis en pause par décision produit**. Le code existe et fonctionne,
 *   mais l'accès est retiré et la route affiche une explication. Distinct de `disabled`, qui est un
 *   constat technique : ici, rien ne manque, c'est un choix. Réactiver = repasser en `available`.
 */
export type ModuleStatus = "available" | "experimental" | "planned" | "disabled" | "paused";

export type PlatformRequirement = "webgl" | "wasm" | "indexedDb" | "serviceWorker" | "online";

export interface ModuleManifest {
  /** Identifiant stable (kebab-case), utilisé par la navigation et les tests. */
  id: string;
  /** Clé de libellé i18n (nom et description sont traduits côté interface). */
  labelKey: string;
  version: string;
  /** Statut déclaré ; le statut effectif peut être dégradé si un moteur requis est indisponible. */
  status: ModuleStatus;
  capabilities: string[];
  /** Moteurs scientifiques requis (identifiants du registre des moteurs). */
  requiresEngines: string[];
  /** Capacités de plateforme requises pour l'ensemble du module (pas pour une sous-fonction). */
  requiresPlatform: PlatformRequirement[];
  /** Modules dont celui-ci dépend. */
  dependsOn: string[];
  /** Limites connues, en français, affichées dans l'interface. */
  limits: string[];
  /** Route principale dans l'application. */
  route: string;
  /** Phase de la feuille de route où le module devient (ou est devenu) disponible. */
  phase: number;
}
