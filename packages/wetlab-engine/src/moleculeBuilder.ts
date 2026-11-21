/**
 * Atelier de synthèse : construction et analyse d'une molécule à partir des atomes assemblés.
 *
 * Le module travaille **uniquement sur une formule brute** (composition élémentaire). Il ne
 * prétend pas connaître la connectivité : les familles sont attribuées par correspondance exacte
 * avec la bibliothèque embarquée, sinon par une heuristique de composition clairement signalée.
 *
 * Toutes les grandeurs sont calculées :
 * - masse molaire : Σ (n_i × A_i), masses atomiques conventionnelles du jeu d'éléments ;
 * - composition massique : 100 × (n_i × A_i) / M ;
 * - degré d'insaturation (RDBE) : C + 1 − H/2 + N/2 − X/2 (halogènes) ;
 * - cohérence de valence : comparaison à la formule saturée acyclique C_c H_(2c+2+n−x)…
 */
import type { LabFamilyMatch, LabMetric, LabMoleculeDraft } from "./types";
import { MOLECULE_FAMILIES } from "./types";

/** Ordre de la notation de Hill : C, H, puis ordre alphabétique des symboles. */
export function hillFormula(atoms: Record<string, number>): string {
  const symbols = Object.keys(atoms).filter((s) => (atoms[s] ?? 0) > 0);
  const order: string[] = [];
  if (symbols.includes("C")) order.push("C");
  if (symbols.includes("H")) order.push("H");
  for (const s of symbols.filter((x) => x !== "C" && x !== "H").sort((a, b) => a.localeCompare(b))) order.push(s);
  return order
    .map((s) => {
      const n = atoms[s] ?? 0;
      return n === 1 ? s : `${s}${n}`;
    })
    .join("");
}

/** Composition massique en pourcentage, arrondie à 2 décimales. */
export function massComposition(
  atoms: Record<string, number>,
  weights: Record<string, number>,
): { total: number | null; contributions: Array<{ symbol: string; count: number; subtotal: number; percent: number }> } {
  const rows: Array<{ symbol: string; count: number; subtotal: number; percent: number }> = [];
  let total = 0;
  let missing = false;
  for (const [symbol, count] of Object.entries(atoms)) {
    if (count <= 0) continue;
    const w = weights[symbol];
    if (typeof w !== "number" || !Number.isFinite(w)) {
      missing = true;
      continue;
    }
    const subtotal = count * w;
    total += subtotal;
    rows.push({ symbol, count, subtotal, percent: 0 });
  }
  if (missing || total <= 0) return { total: null, contributions: rows.map((r) => ({ ...r, percent: 0 })) };
  for (const r of rows) r.percent = Math.round((r.subtotal / total) * 10_000) / 100;
  return { total: Math.round(total * 1000) / 1000, contributions: rows };
}

/** Degré d'insaturation (équivalents de doubles liaisons / cycles). */
export function degreeOfUnsaturation(atoms: Record<string, number>): number | null {
  const c = atoms.C ?? 0;
  const h = atoms.H ?? 0;
  const n = atoms.N ?? 0;
  const halogens = (atoms.F ?? 0) + (atoms.Cl ?? 0) + (atoms.Br ?? 0) + (atoms.I ?? 0);
  if (c === 0) return null;
  const rdbe = c + 1 - h / 2 + n / 2 - halogens / 2;
  return Math.round(rdbe * 100) / 100;
}

/** Maximum d'hydrogènes pour une formule saturée acyclique (règle de l'octet, C tétravalent). */
export function maximumHydrogens(atoms: Record<string, number>): number | null {
  const c = atoms.C ?? 0;
  if (c === 0) return null;
  const n = atoms.N ?? 0;
  const halogens = (atoms.F ?? 0) + (atoms.Cl ?? 0) + (atoms.Br ?? 0) + (atoms.I ?? 0);
  return 2 * c + 2 + n - halogens;
}

interface KnownCompound {
  formula: string;
  nameFr: string;
  familyId: string;
  noteFr: string;
}

/**
 * Composés de référence dont la formule brute suffit à identifier la famille (bibliothèque
 * embarquée `scientific-data/reference-compounds`, 30 fiches sourcées PubChem).
 */
const KNOWN_COMPOUNDS: readonly KnownCompound[] = [
  { formula: "H2O", nameFr: "Eau", familyId: "sels-ioniques", noteFr: "Molécule polaire, solvant de référence." },
  { formula: "CH4", nameFr: "Méthane", familyId: "aromatiques", noteFr: "Alcane le plus simple." },
  { formula: "CH4O", nameFr: "Méthanol", familyId: "alcools", noteFr: "Alcool primaire à un carbone." },
  { formula: "C2H6O", nameFr: "Éthanol", familyId: "alcools", noteFr: "Alcool primaire à deux carbones." },
  { formula: "C2H4O2", nameFr: "Acide acétique", familyId: "acides-carboxyliques", noteFr: "Acide carboxylique à deux carbones." },
  { formula: "C3H6O", nameFr: "Acétone", familyId: "alcools", noteFr: "Cétone la plus simple (groupe C=O)." },
  { formula: "C3H8O", nameFr: "Propan-1-ol", familyId: "alcools", noteFr: "Alcool primaire à trois carbones." },
  { formula: "C3H8O3", nameFr: "Glycérol", familyId: "alcools", noteFr: "Triol : trois groupes –OH." },
  { formula: "C4H8O2", nameFr: "Acétate d'éthyle", familyId: "acides-carboxyliques", noteFr: "Ester à odeur fruitée." },
  { formula: "C6H6", nameFr: "Benzène", familyId: "aromatiques", noteFr: "Cycle aromatique à six électrons π." },
  { formula: "C6H8O7", nameFr: "Acide citrique", familyId: "acides-carboxyliques", noteFr: "Triacide carboxylique." },
  { formula: "C6H8O6", nameFr: "Acide ascorbique", familyId: "acides-carboxyliques", noteFr: "Vitamine C, réducteur." },
  { formula: "C6H12O6", nameFr: "Glucose", familyId: "alcools", noteFr: "Ose à six carbones, polyol." },
  { formula: "C8H10N4O2", nameFr: "Caféine", familyId: "amines", noteFr: "Base xanthique azotée." },
  { formula: "CH5N", nameFr: "Méthylamine", familyId: "amines", noteFr: "Amine primaire la plus simple." },
  { formula: "C2H5NO2", nameFr: "Glycine", familyId: "amines", noteFr: "Acide aminé : amine + acide carboxylique." },
  { formula: "CH4N2O", nameFr: "Urée", familyId: "amines", noteFr: "Amide/urée, deux azotes." },
];

/** Structures graphiques minimales pour les composés connus (atomes + liaisons, coordonnées 2D). */
export interface MiniStructure {
  atoms: Array<{ symbol: string; x: number; y: number }>;
  bonds: Array<{ a: number; b: number; order: 1 | 2 | 3 }>;
}

/**
 * Détecte la famille d'une formule : correspondance exacte d'abord, heuristique de composition
 * ensuite (explicitement signalée comme non topologique).
 */
export function detectFamilies(atoms: Record<string, number>): LabFamilyMatch[] {
  const formula = hillFormula(atoms);
  const known = KNOWN_COMPOUNDS.find((c) => c.formula === formula);
  const out: LabFamilyMatch[] = [];
  const push = (familyId: string, reasonFr: string) => {
    const fam = MOLECULE_FAMILIES.find((f) => f.id === familyId);
    if (!fam) return;
    out.push({
      familyId: fam.id,
      nameFr: fam.nameFr,
      color: fam.color,
      reasonFr,
      functionalGroups: [...fam.functionalGroups],
    });
  };

  if (known) {
    push(known.familyId, `Correspondance exacte avec la fiche embarquée « ${known.nameFr} » : ${known.noteFr}`);
    return out;
  }

  const c = atoms.C ?? 0;
  const h = atoms.H ?? 0;
  const o = atoms.O ?? 0;
  const n = atoms.N ?? 0;

  if (c > 0 && o >= 2 && h >= 1) {
    push("acides-carboxyliques", "Présence de carbone, d'oxygène (≥ 2) et d'hydrogène : motif compatible avec un groupe –COOH (déduction de composition, sans connectivité).");
  }
  if (c > 0 && o >= 1 && o < 2 && h >= 2) {
    push("alcools", "Carbone + oxygène + hydrogène : motif compatible avec un alcool ou un éther (déduction de composition).");
  }
  if (n > 0 && c >= 0) {
    push("amines", "Présence d'azote : motif compatible avec une amine, un amide ou un hétérocycle azoté (déduction de composition).");
  }
  if (out.length === 0 && c > 0) {
    push("aromatiques", "Formule hydrocarbonée sans hétéroatome : squelette carboné (aromatique seulement si le degré d'insaturation est cohérent avec un cycle).");
  }
  if (out.length === 0) {
    push("sels-ioniques", "Formule sans carbone : assemblage ionique ou minéral, hors des familles organiques usuelles.");
  }
  return out;
}

/** Code d'identification déterministe du composé créé (aucun aléatoire). */
export function compoundCode(atoms: Record<string, number>): string {
  const formula = hillFormula(atoms);
  let hash = 0;
  for (let i = 0; i < formula.length; i++) {
    hash = (hash * 31 + formula.charCodeAt(i)) % 100_000;
  }
  return `NX-${hash.toString().padStart(5, "0")}`;
}

export interface BuildMoleculeInput {
  atoms: Record<string, number>;
  /** Masses atomiques conventionnelles (g/mol) indexées par symbole. */
  atomicWeights: Record<string, number>;
  /** Symboles autorisés (les 118 éléments du tableau périodique). */
  knownSymbols?: readonly string[];
  /** Nom libre proposé par l'utilisateur. */
  nameHint?: string;
}

/**
 * Construit le composé : formule, masse molaire, composition, familles, propriétés et alertes.
 * Aucune valeur n'est inventée : si une masse atomique manque, la masse molaire vaut `null`.
 */
export function buildMolecule(input: BuildMoleculeInput): LabMoleculeDraft {
  const warningsFr: string[] = [];
  const atoms: Record<string, number> = {};
  for (const [symbol, count] of Object.entries(input.atoms)) {
    const n = Math.round(count);
    if (!Number.isFinite(n) || n <= 0) continue;
    if (input.knownSymbols && !input.knownSymbols.includes(symbol)) {
      warningsFr.push(`Le symbole « ${symbol} » n'appartient pas au tableau périodique embarqué : il est ignoré.`);
      continue;
    }
    if (n > 99) {
      warningsFr.push(`Le nombre d'atomes de ${symbol} est limité à 99 par composé dans l'atelier.`);
      atoms[symbol] = 99;
    } else {
      atoms[symbol] = n;
    }
  }

  const formula = hillFormula(atoms);
  const mass = massComposition(atoms, input.atomicWeights);
  if (mass.total === null && Object.keys(atoms).length > 0) {
    warningsFr.push(
      "Masse atomique standard indisponible pour au moins un élément : la masse molaire n'est pas calculée (aucune estimation).",
    );
  }

  const families = Object.keys(atoms).length > 0 ? detectFamilies(atoms) : [];
  const known = KNOWN_COMPOUNDS.find((c) => c.formula === formula);
  const rdbe = degreeOfUnsaturation(atoms);
  const maxH = maximumHydrogens(atoms);
  const h = atoms.H ?? 0;

  if (maxH !== null && h > maxH) {
    warningsFr.push(
      `Formule impossible par excès d'hydrogène : ${h} H pour un maximum de ${maxH} H (règle de l'octet, carbone tétravalent).`,
    );
  }

  const properties: LabMetric[] = [];
  properties.push({
    labelFr: "Masse molaire",
    value: mass.total ?? "indisponible",
    unit: "g/mol",
    status: mass.total === null ? "unknown" : "computed",
    noteFr: "Σ (n_i × masse atomique conventionnelle), masses du jeu d'éléments embarqué.",
  });
  const heavy = Object.entries(atoms).filter(([s]) => s !== "H");
  properties.push({
    labelFr: "Atomes lourds (hors H)",
    value: heavy.reduce((sum, [, n]) => sum + n, 0),
    unit: "atomes",
    status: "computed",
  });
  properties.push({
    labelFr: "Degré d'insaturation (RDBE)",
    value: rdbe ?? "indisponible",
    unit: "équiv.",
    status: rdbe === null ? "unknown" : "computed",
    noteFr: "RDBE = C + 1 − H/2 + N/2 − X/2 : nombre de doubles liaisons et de cycles cumulés.",
  });
  if (mass.total !== null && mass.total > 0) {
    const dominant = [...mass.contributions].sort((a, b) => b.percent - a.percent)[0];
    if (dominant) {
      properties.push({
        labelFr: `Élément majoritaire (${dominant.symbol})`,
        value: dominant.percent,
        unit: "% massique",
        status: "computed",
      });
    }
  }
  if (atoms.C && mass.total !== null && mass.total > 0) {
    properties.push({
      labelFr: "Fraction massique de carbone",
      value: Math.round(((atoms.C * (input.atomicWeights.C ?? 0)) / mass.total) * 10_000) / 100,
      unit: "%",
      status: "computed",
    });
  }
  if (families.length > 0) {
    properties.push({
      labelFr: "Famille détectée",
      value: families[0]?.nameFr ?? "—",
      unit: "",
      status: "computed",
      noteFr: families[0]?.reasonFr,
    });
  }

  if (Object.keys(atoms).length === 0) {
    warningsFr.push("Aucun atome assemblé : ajoutez au moins un atome pour créer un composé.");
  }

  const proposedNameFr = known?.nameFr ?? (Object.keys(atoms).length > 0 ? `Composé ${compoundCode(atoms)}` : "—");

  return {
    composition: atoms,
    formula,
    molarMassGPerMol: mass.total,
    families,
    proposedNameFr: input.nameHint?.trim() ? input.nameHint.trim() : proposedNameFr,
    compoundCode: compoundCode(atoms),
    properties,
    warningsFr,
  };
}

/**
 * Structure de dessin pour l'animation : les composés connus disposent d'un motif explicite,
 * les autres sont représentés par un motif générique dérivé de la famille (jamais une géométrie
 * prétendument exacte).
 */
export function moleculeSchematic(atoms: Record<string, number>, familyId: string | undefined): MiniStructure {
  const formula = hillFormula(atoms);
  const known = KNOWN_COMPOUNDS.find((c) => c.formula === formula);
  if (known) {
    switch (formula) {
      case "H2O":
        return { atoms: [{ symbol: "O", x: 0, y: 0 }, { symbol: "H", x: -0.75, y: 0.6 }, { symbol: "H", x: 0.75, y: 0.6 }], bonds: [{ a: 1, b: 2, order: 1 }, { a: 1, b: 3, order: 1 }] };
      case "CO2":
      case "O2":
      case "N2":
        return { atoms: [{ symbol: formula === "CO2" ? "C" : formula.slice(0, 1), x: 0, y: 0 }], bonds: [] };
      case "CH4":
        return {
          atoms: [
            { symbol: "C", x: 0, y: 0 },
            { symbol: "H", x: -0.8, y: -0.5 },
            { symbol: "H", x: 0.8, y: -0.5 },
            { symbol: "H", x: 0, y: 0.9 },
            { symbol: "H", x: 0, y: -0.95 },
          ],
          bonds: [1, 2, 3, 4, 5].slice(1).map((b) => ({ a: 1, b, order: 1 as const })),
        };
      case "CH4O":
        return {
          atoms: [
            { symbol: "C", x: -0.8, y: 0 },
            { symbol: "O", x: 0.6, y: 0 },
            { symbol: "H", x: 1.2, y: 0.7 },
          ],
          bonds: [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 1 }],
        };
      case "C2H6O":
        return {
          atoms: [
            { symbol: "C", x: -1.4, y: 0 },
            { symbol: "C", x: 0, y: 0.5 },
            { symbol: "O", x: 1.3, y: -0.2 },
            { symbol: "H", x: 1.9, y: 0.5 },
          ],
          bonds: [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 1 }, { a: 3, b: 4, order: 1 }],
        };
      case "C2H4O2":
        return {
          atoms: [
            { symbol: "C", x: -1.2, y: 0 },
            { symbol: "C", x: 0.2, y: 0 },
            { symbol: "O", x: 1.1, y: 0.75 },
            { symbol: "O", x: 0.2, y: -1.0 },
          ],
          bonds: [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 2 }, { a: 2, b: 4, order: 1 }],
        };
      case "C6H6":
        return {
          atoms: Array.from({ length: 6 }, (_, i) => ({
            symbol: "C",
            x: Math.cos((i * Math.PI) / 3),
            y: Math.sin((i * Math.PI) / 3),
          })),
          bonds: Array.from({ length: 6 }, (_, i) => ({
            a: i + 1,
            b: ((i + 1) % 6) + 1,
            order: (i % 2 === 0 ? 2 : 1) as 1 | 2,
          })),
        };
      default:
        break;
    }
  }
  if (familyId === "amines") {
    return {
      atoms: [
        { symbol: "C", x: -1.0, y: 0 },
        { symbol: "N", x: 0.3, y: 0.3 },
        { symbol: "H", x: 0.9, y: 1.0 },
        { symbol: "H", x: -0.2, y: 1.1 },
      ],
      bonds: [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 1 }, { a: 2, b: 4, order: 1 }],
    };
  }
  if (familyId === "acides-carboxyliques") {
    return {
      atoms: [
        { symbol: "C", x: -0.9, y: 0 },
        { symbol: "C", x: 0.4, y: 0 },
        { symbol: "O", x: 1.3, y: 0.8 },
        { symbol: "O", x: 0.4, y: -1.0 },
      ],
      bonds: [{ a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 2 }, { a: 2, b: 4, order: 1 }],
    };
  }
  // Motif générique : chaîne des atomes lourds + hydrogènes terminaux (explicitement schématique).
  const heavy = Object.entries(atoms).filter(([s]) => s !== "H" && (atoms[s] ?? 0) > 0).flatMap(([s, n]) => Array.from({ length: Math.min(n, 8) }, () => s));
  const nodes = heavy.length > 0 ? heavy : ["C"];
  return {
    atoms: nodes.map((symbol, i) => ({ symbol, x: i * 1.2 - (nodes.length - 1) * 0.6, y: 0 })),
    bonds: nodes.slice(1).map((_, i) => ({ a: i + 1, b: i + 2, order: 1 as const })),
  };
}
