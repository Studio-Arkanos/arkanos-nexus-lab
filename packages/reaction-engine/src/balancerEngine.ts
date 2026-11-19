import { molarMassFromCounts } from "@nexus-lab/chemistry";
import { fail, ok, type ChemicalElement, type Result } from "@nexus-lab/domain";
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";
import { parseChemicalEquation, sumElementCounts } from "./equationParser";
import { CURATED_REACTIONS } from "./reactionCatalog";
import type {
  BalancedSpecies,
  ConservationCheckRow,
  EquationBalanceInput,
  EquationBalanceOutput,
  ParsedEquationSpecies,
} from "./types";

export const EQUATION_BALANCER_ID = "equation-balancer";
export const EQUATION_BALANCER_VERSION = "1.0.0";

const MAX_SAFE_COEFF = 1_000_000n;

/** Masses atomiques IUPAC de repli pour l'usage autonome hors `apps/web`. */
const COMMON_ATOMIC_WEIGHTS: Record<string, number> = {
  H: 1.008,
  He: 4.0026,
  Li: 6.94,
  Be: 9.0122,
  B: 10.81,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  F: 18.998,
  Ne: 20.18,
  Na: 22.99,
  Mg: 24.305,
  Al: 26.982,
  Si: 28.085,
  P: 30.974,
  S: 32.06,
  Cl: 35.45,
  K: 39.098,
  Ca: 40.078,
  Cr: 51.996,
  Mn: 54.938,
  Fe: 55.845,
  Co: 58.933,
  Ni: 58.693,
  Cu: 63.546,
  Zn: 65.38,
  Br: 79.904,
  Ag: 107.87,
  I: 126.9,
  Ba: 137.33,
  Pb: 207.2,
};

interface Rational {
  n: bigint;
  d: bigint;
}

function absBig(a: bigint): bigint {
  return a < 0n ? -a : a;
}

function gcdBig(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

function lcmBig(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  return absBig((a / gcdBig(a, b)) * b);
}

function norm(n: bigint, d = 1n): Rational {
  if (d === 0n) throw new Error("Division par zéro rationnelle");
  if (n === 0n) return { n: 0n, d: 1n };
  const sign = d < 0n ? -1n : 1n;
  const g = gcdBig(n, d);
  return { n: (n * sign) / g, d: absBig(d) / g };
}

function subR(a: Rational, b: Rational): Rational {
  return norm(a.n * b.d - b.n * a.d, a.d * b.d);
}

function mulR(a: Rational, b: Rational): Rational {
  return norm(a.n * b.n, a.d * b.d);
}

function divR(a: Rational, b: Rational): Rational {
  return norm(a.n * b.d, a.d * b.n);
}

/**
 * Résout le noyau (Ax = 0) en arithmétique rationnelle exacte BigInt via RREF.
 */
function solveNullspaceOneDim(matrix: number[][], colLabels: string[]): Result<number[]> {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  if (rows === 0 || cols === 0) return fail("Matrice de conservation vide.");

  const rref: Rational[][] = matrix.map((row) => row.map((v) => norm(BigInt(v), 1n)));
  const pivotCols: number[] = [];
  let r = 0;

  for (let c = 0; c < cols && r < rows; c++) {
    let pivotRow = -1;
    for (let i = r; i < rows; i++) {
      if (rref[i]![c]!.n !== 0n) {
        pivotRow = i;
        break;
      }
    }
    if (pivotRow === -1) continue;

    if (pivotRow !== r) {
      const tmp = rref[r]!;
      rref[r] = rref[pivotRow]!;
      rref[pivotRow] = tmp;
    }

    const pivotVal = rref[r]![c]!;
    for (let j = c; j < cols; j++) {
      rref[r]![j] = divR(rref[r]![j]!, pivotVal);
    }

    for (let i = 0; i < rows; i++) {
      if (i === r) continue;
      const factor = rref[i]![c]!;
      if (factor.n === 0n) continue;
      for (let j = c; j < cols; j++) {
        rref[i]![j] = subR(rref[i]![j]!, mulR(factor, rref[r]![j]!));
      }
    }

    pivotCols.push(c);
    r++;
  }

  const pivotSet = new Set(pivotCols);
  const freeCols: number[] = [];
  for (let c = 0; c < cols; c++) {
    if (!pivotSet.has(c)) freeCols.push(c);
  }

  if (freeCols.length === 0) {
    return fail("Équation impossible à équilibrer : aucune combinaison non nulle ne conserve simultanément atomes et charges.");
  }
  if (freeCols.length > 1) {
    return fail(
      `Équation sous-déterminée (${freeCols.length} degrés de liberté) : plusieurs réactions indépendantes peuvent être combinées arbitrairement.`,
    );
  }

  const freeCol = freeCols[0]!;
  const vec: Rational[] = Array.from({ length: cols }, () => norm(0n, 1n));
  vec[freeCol] = norm(1n, 1n);

  for (let i = 0; i < pivotCols.length; i++) {
    const pCol = pivotCols[i]!;
    vec[pCol] = norm(-rref[i]![freeCol]!.n, rref[i]![freeCol]!.d);
  }

  if (vec[0]!.n < 0n) {
    for (let c = 0; c < cols; c++) {
      vec[c] = norm(-vec[c]!.n, vec[c]!.d);
    }
  }

  for (let c = 0; c < cols; c++) {
    const val = vec[c]!;
    if (val.n === 0n) {
      return fail(`L'espèce « ${colLabels[c]} » obtient un coefficient nul : son bilan est incompatible avec les autres espèces.`);
    }
    if (val.n < 0n) {
      return fail(
        `Coefficient négatif pour « ${colLabels[c]} » : vérifiez que cette espèce est du bon côté de l'équation (réactif vs produit).`,
      );
    }
  }

  let commonDen = 1n;
  for (const v of vec) commonDen = lcmBig(commonDen, v.d);
  const ints = vec.map((v) => (v.n * commonDen) / v.d);
  let commonGcd = ints[0]!;
  for (let i = 1; i < ints.length; i++) commonGcd = gcdBig(commonGcd, ints[i]!);

  const reduced = ints.map((x) => x / commonGcd);
  for (const x of reduced) {
    if (x > MAX_SAFE_COEFF) {
      return fail("Coefficients stœchiométriques hors plage raisonnable (> 1 000 000).");
    }
  }
  return ok(reduced.map((x) => Number(x)));
}

function formatSpeciesText(rawFormula: string, state: "s" | "l" | "g" | "aq" | null, coefficient: number): string {
  const prefix = coefficient === 1 ? "" : `${coefficient} `;
  const suffix = state ? `(${state})` : "";
  return `${prefix}${rawFormula}${suffix}`;
}

function computeSpeciesMolarMass(sp: ParsedEquationSpecies, elementsBySymbol?: Map<string, ChemicalElement>): number | null {
  if (sp.isElectron) return 0;
  if (elementsBySymbol && elementsBySymbol.size > 0) {
    const res = molarMassFromCounts(sp.counts, elementsBySymbol);
    if (res.ok) return res.value.value;
  }
  let total = 0;
  for (const [sym, n] of Object.entries(sp.counts)) {
    const w = COMMON_ATOMIC_WEIGHTS[sym];
    if (w === undefined) return null;
    total += w * n;
  }
  return Math.round((total + Number.EPSILON) * 1000) / 1000;
}

function findCuratedMatchId(reactants: BalancedSpecies[], products: BalancedSpecies[]): string | null {
  const rSet = reactants
    .map((s) => `${s.formula}:${s.state ?? ""}:${s.coefficient}`)
    .sort()
    .join("+");
  const pSet = products
    .map((s) => `${s.formula}:${s.state ?? ""}:${s.coefficient}`)
    .sort()
    .join("+");

  for (const item of CURATED_REACTIONS) {
    const parsed = parseChemicalEquation(item.balancedEquation);
    if (!parsed.ok) continue;
    const ir = parsed.value.reactants
      .map((s) => `${s.formula}:${s.state ?? ""}:${s.userCoefficient ?? 1}`)
      .sort()
      .join("+");
    const ip = parsed.value.products
      .map((s) => `${s.formula}:${s.state ?? ""}:${s.userCoefficient ?? 1}`)
      .sort()
      .join("+");
    if (ir === rSet && ip === pSet) return item.id;
  }
  return null;
}

export function balanceChemicalEquation(
  equation: string,
  elementsBySymbol?: Map<string, ChemicalElement>,
): Result<EquationBalanceOutput> {
  const parsedRes = parseChemicalEquation(equation);
  if (!parsedRes.ok) return parsedRes;
  const parsed = parsedRes.value;

  const allSpecies = [...parsed.reactants, ...parsed.products];
  const rCount = parsed.reactants.length;
  const labels = allSpecies.map((s) => (s.state ? `${s.rawFormula}(${s.state})` : s.rawFormula));

  const matrix: number[][] = [];
  for (const el of parsed.elements) {
    const row: number[] = [];
    for (let i = 0; i < parsed.reactants.length; i++) row.push(parsed.reactants[i]!.counts[el] ?? 0);
    for (let j = 0; j < parsed.products.length; j++) row.push(-(parsed.products[j]!.counts[el] ?? 0));
    matrix.push(row);
  }

  if (parsed.hasCharges) {
    const chargeRow: number[] = [];
    for (let i = 0; i < parsed.reactants.length; i++) chargeRow.push(parsed.reactants[i]!.charge);
    for (let j = 0; j < parsed.products.length; j++) chargeRow.push(-parsed.products[j]!.charge);
    matrix.push(chargeRow);
  }

  const solved = solveNullspaceOneDim(matrix, labels);
  if (!solved.ok) return solved;
  const coeffs = solved.value;

  const reactants: BalancedSpecies[] = parsed.reactants.map((sp, idx) => ({
    rawFormula: sp.rawFormula,
    formula: sp.formula,
    state: sp.state,
    coefficient: coeffs[idx]!,
    charge: sp.charge,
    counts: sp.counts,
    molarMassGPerMol: computeSpeciesMolarMass(sp, elementsBySymbol),
  }));

  const products: BalancedSpecies[] = parsed.products.map((sp, idx) => ({
    rawFormula: sp.rawFormula,
    formula: sp.formula,
    state: sp.state,
    coefficient: coeffs[rCount + idx]!,
    charge: sp.charge,
    counts: sp.counts,
    molarMassGPerMol: computeSpeciesMolarMass(sp, elementsBySymbol),
  }));

  const leftCounts = sumElementCounts(reactants);
  const rightCounts = sumElementCounts(products);
  const conservation: ConservationCheckRow[] = parsed.elements.map((el) => {
    const rTot = leftCounts[el] ?? 0;
    const pTot = rightCounts[el] ?? 0;
    return {
      target: el,
      kind: "element",
      reactantsTotal: rTot,
      productsTotal: pTot,
      conserved: rTot === pTot,
    };
  });

  if (parsed.hasCharges) {
    const leftCharge = reactants.reduce((acc, s) => acc + s.coefficient * s.charge, 0);
    const rightCharge = products.reduce((acc, s) => acc + s.coefficient * s.charge, 0);
    conservation.push({
      target: "Charge totale (q)",
      kind: "charge",
      reactantsTotal: leftCharge,
      productsTotal: rightCharge,
      conserved: leftCharge === rightCharge,
    });
  }

  if (conservation.some((c) => !c.conserved)) {
    return fail("Erreur interne : la vérification post-équilibrage a détecté une non-conservation.");
  }

  const balancedLeft = reactants.map((s) => formatSpeciesText(s.rawFormula, s.state, s.coefficient)).join(" + ");
  const balancedRight = products.map((s) => formatSpeciesText(s.rawFormula, s.state, s.coefficient)).join(" + ");
  const balancedEquation = `${balancedLeft} ${parsed.arrow} ${balancedRight}`;

  const curatedMatchId = findCuratedMatchId(reactants, products);

  const reactantMassTotalPerMolReaction = reactants.every((s) => s.molarMassGPerMol !== null)
    ? Number(reactants.reduce((acc, s) => acc + s.coefficient * (s.molarMassGPerMol ?? 0), 0).toFixed(3))
    : null;
  const productMassTotalPerMolReaction = products.every((s) => s.molarMassGPerMol !== null)
    ? Number(products.reduce((acc, s) => acc + s.coefficient * (s.molarMassGPerMol ?? 0), 0).toFixed(3))
    : null;

  const steps: string[] = [
    `1. Identification des espèces : ${reactants.length} réactif(s) et ${products.length} produit(s).`,
    `2. Construction de la matrice de conservation (${parsed.elements.length} élément(s)${
      parsed.hasCharges ? " + conservation de la charge" : ""
    }).`,
    `3. Résolution exacte du système homogène Ax = 0 en arithmétique rationnelle BigInt (sans arrondi flottant).`,
    `4. Normalisation aux plus petits entiers positifs : [${coeffs.join(", ")}].`,
    `5. Vérification indépendante : ${conservation
      .map((c) => `${c.target} (${c.reactantsTotal} = ${c.productsTotal})`)
      .join(" ; ")}.`,
  ];

  return ok({
    inputEquation: equation.trim(),
    balancedEquation,
    arrow: parsed.arrow,
    reactants,
    products,
    conservation,
    steps,
    classification: curatedMatchId ? "curated_reference" : "mathematically_balanced",
    curatedMatchId,
    reactantMassTotalPerMolReaction,
    productMassTotalPerMolReaction,
    thermodynamicPlausibilityEvaluated: false,
    safetyNotice:
      "L'équilibrage mathématique vérifie uniquement la conservation des atomes et des charges. Il ne prouve pas la faisabilité expérimentale ni la spontanéité thermodynamique, et ne fournit aucune consigne opératoire.",
  });
}

export function createEquationBalancerEngine(
  elementsBySymbol?: Map<string, ChemicalElement>,
): ScientificEngine<EquationBalanceInput, EquationBalanceOutput> {
  const spec = {
    id: EQUATION_BALANCER_ID,
    version: EQUATION_BALANCER_VERSION,
    modelLevel: "L1" as const,
  };
  const assumptions = [
    "Conservation exacte de chaque élément chimique et de la charge électrique globale.",
    "Coefficients réduits aux plus petits entiers strictement positifs via algèbre rationnelle BigInt.",
    "Masses molaires stœchiométriques issues des masses atomiques conventionnelles IUPAC (L1).",
  ];
  const limitations = [
    "Vérifie uniquement la conservation algébrique des éléments et de la charge électrique.",
    "N'évalue ni la thermodynamique (ΔG°, équilibre), ni la cinétique, ni la faisabilité expérimentale.",
    "Bloque par conception toute requête de protocole, synthèse ou substance dangereuse réglementée.",
  ];

  return {
    id: spec.id,
    version: spec.version,
    name: "Équilibreur matriciel exact (BigInt)",
    modelLevel: spec.modelLevel,
    capabilities: ["equation-balancing", "element-charge-conservation", "stoichiometry-mass-balance", "safety-guard"],
    async isAvailable() {
      return typeof BigInt === "function";
    },
    validateInput(input: unknown): ValidationResult {
      if (!input || typeof input !== "object" || typeof (input as EquationBalanceInput).equation !== "string") {
        return { valid: false, issues: [{ code: "BAD_INPUT", message: "Entrée attendue : { equation: string }.", severity: "error" }] };
      }
      const parsed = parseChemicalEquation((input as EquationBalanceInput).equation);
      if (!parsed.ok) {
        return { valid: false, issues: [{ code: "EQUATION_INVALID", message: parsed.error, severity: "error" }] };
      }
      return { valid: true, issues: [] };
    },
    async run(input: EquationBalanceInput, context?: EngineContext): Promise<EngineResult<EquationBalanceOutput>> {
      const started = Date.now();
      const meta = await startMetadata({
        engine: spec,
        method: "rref-bigint-nullspace-v1 : résolution exacte de Ax = 0 sur Q(BigInt)",
        input: { equation: typeof input?.equation === "string" ? input.equation.trim() : "" },
        units: { coefficients: "1", molarMass: "g/mol", charge: "e" },
        assumptions,
        limitations,
        warnings: ["Équilibrage mathématique ≠ faisabilité thermodynamique ou expérimentale."],
        now: context?.now,
      });

      if (context?.signal?.aborted) {
        return { ok: false, error: "Calcul annulé.", unsupported: false, metadata: finishMetadata(meta, "cancelled", started) };
      }

      const eqStr = typeof input?.equation === "string" ? input.equation : "";
      const res = balanceChemicalEquation(eqStr, elementsBySymbol);
      if (!res.ok) {
        return {
          ok: false,
          error: res.error,
          unsupported: Boolean(res.unsupported),
          metadata: finishMetadata(meta, res.unsupported ? "unsupported" : "error", started),
        };
      }

      return { ok: true, value: res.value, metadata: finishMetadata(meta, "completed", started) };
    },
  };
}

export const equationBalancerEngine = createEquationBalancerEngine();
