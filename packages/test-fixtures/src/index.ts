/**
 * @nexus-lab/test-fixtures
 *
 * Jeu de référence scientifique sourcé (PubChem, NIST WebBook SRD 69, COD 9003308).
 * Chaque entrée porte explicitement sa source, son URL, sa date de récupération,
 * son unité et la tolérance attendue liée aux conventions d'arrondi documentées.
 * Aucune valeur n'est inventée ou estimée.
 */

export interface FixtureProvenance {
  source: string;
  url: string;
  retrievedAt: string;
  unit: string;
  rounding: string;
}

export interface MolarMassFixture extends FixtureProvenance {
  id: string;
  labelFr: string;
  formula: string;
  expectedMolarMass: number;
  pubchemMolecularWeight: number | null;
  tolerance: number;
  expectedMassPercent: Record<string, number>;
}

export interface ExactMassFixture extends FixtureProvenance {
  id: string;
  labelFr: string;
  smiles: string;
  formula: string;
  expectedExactMass: number;
  tolerance: number;
}

export interface StructureValidationFixture extends FixtureProvenance {
  id: string;
  labelFr: string;
  format: "smiles" | "mol" | "sdf" | "inchi";
  input: string;
  expectedValid: boolean;
  expectedUnsupported?: boolean;
  expectedStereo?: {
    chiralCenters?: Array<[number, string]>;
    bondStereo?: Array<[number, number, string]>;
    unspecifiedCenters?: number;
  };
}

export const MOLAR_MASS_FIXTURES: readonly MolarMassFixture[] = [
  {
    id: "eau",
    labelFr: "Eau",
    formula: "H2O",
    expectedMolarMass: 18.015,
    pubchemMolecularWeight: 18.015,
    tolerance: 0.002,
    expectedMassPercent: { H: 11.19, O: 88.81 },
    source: "PubChem CID 962 & table périodique PubChem/IUPAC",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/962",
    retrievedAt: "2026-11-14T14:32:54.853Z",
    unit: "g/mol",
    rounding: "3 décimales pour M, 2 décimales pour % massique",
  },
  {
    id: "aspirine",
    labelFr: "Acide acétylsalicylique (Aspirine)",
    formula: "C9H8O4",
    expectedMolarMass: 180.159,
    pubchemMolecularWeight: 180.16,
    tolerance: 0.005,
    expectedMassPercent: { C: 60.0, H: 4.48, O: 35.52 },
    source: "PubChem CID 2244 & table périodique PubChem/IUPAC",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/2244",
    retrievedAt: "2026-11-14T14:33:51.695Z",
    unit: "g/mol",
    rounding: "3 décimales pour M, 2 décimales pour % massique",
  },
  {
    id: "cafeine",
    labelFr: "Caféine",
    formula: "C8H10N4O2",
    expectedMolarMass: 194.194,
    pubchemMolecularWeight: 194.19,
    tolerance: 0.01,
    expectedMassPercent: { C: 49.48, H: 5.19, N: 28.85, O: 16.48 },
    source: "PubChem CID 2519 & table périodique PubChem/IUPAC",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/2519",
    retrievedAt: "2026-11-14T14:33:49.781Z",
    unit: "g/mol",
    rounding: "3 décimales pour M, 2 décimales pour % massique",
  },
  {
    id: "ethanol",
    labelFr: "Éthanol",
    formula: "C2H6O",
    expectedMolarMass: 46.069,
    pubchemMolecularWeight: 46.07,
    tolerance: 0.005,
    expectedMassPercent: { C: 52.14, H: 13.13, O: 34.73 },
    source: "PubChem CID 702 & table périodique PubChem/IUPAC",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/702",
    retrievedAt: "2026-11-14T14:33:29.290Z",
    unit: "g/mol",
    rounding: "3 décimales pour M, 2 décimales pour % massique",
  },
  {
    id: "chlorure-de-sodium",
    labelFr: "Chlorure de sodium",
    formula: "NaCl",
    expectedMolarMass: 58.44,
    pubchemMolecularWeight: 58.44,
    tolerance: 0.01,
    expectedMassPercent: { Na: 39.34, Cl: 60.66 },
    source: "PubChem CID 5234 & table périodique PubChem/IUPAC",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/5234",
    retrievedAt: "2026-11-14T14:33:14.427Z",
    unit: "g/mol",
    rounding: "3 décimales pour M, 2 décimales pour % massique",
  },
];

export const EXACT_MASS_FIXTURES: readonly ExactMassFixture[] = [
  {
    id: "eau",
    labelFr: "Eau",
    smiles: "O",
    formula: "H2O",
    expectedExactMass: 18.010564683,
    tolerance: 1e-6,
    source: "PubChem CID 962 (ExactMass / MonoisotopicMass)",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/962",
    retrievedAt: "2026-11-14T14:32:54.853Z",
    unit: "u",
    rounding: "tolérance 1e-6 u (écart de convention de masse atomique terminale ≤ 1e-8)",
  },
  {
    id: "aspirine",
    labelFr: "Aspirine",
    smiles: "CC(=O)OC1=CC=CC=C1C(=O)O",
    formula: "C9H8O4",
    expectedExactMass: 180.04225873,
    tolerance: 1e-6,
    source: "PubChem CID 2244 (ExactMass / MonoisotopicMass)",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/2244",
    retrievedAt: "2026-11-14T14:33:51.695Z",
    unit: "u",
    rounding: "tolérance 1e-6 u",
  },
  {
    id: "cafeine",
    labelFr: "Caféine",
    smiles: "CN1C=NC2=C1C(=O)N(C(=O)N2C)C",
    formula: "C8H10N4O2",
    expectedExactMass: 194.08037557,
    tolerance: 1e-6,
    source: "PubChem CID 2519 (ExactMass / MonoisotopicMass)",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/2519",
    retrievedAt: "2026-11-14T14:33:49.781Z",
    unit: "u",
    rounding: "tolérance 1e-6 u",
  },
  {
    id: "ethanol",
    labelFr: "Éthanol",
    smiles: "CCO",
    formula: "C2H6O",
    expectedExactMass: 46.041864811,
    tolerance: 1e-6,
    source: "PubChem CID 702 (ExactMass / MonoisotopicMass)",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/702",
    retrievedAt: "2026-11-14T14:33:29.290Z",
    unit: "u",
    rounding: "tolérance 1e-6 u",
  },
  {
    id: "glucose",
    labelFr: "D-Glucose (alpha/bêta)",
    smiles: "C([C@@H]1[C@H]([C@@H]([C@H](C(O1)O)O)O)O)O",
    formula: "C6H12O6",
    expectedExactMass: 180.0633881,
    tolerance: 1e-6,
    source: "PubChem CID 5793 (ExactMass / MonoisotopicMass)",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/5793",
    retrievedAt: "2026-11-14T14:33:41.645Z",
    unit: "u",
    rounding: "tolérance 1e-6 u",
  },
];

export const ETHANOL_V3000_MOL = [
  "Ethanol V3000",
  "  NEXUS-FIXTURE",
  "",
  "  0  0  0     0  0            999 V3000",
  "M  V30 BEGIN CTAB",
  "M  V30 COUNTS 3 2 0 0 0",
  "M  V30 BEGIN ATOM",
  "M  V30 1 C 0.0000 0.0000 0.0000 0",
  "M  V30 2 C 1.2990 0.7500 0.0000 0",
  "M  V30 3 O 2.5981 0.0000 0.0000 0",
  "M  V30 END ATOM",
  "M  V30 BEGIN BOND",
  "M  V30 1 1 1 2",
  "M  V30 2 1 2 3",
  "M  V30 END BOND",
  "M  V30 END CTAB",
  "M  END",
  "",
].join("\n");

export const STRUCTURE_VALIDATION_FIXTURES: readonly StructureValidationFixture[] = [
  {
    id: "acide-l-lactique",
    labelFr: "Acide (S)-lactique",
    format: "smiles",
    input: "C[C@H](O)C(=O)O",
    expectedValid: true,
    expectedStereo: { chiralCenters: [[1, "(S)"]], unspecifiedCenters: 0 },
    source: "Notation SMILES canonique PubChem CID 107689",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/107689",
    retrievedAt: "2026-11-15T00:00:00.000Z",
    unit: "graph",
    rounding: "exact",
  },
  {
    id: "trans-difluoroethene",
    labelFr: "(E)-1,2-difluoroéthène",
    format: "smiles",
    input: "F/C=C/F",
    expectedValid: true,
    expectedStereo: { bondStereo: [[1, 2, "(E)"]], unspecifiedCenters: 0 },
    source: "Notation SMILES stéréochimique PubChem CID 637511",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/637511",
    retrievedAt: "2026-11-15T00:00:00.000Z",
    unit: "graph",
    rounding: "exact",
  },
  {
    id: "ethanol-v3000",
    labelFr: "Éthanol (MOL V3000)",
    format: "mol",
    input: ETHANOL_V3000_MOL,
    expectedValid: true,
    source: "Format CTAB V3000 de test NEXUS LAB (éthanol)",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/702",
    retrievedAt: "2026-11-15T00:00:00.000Z",
    unit: "graph",
    rounding: "exact",
  },
  {
    id: "carbone-pentavalent",
    labelFr: "Carbone pentavalent (invalide)",
    format: "smiles",
    input: "C(C)(C)(C)(C)C",
    expectedValid: false,
    source: "Contre-exemple de valence chimique (test négatif)",
    url: "https://www.rdkit.org/",
    retrievedAt: "2026-11-15T00:00:00.000Z",
    unit: "graph",
    rounding: "exact",
  },
  {
    id: "eau-inchi-unsupported",
    labelFr: "Eau (entrée InChI non prise en charge)",
    format: "inchi",
    input: "InChI=1S/H2O/h1H2",
    expectedValid: false,
    expectedUnsupported: true,
    source: "PubChem CID 962 (InChI standard)",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/962",
    retrievedAt: "2026-11-14T14:32:54.853Z",
    unit: "inchi",
    rounding: "exact",
  },
];

export const EXPERIMENTAL_GEOMETRY_FIXTURES = {
  h2: {
    re_A: 0.74144,
    electronicState: "X ¹Σg⁺",
    source: "NIST Chemistry WebBook, SRD 69 (Huber & Herzberg)",
    url: "https://webbook.nist.gov/cgi/cbook.cgi?ID=C1333740&Mask=1000",
    retrievedAt: "2026-11-14T22:20:00.000Z",
    unit: "Å",
  },
  nacl: {
    lattice_A: 5.6401,
    nearestNeighbour_A: 5.6401 / 2,
    spaceGroup: "Fm-3m (n° 225)",
    temperature_K: 298.15,
    source: "Crystallography Open Database (COD 9003308), Walker et al. 2004",
    url: "https://www.crystallography.net/cod/9003308.html",
    retrievedAt: "2026-11-14T22:20:00.000Z",
    unit: "Å",
  },
} as const;
