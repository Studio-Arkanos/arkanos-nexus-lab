import type { PropertyStatus, ScientificSource } from "@nexus-lab/domain";

export type MaterialCategory = "metal" | "semiconductor" | "ceramic" | "polymer" | "composite";

export type CrystalSystemKey = "sc" | "bcc" | "fcc" | "diamond" | "hcp" | "rocksalt";

export type StructureKind = "crystalline" | "semi-crystalline" | "amorphous" | "anisotropic-composite";

export interface SourcedValue<T> {
  value: T | null;
  unit?: string;
  status: PropertyStatus;
  conditions?: string;
  note?: string;
  sourceId?: string;
}

export interface CrystalSpeciesSpec {
  symbol: string;
  /** Nombre d'atomes ou d'unités formulaires dans la maille conventionnelle. */
  countPerConventionalCell: number;
  /** Masse molaire conventionnelle (g/mol). */
  molarMass_g_mol: number;
  /** Rayon ionique ou métallique de référence (Å), facultatif pour l'affichage espace rempli. */
  displayRadius_A?: number;
}

export interface CrystalLatticeSpec {
  system: CrystalSystemKey;
  systemLabel: string;
  spaceGroup: string;
  /** Paramètre de maille a (Å), issu d'une mesure publiée. */
  a_A: number;
  /** Paramètre c (Å) pour le système hexagonal compact (`hcp`). */
  c_A?: number;
  species: CrystalSpeciesSpec[];
  conditions: string;
  sourceId: string;
  note?: string;
}

export interface MaterialRecord {
  id: string;
  nameFr: string;
  nameEn: string;
  formulaDisplay: string;
  category: MaterialCategory;
  structureKind: StructureKind;
  crystalLattice: CrystalLatticeSpec | null;
  crystalDescription: string;
  summary: string;
  properties: {
    density_g_cm3: SourcedValue<number>;
    meltingOrTransition_K: SourcedValue<number> & { transitionLabel: "Fusion" | "Transition vitreuse (Tg)" | "Décomposition" };
    youngsModulus_GPa: SourcedValue<number>;
    thermalConductivity_W_mK: SourcedValue<number>;
    electricalResistivity_Ohm_m: SourcedValue<number>;
    hardness: SourcedValue<string>;
  };
  pedagogicalNotes: string[];
  safetyAndLimits: string[];
  sources: ScientificSource[];
}

export interface CrystalLatticeInput {
  system: CrystalSystemKey;
  /** Paramètre de maille a en Å (> 0,5 et ≤ 30). */
  a_A: number;
  /** Paramètre c en Å pour `hcp` (facultatif : défaut idéal c/a = sqrt(8/3) signalé comme hypothèse). */
  c_A?: number;
  /** Symbole principal (ex. Cu, Fe, Si, Na). */
  primarySymbol: string;
  /** Second symbole pour `rocksalt` (ex. Cl). */
  secondarySymbol?: string;
  /** Masse molaire de la maille formulaire (g/mol) — calculée depuis le jeu d'éléments ou fournie. */
  molarMassPrimary_g_mol: number;
  molarMassSecondary_g_mol?: number;
  /** Rayons fixes optionnels (Å) pour le rendu espace rempli. */
  ionicRadii_A?: Record<string, number>;
  /** Identifiant de source ou label de jeu d'essai. */
  sourceLabel?: string;
}

export interface LatticeAtomProjection {
  index: number;
  symbol: string;
  x: number;
  y: number;
  z: number;
}

export interface CrystalLatticeResult {
  system: CrystalSystemKey;
  systemLabel: string;
  spaceGroup: string;
  a_A: number;
  c_A: number;
  /** Volume de la maille conventionnelle (Å³). */
  cellVolume_A3: number;
  /** Volume de la maille conventionnelle (cm³). */
  cellVolume_cm3: number;
  /** Nombre d'atomes ou de paires formulaires Z dans la maille conventionnelle. */
  formulaUnitsZ: number;
  /** Multiplicité atomique totale dans la maille conventionnelle. */
  atomsPerCell: number;
  /** Coordinence théorique du réseau idéal. */
  coordinationNumber: number;
  /** Distance plus proche voisin idéale (Å). */
  nearestNeighbor_A: number;
  /** Rayon atomique sphère dure idéal (Å). */
  hardSphereRadius_A: number;
  /** Facteur de compacité atomique idéal (sphères dures sans défaut). */
  atomicPackingFactor: number;
  /** Masse volumique cristallographique théorique (g/cm³). */
  theoreticalDensity_g_cm3: number;
  /** Masse molaire retenue par unité formulaire (g/mol). */
  formulaMolarMass_g_mol: number;
  /** Structure SDF V2000 3D générée pour la visualisation (avec maillage d'arêtes/voisins). */
  sdf3d: string;
  /** Coordonnées 3D des atomes générés pour la projection SVG 2D sans WebGL. */
  atoms: LatticeAtomProjection[];
  /** Segments entre atomes (indices 1-based) pour la projection SVG 2D. */
  bonds: Array<{ a: number; b: number }>;
  /** Rayons fixes recommandés pour le style « espace rempli ». */
  fixedRadii?: Record<string, number>;
}
