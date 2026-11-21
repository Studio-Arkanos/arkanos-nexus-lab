/**
 * Squelettes moléculaires **documentés** et gestion de la connectivité.
 *
 * Positionnement :
 * - un squelette est un graphe d'atomes lourds (C, N, O, …) saisi ou chargé depuis un catalogue de
 *   molécules courantes **dont la connectivité est publique et non ambiguë** (eau, éthanol, benzène,
 *   acide acétique, glycine, caféine, acide acétylsalicylique, paracétamol, ibuprofène, glucose…) ;
 * - l'hydrogène n'est **pas** dessiné : il est compté par valence (règle de l'octet) et nommé
 *   « hydrogènes implicites » ;
 * - aucune formule n'est inventée : la formule brute est toujours recalculée à partir du graphe.
 *
 * Le catalogue ne contient **que des identités chimiques publiques** (aucune posologie, aucune
 * indication thérapeutique, aucun effet pharmacologique). Un composé assemblé par l'utilisateur est
 * étiqueté « composé personnalisé » et ne bénéficie d'aucune reconnaissance automatique.
 */
import { hillFormula, massComposition } from "./moleculeBuilder";
import type { LabMetric } from "./types";

/** Groupe fonctionnel reconnu par motifs topologiques explicites (jamais par formule seule). */
export type FunctionalGroupId =
  | "carboxyle"
  | "hydroxyle"
  | "amine-primaire"
  | "amine-secondaire"
  | "amide"
  | "ester"
  | "cetone"
  | "aldehyde"
  | "ether"
  | "alcene"
  | "alcyne"
  | "nitrile"
  | "aromatique"
  | "heterocycle-azote"
  | "halogene"
  | "cycle";

export interface LabAtomInGraph {
  /** Identifiant stable (1-based) dans le graphe. */
  id: number;
  symbol: string;
  x: number;
  y: number;
  /** Charge formelle (−3 à +3), 0 par défaut. */
  charge?: number;
}

export interface LabBondInGraph {
  a: number;
  b: number;
  order: 1 | 2 | 3;
}

export interface LabStructureGraph {
  atoms: LabAtomInGraph[];
  bonds: LabBondInGraph[];
}

/** Valence usuelle de l'élément neutre (règle de l'octet / du duet), utilisée pour compter les H. */
export const USUAL_VALENCE: Readonly<Record<string, number>> = {
  H: 1,
  B: 3,
  C: 4,
  N: 3,
  O: 2,
  F: 1,
  Si: 4,
  P: 3,
  S: 2,
  Cl: 1,
  Br: 1,
  I: 1,
};

/** Symbole affiché (les halogènes et métaux sont nommés en clair dans l'interface). */
export type MoleculeSlotKey = "C" | "N" | "O" | "S" | "P" | "F" | "Cl" | "Br" | "I" | "H" | "Na" | "K" | "Ca" | "Mg" | "Si" | "B";

export const GRAPH_ATOM_LIMIT = 120;
export const GRAPH_BOND_LIMIT = 200;

/* ------------------------------------------------------------------ */
/* Construction et validation du graphe                               */
/* ------------------------------------------------------------------ */

/** Nettoie un graphe : identifiants uniques, bornes, liaisons invalides écartées, cycles autorisés. */
export function normalizeGraph(graph: LabStructureGraph): {
  graph: LabStructureGraph;
  warningsFr: string[];
} {
  const warningsFr: string[] = [];
  const atoms: LabAtomInGraph[] = [];
  const seen = new Set<number>();
  for (const a of graph.atoms) {
    if (atoms.length >= GRAPH_ATOM_LIMIT) {
      warningsFr.push(`Le nombre d'atomes est limité à ${GRAPH_ATOM_LIMIT} dans l'éditeur de structure.`);
      break;
    }
    if (!Number.isFinite(a.id) || seen.has(a.id)) continue;
    if (typeof a.symbol !== "string" || a.symbol.length === 0 || a.symbol.length > 2) continue;
    seen.add(a.id);
    const charge = Math.max(-3, Math.min(3, Math.round(Number(a.charge ?? 0))));
    atoms.push({
      id: a.id,
      symbol: a.symbol,
      x: Number.isFinite(a.x) ? Math.round(a.x * 1000) / 1000 : 0,
      y: Number.isFinite(a.y) ? Math.round(a.y * 1000) / 1000 : 0,
      ...(charge !== 0 ? { charge } : {}),
    });
  }
  const ids = new Set(atoms.map((a) => a.id));
  const bonds: LabBondInGraph[] = [];
  const pair = new Set<string>();
  for (const b of graph.bonds) {
    if (bonds.length >= GRAPH_BOND_LIMIT) {
      warningsFr.push(`Le nombre de liaisons est limité à ${GRAPH_BOND_LIMIT}.`);
      break;
    }
    if (!ids.has(b.a) || !ids.has(b.b) || b.a === b.b) continue;
    const order = [1, 2, 3].includes(b.order) ? b.order : 1;
    const key = b.a < b.b ? `${b.a}-${b.b}` : `${b.b}-${b.a}`;
    if (pair.has(key)) continue;
    pair.add(key);
    bonds.push({ a: b.a, b: b.b, order });
  }
  return { graph: { atoms, bonds }, warningsFr };
}

/** Voisinage : liste des liaisons incidentes à chaque atome. */
function adjacency(graph: LabStructureGraph): Map<number, Array<{ other: number; order: number }>> {
  const map = new Map<number, Array<{ other: number; order: number }>>();
  for (const a of graph.atoms) map.set(a.id, []);
  for (const b of graph.bonds) {
    map.get(b.a)?.push({ other: b.b, order: b.order });
    map.get(b.b)?.push({ other: b.a, order: b.order });
  }
  return map;
}

/** Somme des ordres de liaison (degré de valence engagé). */
export function bondOrderSum(graph: LabStructureGraph, atomId: number): number {
  return graph.bonds.filter((b) => b.a === atomId || b.b === atomId).reduce((sum, b) => sum + b.order, 0);
}

/** Hydrogènes implicites d'un atome : valence usuelle − ordres de liaison − charge positive. */
export function implicitHydrogens(graph: LabStructureGraph, atomId: number): number {
  const atom = graph.atoms.find((a) => a.id === atomId);
  if (!atom) return 0;
  const max = USUAL_VALENCE[atom.symbol];
  if (!max) return 0;
  const charge = atom.charge ?? 0;
  // N⁺ (ammonium) porte un H de plus, O⁻ n'en porte pas : correction par la charge formelle.
  const corrected = atom.symbol === "N" || atom.symbol === "P" ? max + charge : atom.symbol === "O" || atom.symbol === "S" ? max + charge : max;
  return Math.max(0, corrected - bondOrderSum(graph, atomId));
}

/** Composition complète (atomes lourds saisis + hydrogènes implicites). */
export function graphComposition(graph: LabStructureGraph): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const a of graph.atoms) {
    if (a.symbol === "H") continue;
    counts[a.symbol] = (counts[a.symbol] ?? 0) + 1;
  }
  let h = 0;
  for (const a of graph.atoms) {
    if (a.symbol === "H") h += 1;
    else h += implicitHydrogens(graph, a.id);
  }
  if (h > 0) counts.H = h;
  return counts;
}

/** Formule brute du graphe (notation de Hill), recalculée à partir de la connectivité. */
export function graphFormula(graph: LabStructureGraph): string {
  return hillFormula(graphComposition(graph));
}

let idSeed = 1;
/** Identifiant libre pour un nouvel atome. */
export function nextAtomId(graph: LabStructureGraph): number {
  let max = 0;
  for (const a of graph.atoms) if (a.id > max) max = a.id;
  idSeed = Math.max(idSeed, max + 1);
  return idSeed++;
}

/* ------------------------------------------------------------------ */
/* Groupes fonctionnels (motifs topologiques explicites)              */
/* ------------------------------------------------------------------ */

export interface DetectedGroup {
  id: FunctionalGroupId;
  nameFr: string;
  formulaFr: string;
  count: number;
  /** Atomes concernés (identifiants du graphe) : permet de surligner le motif dans le dessin. */
  atomIds: number[];
}

const GROUP_LABELS: Readonly<Record<FunctionalGroupId, { nameFr: string; formulaFr: string }>> = {
  carboxyle: { nameFr: "Acide carboxylique", formulaFr: "–C(=O)OH" },
  hydroxyle: { nameFr: "Alcool (hydroxyle)", formulaFr: "–OH" },
  "amine-primaire": { nameFr: "Amine primaire", formulaFr: "–NH₂" },
  "amine-secondaire": { nameFr: "Amine secondaire", formulaFr: ">NH" },
  amide: { nameFr: "Amide", formulaFr: "–C(=O)N" },
  ester: { nameFr: "Ester", formulaFr: "–C(=O)O–" },
  cetone: { nameFr: "Cétone", formulaFr: ">C=O" },
  aldehyde: { nameFr: "Aldéhyde", formulaFr: "–CHO" },
  ether: { nameFr: "Éther", formulaFr: "–O–" },
  alcene: { nameFr: "Alcène", formulaFr: "C=C" },
  alcyne: { nameFr: "Alcyne", formulaFr: "C≡C" },
  nitrile: { nameFr: "Nitrile", formulaFr: "–C≡N" },
  aromatique: { nameFr: "Cycle aromatique (modèle)", formulaFr: "6 C conjugués" },
  "heterocycle-azote": { nameFr: "Hétérocycle azoté", formulaFr: "N dans un cycle" },
  halogene: { nameFr: "Halogène", formulaFr: "–F/Cl/Br/I" },
  cycle: { nameFr: "Cycle", formulaFr: "anneau fermé" },
};

/**
 * Détection par motifs : chaque règle examine le voisinage immédiat d'un atome. Aucune règle
 * n'utilise la formule brute seule — la connectivité est donc réellement prise en compte.
 */
export function detectFunctionalGroups(graph: LabStructureGraph): DetectedGroup[] {
  const adj = adjacency(graph);
  const byId = new Map(graph.atoms.map((a) => [a.id, a]));
  const symbolOf = (id: number) => byId.get(id)?.symbol ?? "";
  const neighbours = (id: number) => adj.get(id) ?? [];
  const degree = (id: number) => neighbours(id).length;
  const singleOxygenNeighbours = (id: number) =>
    neighbours(id).filter((n) => symbolOf(n.other) === "O" && n.order === 1);
  /** Oxygène terminal (une seule liaison) : porte un H dans le modèle (OH ou COOH). */
  const isTerminalOxygen = (oxygenId: number): boolean => symbolOf(oxygenId) === "O" && degree(oxygenId) === 1;
  /** Oxygène « éther » : deux liaisons simples vers des carbones. */
  const isEtherOxygen = (oxygenId: number): boolean =>
    symbolOf(oxygenId) === "O" && degree(oxygenId) === 2 && neighbours(oxygenId).every((n) => n.order === 1);

  const instances = new Map<FunctionalGroupId, Set<number>>();
  const add = (id: FunctionalGroupId, key: number) => {
    const set = instances.get(id) ?? new Set<number>();
    set.add(key);
    instances.set(id, set);
  };

  for (const atom of graph.atoms) {
    const nbrs = neighbours(atom.id);
    if (atom.symbol === "C") {
      const doubleO = nbrs.find((n) => symbolOf(n.other) === "O" && n.order === 2);
      const terminalO = singleOxygenNeighbours(atom.id).find((n) => isTerminalOxygen(n.other));
      const etherO = singleOxygenNeighbours(atom.id).find((n) => isEtherOxygen(n.other));
      const nitrogens = nbrs.filter((n) => symbolOf(n.other) === "N");
      const tripleN = nitrogens.find((n) => n.order === 3);

      if (tripleN) add("nitrile", atom.id);
      if (doubleO && terminalO) add("carboxyle", atom.id);
      else if (doubleO && nitrogens.length > 0) add("amide", atom.id);
      else if (doubleO && etherO) add("ester", atom.id);
      else if (doubleO) {
        const hasCarbonNeighbour = nbrs.some((n) => symbolOf(n.other) === "C");
        add(hasCarbonNeighbour ? "cetone" : "aldehyde", atom.id);
      }
      if (terminalO && !doubleO) add("hydroxyle", terminalO.other);
      if (etherO && !doubleO) add("ether", etherO.other);
      for (const n of nbrs) {
        if (n.order === 2 && symbolOf(n.other) === "C") add("alcene", atom.id);
        if (n.order === 3 && symbolOf(n.other) === "C") add("alcyne", atom.id);
      }
    }
    if (atom.symbol === "N") {
      const totalBonds = bondOrderSum(graph, atom.id);
      const h = implicitHydrogens(graph, atom.id);
      if (totalBonds === 1 && h === 2) add("amine-primaire", atom.id);
      else if (totalBonds === 2 && h === 1) add("amine-secondaire", atom.id);
      if (degree(atom.id) >= 2 && isInRing(graph, atom.id)) add("heterocycle-azote", atom.id);
    }
    if (["F", "Cl", "Br", "I"].includes(atom.symbol)) add("halogene", atom.id);
  }

  const ringAtoms = atomsInRings(graph);
  if (ringAtoms.size > 0) add("cycle", 1);
  const aromatic = aromaticRings(graph);
  for (let i = 0; i < aromatic.length / 6; i++) add("aromatique", i);

  const out: DetectedGroup[] = [];
  for (const [id, keys] of instances) {
    const label = GROUP_LABELS[id];
    out.push({
      id,
      nameFr: label.nameFr,
      formulaFr: label.formulaFr,
      count: keys.size,
      atomIds:
        id === "cycle"
          ? [...ringAtoms]
          : id === "aromatique"
            ? [...new Set(aromatic)]
            : [...keys],
    });
  }
  return out.sort((a, b) => b.count - a.count || a.nameFr.localeCompare(b.nameFr));
}

/** Atomes appartenant à au moins un cycle (retrait itératif des feuilles). */
export function atomsInRings(graph: LabStructureGraph): Set<number> {
  const adj = adjacency(graph);
  const degree = new Map<number, number>();
  for (const [id, list] of adj) degree.set(id, list.length);
  const queue: number[] = [];
  for (const [id, d] of degree) if (d <= 1) queue.push(id);
  const removed = new Set<number>();
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (removed.has(id)) continue;
    removed.add(id);
    for (const n of adj.get(id) ?? []) {
      if (removed.has(n.other)) continue;
      const d = (degree.get(n.other) ?? 0) - 1;
      degree.set(n.other, d);
      if (d <= 1) queue.push(n.other);
    }
  }
  return new Set(graph.atoms.map((a) => a.id).filter((id) => !removed.has(id)));
}

export function isInRing(graph: LabStructureGraph, atomId: number): boolean {
  return atomsInRings(graph).has(atomId);
}

/** Compte les cycles indépendants : E − V + P (formule d'Euler). */
export function cycleCount(graph: LabStructureGraph): number {
  if (graph.atoms.length === 0) return 0;
  const adj = adjacency(graph);
  const visited = new Set<number>();
  let components = 0;
  for (const a of graph.atoms) {
    if (visited.has(a.id)) continue;
    components++;
    const stack = [a.id];
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);
      for (const n of adj.get(id) ?? []) if (!visited.has(n.other)) stack.push(n.other);
    }
  }
  return Math.max(0, graph.bonds.length - graph.atoms.length + components);
}

/** Cycles de 6 carbones avec 3 doubles liaisons alternées : motif benzénique explicite. */
export function aromaticRings(graph: LabStructureGraph): number[] {
  const ringAtoms = atomsInRings(graph);
  const adj = adjacency(graph);
  const out: number[] = [];
  const visited = new Set<number>();
  for (const id of ringAtoms) {
    if (visited.has(id)) continue;
    const stack = [id];
    const component: number[] = [];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      component.push(cur);
      for (const n of adj.get(cur) ?? []) if (ringAtoms.has(n.other) && !visited.has(n.other)) stack.push(n.other);
    }
    if (component.length !== 6) continue;
    const allCarbon = component.every((a) => graph.atoms.find((x) => x.id === a)?.symbol === "C");
    if (!allCarbon) continue;
    const innerBonds = graph.bonds.filter((b) => component.includes(b.a) && component.includes(b.b));
    const doubles = innerBonds.filter((b) => b.order === 2).length;
    if (innerBonds.length === 6 && doubles === 3) out.push(...component);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Modèle exposé à l'interface                                        */
/* ------------------------------------------------------------------ */

export interface LabStructureAnalysis {
  formula: string;
  composition: Record<string, number>;
  molarMassGPerMol: number | null;
  atomsHeavy: number;
  atomsTotal: number;
  hydrogensImplicit: number;
  rdbe: number | null;
  rings: number;
  groups: DetectedGroup[];
  properties: LabMetric[];
  warningsFr: string[];
  /** Nombre de valences dépassées (0 = graphe cohérent avec les valences usuelles). */
  valenceErrors: Array<{ atomId: number; symbol: string; used: number; max: number }>;
  /** Atomes isolés (aucune liaison) : signalés, jamais bloquants. */
  isolatedAtoms: number;
  /** Formule recalculée par valence : elle peut différer de la saisie, c'est la référence. */
  connected: boolean;
}

/**
 * Analyse complète d'un graphe : formule par valence, masse molaire, degré d'insaturation,
 * cycles, groupes fonctionnels, erreurs de valence.
 */
export function analyzeStructure(
  input: LabStructureGraph,
  atomicWeights: Record<string, number>,
): LabStructureAnalysis {
  const { graph, warningsFr } = normalizeGraph(input);
  const composition = graphComposition(graph);
  const formula = hillFormula(composition);
  const mass = massComposition(composition, atomicWeights);
  const warnings = [...warningsFr];

  const valenceErrors: Array<{ atomId: number; symbol: string; used: number; max: number }> = [];
  for (const a of graph.atoms) {
    const max = USUAL_VALENCE[a.symbol];
    if (!max) continue;
    const used = bondOrderSum(graph, a.id);
    const tolerance = (a.charge ?? 0) > 0 && (a.symbol === "N" || a.symbol === "P") ? 1 : 0;
    if (used > max + tolerance) valenceErrors.push({ atomId: a.id, symbol: a.symbol, used, max });
  }
  if (valenceErrors.length > 0) {
    warnings.push(
      `${valenceErrors.length} atome(s) dépassent leur valence usuelle (${valenceErrors
        .slice(0, 4)
        .map((v) => `${v.symbol}#${v.atomId} : ${v.used}/${v.max}`)
        .join(", ")}${valenceErrors.length > 4 ? "…" : ""}). Le modèle signale ces dépassements sans corriger la structure.`,
    );
  }

  const heavy = Object.entries(composition).filter(([s]) => s !== "H");
  const hydrogensImplicit = composition.H ?? 0;
  const c = composition.C ?? 0;
  const h = composition.H ?? 0;
  const n = composition.N ?? 0;
  const halogens = (composition.F ?? 0) + (composition.Cl ?? 0) + (composition.Br ?? 0) + (composition.I ?? 0);
  const rdbe = c > 0 ? Math.round((c + 1 - h / 2 + n / 2 - halogens / 2) * 100) / 100 : null;
  const rings = cycleCount(graph);
  const groups = detectFunctionalGroups(graph);
  const isolatedAtoms = graph.atoms.filter((a) => bondOrderSum(graph, a.id) === 0).length;
  if (graph.atoms.length > 1 && isolatedAtoms > 0) {
    warnings.push(`${isolatedAtoms} atome(s) ne sont reliés à rien : reliez-les ou supprimez-les.`);
  }

  const properties: LabMetric[] = [
    {
      labelFr: "Masse molaire",
      value: mass.total ?? "indisponible",
      unit: "g/mol",
      status: mass.total === null ? "unknown" : "computed",
      noteFr: "Σ (n_i × masse atomique conventionnelle) sur la formule recalculée par valence.",
    },
    {
      labelFr: "Atomes (hors H implicites)",
      value: graph.atoms.filter((a) => a.symbol !== "H").length,
      unit: "atomes",
      status: "computed",
    },
    {
      labelFr: "Hydrogènes implicites",
      value: hydrogensImplicit,
      unit: "H",
      status: "computed",
      noteFr: "Comptés par valence (règle de l'octet) : ils ne sont pas dessinés dans l'éditeur.",
    },
    {
      labelFr: "Liaisons",
      value: graph.bonds.length,
      unit: "liaisons",
      status: "computed",
    },
    {
      labelFr: "Cycles indépendants",
      value: rings,
      unit: "cycles",
      status: "computed",
      noteFr: "Formule d'Euler : liaisons − atomes + composantes connexes.",
    },
    {
      labelFr: "Degré d'insaturation (RDBE)",
      value: rdbe ?? "indisponible",
      unit: "équiv.",
      status: rdbe === null ? "unknown" : "computed",
      noteFr: "RDBE = C + 1 − H/2 + N/2 − X/2 ; doit être cohérent avec le nombre de cycles et de doubles liaisons dessinés.",
    },
    {
      labelFr: "Groupes fonctionnels",
      value: groups.length,
      unit: "motifs",
      status: "computed",
    },
  ];

  if (graph.bonds.length === 0 && graph.atoms.length > 0) {
    warnings.push(
      "Aucune liaison dessinée : la formule est celle d'un mélange d'atomes isolés (les hydrogènes implicites sont alors maximaux). Ajoutez des liaisons pour décrire une molécule.",
    );
  }
  if (rdbe !== null && rdbe < 0) {
    warnings.push(`Degré d'insaturation négatif (${rdbe}) : la structure dessinée ne peut pas exister avec ces valences.`);
  }

  return {
    formula,
    composition,
    molarMassGPerMol: mass.total,
    atomsHeavy: heavy.reduce((sum, [, count]) => sum + count, 0),
    atomsTotal: graph.atoms.length,
    hydrogensImplicit,
    rdbe,
    rings,
    groups,
    properties,
    warningsFr: warnings,
    valenceErrors,
    isolatedAtoms,
    connected: graph.atoms.length > 0 && isolatedAtoms < graph.atoms.length,
  };
}

/* ------------------------------------------------------------------ */
/* Catalogue de squelettes documentés                                 */
/* ------------------------------------------------------------------ */

export interface StructureTemplate {
  id: string;
  nameFr: string;
  formulaFr: string;
  /** Famille pédagogique affichée (jamais une indication thérapeutique). */
  categoryFr: "solvant" | "acide" | "alcool" | "aromatique" | "sucre" | "acide-amine" | "médicament-grand-public";
  /** Identité chimique publique uniquement : aucune posologie, aucune indication médicale. */
  noteFr: string;
  graph: LabStructureGraph;
}

/** Raccourci de construction : chaîne linéaire d'atomes lourds. */
function chain(symbols: string[]): LabStructureGraph {
  return {
    atoms: symbols.map((symbol, i) => ({ id: i + 1, symbol, x: i * 1.3, y: 0 })),
    bonds: symbols.slice(1).map((_, i) => ({ a: i + 1, b: i + 2, order: 1 as const })),
  };
}

/** Anneau régulier d'atomes (hexagone, pentagone…), doublets alternés optionnels. */
function ring(symbols: string[], alternating: boolean): LabStructureGraph {
  const n = symbols.length;
  const atoms = symbols.map((symbol, i) => ({
    id: i + 1,
    symbol,
    x: Math.round(Math.cos((i * 2 * Math.PI) / n - Math.PI / 2) * 1.4 * 1000) / 1000,
    y: Math.round(Math.sin((i * 2 * Math.PI) / n - Math.PI / 2) * 1.4 * 1000) / 1000,
  }));
  const bonds = symbols.map((_, i) => ({
    a: i + 1,
    b: ((i + 1) % n) + 1,
    order: (alternating && i % 2 === 0 ? 2 : 1) as 1 | 2,
  }));
  return { atoms, bonds };
}

export const STRUCTURE_TEMPLATES: readonly StructureTemplate[] = [
  {
    id: "eau",
    nameFr: "Eau",
    formulaFr: "H₂O",
    categoryFr: "solvant",
    noteFr: "Solvant de référence : deux liaisons O–H, aucune chaîne carbonée.",
    graph: {
      atoms: [
        { id: 1, symbol: "O", x: 0, y: 0 },
        { id: 2, symbol: "H", x: -0.8, y: 0.6 },
        { id: 3, symbol: "H", x: 0.8, y: 0.6 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 1, b: 3, order: 1 },
      ],
    },
  },
  {
    id: "ethanol",
    nameFr: "Éthanol",
    formulaFr: "C₂H₆O",
    categoryFr: "alcool",
    noteFr: "Chaîne à deux carbones terminée par un hydroxyle : motif –OH explicite.",
    graph: {
      atoms: [
        { id: 1, symbol: "C", x: -1.3, y: 0 },
        { id: 2, symbol: "C", x: 0, y: 0.4 },
        { id: 3, symbol: "O", x: 1.2, y: -0.3 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 2, b: 3, order: 1 },
      ],
    },
  },
  {
    id: "acide-acetique",
    nameFr: "Acide acétique",
    formulaFr: "C₂H₄O₂",
    categoryFr: "acide",
    noteFr: "Carboxyle complet : C=O et O–H sur le même carbone.",
    graph: {
      atoms: [
        { id: 1, symbol: "C", x: -1.2, y: 0 },
        { id: 2, symbol: "C", x: 0.1, y: 0 },
        { id: 3, symbol: "O", x: 0.8, y: 1.0 },
        { id: 4, symbol: "O", x: 1.0, y: -1.0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 2, b: 3, order: 2 },
        { a: 2, b: 4, order: 1 },
      ],
    },
  },
  {
    id: "benzene",
    nameFr: "Benzène",
    formulaFr: "C₆H₆",
    categoryFr: "aromatique",
    noteFr: "Hexagone de six carbones à doubles liaisons alternées : motif aromatique modèle.",
    graph: ring(Array.from({ length: 6 }, () => "C"), true),
  },
  {
    id: "glycine",
    nameFr: "Glycine",
    formulaFr: "C₂H₅NO₂",
    categoryFr: "acide-amine",
    noteFr: "Acide aminé le plus simple : amine primaire et carboxyle sur le même carbone.",
    graph: {
      atoms: [
        { id: 1, symbol: "N", x: -1.7, y: 0.2 },
        { id: 2, symbol: "C", x: -0.3, y: 0 },
        { id: 3, symbol: "C", x: 1.1, y: 0.3 },
        { id: 4, symbol: "O", x: 1.8, y: 1.1 },
        { id: 5, symbol: "O", x: 1.5, y: -1.0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 2, b: 3, order: 1 },
        { a: 3, b: 4, order: 2 },
        { a: 3, b: 5, order: 1 },
      ],
    },
  },
  {
    id: "cafeine",
    nameFr: "Caféine (structure de référence)",
    formulaFr: "C₈H₁₀N₄O₂",
    categoryFr: "médicament-grand-public",
    noteFr:
      "Identité chimique publique : bicycle purique (6 + 5 atomes), deux carbonyles et trois groupes méthyle. Aucune indication médicale, aucun usage : seule la connectivité est représentée.",
    graph: {
      atoms: [
        { id: 1, symbol: "N", x: -1.2, y: 0 },
        { id: 2, symbol: "C", x: -1.2, y: -1.5 },
        { id: 3, symbol: "N", x: 0.2, y: -2.1 },
        { id: 4, symbol: "C", x: 1.5, y: -1.4 },
        { id: 5, symbol: "C", x: 1.5, y: 0.1 },
        { id: 6, symbol: "C", x: 0.2, y: 0.8 },
        { id: 7, symbol: "N", x: 2.8, y: 0.7 },
        { id: 8, symbol: "C", x: 2.9, y: 2.2 },
        { id: 9, symbol: "N", x: 1.6, y: 2.7 },
        { id: 10, symbol: "O", x: -2.4, y: -2.0 },
        { id: 11, symbol: "O", x: 0.3, y: 2.0 },
        { id: 12, symbol: "C", x: -2.5, y: 0.6 },
        { id: 13, symbol: "C", x: 0.2, y: -3.6 },
        { id: 14, symbol: "C", x: 4.0, y: 0.2 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 2, b: 3, order: 1 },
        { a: 3, b: 4, order: 1 },
        { a: 4, b: 5, order: 2 },
        { a: 5, b: 6, order: 1 },
        { a: 6, b: 1, order: 1 },
        { a: 5, b: 7, order: 1 },
        { a: 7, b: 8, order: 1 },
        { a: 8, b: 9, order: 2 },
        { a: 4, b: 9, order: 1 },
        { a: 2, b: 10, order: 2 },
        { a: 6, b: 11, order: 2 },
        { a: 1, b: 12, order: 1 },
        { a: 3, b: 13, order: 1 },
        { a: 7, b: 14, order: 1 },
      ],
    },
  },
  {
    id: "aspirine",
    nameFr: "Acide acétylsalicylique",
    formulaFr: "C₉H₈O₄",
    categoryFr: "médicament-grand-public",
    noteFr:
      "Identité chimique publique (cycle aromatique, carboxyle, ester). Aucun effet pharmacologique, aucune dose : le laboratoire ne modélise que la connectivité et la masse.",
    graph: {
      atoms: [
        { id: 1, symbol: "C", x: 0, y: 0 },
        { id: 2, symbol: "C", x: 1.35, y: -0.78 },
        { id: 3, symbol: "C", x: 1.35, y: -2.33 },
        { id: 4, symbol: "C", x: 0, y: -3.11 },
        { id: 5, symbol: "C", x: -1.35, y: -2.33 },
        { id: 6, symbol: "C", x: -1.35, y: -0.78 },
        { id: 7, symbol: "C", x: -1.35, y: 0.9 },
        { id: 8, symbol: "O", x: -2.6, y: 1.4 },
        { id: 9, symbol: "O", x: -0.6, y: 1.8 },
        { id: 10, symbol: "O", x: 2.6, y: 0 },
        { id: 11, symbol: "C", x: 3.4, y: -1.2 },
        { id: 12, symbol: "C", x: 4.8, y: -0.9 },
        { id: 13, symbol: "O", x: 5.5, y: -2.0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 2 },
        { a: 2, b: 3, order: 1 },
        { a: 3, b: 4, order: 2 },
        { a: 4, b: 5, order: 1 },
        { a: 5, b: 6, order: 2 },
        { a: 6, b: 1, order: 1 },
        { a: 6, b: 7, order: 1 },
        { a: 7, b: 8, order: 2 },
        { a: 7, b: 9, order: 1 },
        { a: 2, b: 10, order: 1 },
        { a: 10, b: 11, order: 1 },
        { a: 11, b: 12, order: 1 },
        { a: 12, b: 13, order: 2 },
      ],
    },
  },
  {
    id: "paracetamol",
    nameFr: "Paracétamol (structure de référence)",
    formulaFr: "C₈H₉NO₂",
    categoryFr: "médicament-grand-public",
    noteFr:
      "Identité chimique publique (phénol + amide). Aucune dose, aucun effet thérapeutique : seule la connectivité est modélisée.",
    graph: {
      atoms: [
        { id: 1, symbol: "C", x: 0, y: 0 },
        { id: 2, symbol: "C", x: 1.35, y: -0.78 },
        { id: 3, symbol: "C", x: 1.35, y: -2.33 },
        { id: 4, symbol: "C", x: 0, y: -3.11 },
        { id: 5, symbol: "C", x: -1.35, y: -2.33 },
        { id: 6, symbol: "C", x: -1.35, y: -0.78 },
        { id: 7, symbol: "O", x: -2.6, y: 0.1 },
        { id: 8, symbol: "N", x: 0, y: 1.6 },
        { id: 9, symbol: "C", x: 1.2, y: 2.4 },
        { id: 10, symbol: "O", x: 2.4, y: 1.9 },
        { id: 11, symbol: "C", x: 1.2, y: 3.9 },
      ],
      bonds: [
        { a: 1, b: 2, order: 2 },
        { a: 2, b: 3, order: 1 },
        { a: 3, b: 4, order: 2 },
        { a: 4, b: 5, order: 1 },
        { a: 5, b: 6, order: 2 },
        { a: 6, b: 1, order: 1 },
        { a: 6, b: 7, order: 1 },
        { a: 1, b: 8, order: 1 },
        { a: 8, b: 9, order: 1 },
        { a: 9, b: 10, order: 2 },
        { a: 9, b: 11, order: 1 },
      ],
    },
  },
  {
    id: "ibuprofene",
    nameFr: "Ibuprofène (structure de référence)",
    formulaFr: "C₁₃H₁₈O₂",
    categoryFr: "médicament-grand-public",
    noteFr:
      "Identité chimique publique : cycle aromatique portant deux substituants para (chaîne acide 2-méthylpropanoïque et groupe isobutyle). Aucune indication, aucun usage : seule la topologie est représentée.",
    graph: {
      atoms: [
        { id: 1, symbol: "C", x: 0, y: 0 },
        { id: 2, symbol: "C", x: 1.35, y: -0.78 },
        { id: 3, symbol: "C", x: 1.35, y: -2.33 },
        { id: 4, symbol: "C", x: 0, y: -3.11 },
        { id: 5, symbol: "C", x: -1.35, y: -2.33 },
        { id: 6, symbol: "C", x: -1.35, y: -0.78 },
        { id: 7, symbol: "C", x: -2.7, y: 0 },
        { id: 8, symbol: "C", x: -2.7, y: 1.6 },
        { id: 9, symbol: "C", x: -4.1, y: -0.6 },
        { id: 10, symbol: "O", x: -5.2, y: -0.1 },
        { id: 11, symbol: "O", x: -4.2, y: -1.9 },
        { id: 12, symbol: "C", x: 1.35, y: 0.78 },
        { id: 13, symbol: "C", x: 1.35, y: 2.33 },
        { id: 14, symbol: "C", x: 2.7, y: 3.05 },
        { id: 15, symbol: "C", x: 1.35, y: 3.9 },
      ],
      bonds: [
        { a: 1, b: 2, order: 2 },
        { a: 2, b: 3, order: 1 },
        { a: 3, b: 4, order: 2 },
        { a: 4, b: 5, order: 1 },
        { a: 5, b: 6, order: 2 },
        { a: 6, b: 1, order: 1 },
        { a: 6, b: 7, order: 1 },
        { a: 7, b: 8, order: 1 },
        { a: 7, b: 9, order: 1 },
        { a: 9, b: 10, order: 2 },
        { a: 9, b: 11, order: 1 },
        { a: 1, b: 12, order: 1 },
        { a: 12, b: 13, order: 1 },
        { a: 13, b: 14, order: 1 },
        { a: 13, b: 15, order: 1 },
      ],
    },
  },
  {
    id: "glucose",
    nameFr: "Glucose (chaîne ouverte)",
    formulaFr: "C₆H₁₂O₆",
    categoryFr: "sucre",
    noteFr: "Chaîne de six carbones avec cinq hydroxyles et un aldéhyde terminal (forme ouverte simplifiée).",
    graph: {
      atoms: [
        { id: 1, symbol: "C", x: 0, y: 0 },
        { id: 2, symbol: "O", x: -0.4, y: 1.3 },
        { id: 3, symbol: "C", x: 1.3, y: -0.3 },
        { id: 4, symbol: "O", x: 2.1, y: 0.7 },
        { id: 5, symbol: "C", x: 1.9, y: -1.6 },
        { id: 6, symbol: "O", x: 3.2, y: -1.9 },
        { id: 7, symbol: "C", x: 1.2, y: -2.9 },
        { id: 8, symbol: "O", x: 1.8, y: -4.1 },
        { id: 9, symbol: "C", x: -0.3, y: -2.7 },
        { id: 10, symbol: "O", x: -1.0, y: -3.8 },
        { id: 11, symbol: "C", x: -0.8, y: -1.4 },
        { id: 12, symbol: "O", x: -2.1, y: -1.3 },
      ],
      bonds: [
        { a: 1, b: 2, order: 2 },
        { a: 1, b: 3, order: 1 },
        { a: 3, b: 4, order: 1 },
        { a: 3, b: 5, order: 1 },
        { a: 5, b: 6, order: 1 },
        { a: 5, b: 7, order: 1 },
        { a: 7, b: 8, order: 1 },
        { a: 7, b: 9, order: 1 },
        { a: 9, b: 10, order: 1 },
        { a: 9, b: 11, order: 1 },
        { a: 11, b: 12, order: 1 },
      ],
    },
  },
  {
    id: "cyclohexane",
    nameFr: "Cyclohexane",
    formulaFr: "C₆H₁₂",
    categoryFr: "aromatique",
    noteFr: "Cycle saturé à six carbones : aucun double liaison, aucun groupe fonctionnel.",
    graph: ring(Array.from({ length: 6 }, () => "C"), false),
  },
  {
    id: "acide-amine-chaine",
    nameFr: "Chaîne aminée simple (exemple)",
    formulaFr: "C₃H₉N",
    categoryFr: "acide-amine",
    noteFr: "Exemple d'assemblage : chaîne à trois carbones terminée par une amine primaire.",
    graph: chain(["N", "C", "C", "C"]),
  },
];

export function findStructureTemplate(id: string): StructureTemplate | null {
  return STRUCTURE_TEMPLATES.find((t) => t.id === id) ?? null;
}

/** Copie profonde d'un graphe (évite de partager la référence du catalogue). */
export function cloneGraph(graph: LabStructureGraph): LabStructureGraph {
  return {
    atoms: graph.atoms.map((a) => ({ ...a })),
    bonds: graph.bonds.map((b) => ({ ...b })),
  };
}
