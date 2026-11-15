import { formatHillFormula, parseFormula, type ElementCounts } from "@nexus-lab/chemistry";
import { fail, ok, type Result } from "@nexus-lab/domain";
import { checkReactionSafety } from "./safety";
import type { ParsedEquation, ParsedEquationSpecies, ReactionArrow } from "./types";

const MAX_EQUATION_CHARS = 500;
const MAX_SPECIES_COUNT = 12;

function splitSides(raw: string): Result<{ arrow: ReactionArrow; left: string; right: string }> {
  const clean = raw.trim();
  if (!clean) return fail("Équation vide.");
  if (clean.length > MAX_EQUATION_CHARS) {
    return fail(`Équation trop longue (${MAX_EQUATION_CHARS} caractères maximum).`);
  }

  let arrow: ReactionArrow | null = null;
  let match: RegExpMatchArray | null = null;
  if ((match = clean.match(/<->|<=>|⇌|⇄/))) {
    arrow = "<->";
  } else if ((match = clean.match(/->|=>|→/))) {
    arrow = "->";
  } else if ((match = clean.match(/=/))) {
    arrow = "=";
  }

  if (!arrow || !match || match.index === undefined) {
    return fail("Séparateur réactifs/produits manquant : utilisez « -> », « → », « <-> » ou « = ».");
  }

  const left = clean.slice(0, match.index).trim();
  const right = clean.slice(match.index + match[0].length).trim();

  if (/(?:->|=>|→|<->|<=>|⇌|⇄|=)/.test(right)) {
    return fail("L'équation ne doit comporter qu'une seule flèche ou signe « = ».");
  }
  if (!left || !right) {
    return fail("Les deux membres (réactifs et produits) doivent contenir au moins une espèce.");
  }
  return ok({ arrow, left, right });
}

/**
 * Découpe un membre par les « + » séparateurs d'espèces SANS couper une charge comme « Fe 3+ » ou « Fe^3+ ».
 */
function splitSpeciesTokens(side: string): string[] {
  // Un '+' suivi d'un espace et d'une autre espèce (ou entre espaces ' + ') sépare les espèces.
  // Un '+' collé à la fin d'une espèce comme 'H+' ou 'Cu^2+' ou 'Fe 3+' fait partie de la charge.
  return side
    .split(/\s+\+\s+|\+(?=\s*[A-Z(\[e0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseSpeciesToken(token: string): Result<ParsedEquationSpecies> {
  let work = token.trim();
  if (!work) return fail("Espèce chimique vide.");

  // Coefficient stœchiométrique éventuel en tête (ex. "2 H2O" ou "2H2O")
  let userCoefficient: number | null = null;
  const coefMatch = work.match(/^(\d+)\s*([A-Za-z(\[].*)$/);
  if (coefMatch) {
    userCoefficient = Number(coefMatch[1]);
    if (!Number.isFinite(userCoefficient) || userCoefficient <= 0) {
      return fail(`Coefficient invalide dans « ${token} ».`);
    }
    work = coefMatch[2]!.trim();
  }

  // État physique éventuel en fin : (s), (l), (g), (aq)
  let state: "s" | "l" | "g" | "aq" | null = null;
  const stateMatch = work.match(/\s*\((s|l|g|aq)\)\s*$/);
  if (stateMatch) {
    state = stateMatch[1] as "s" | "l" | "g" | "aq";
    work = work.slice(0, work.length - stateMatch[0].length).trim();
  }

  // Cas particulier de l'électron e- / e^-
  if (/^e(?:\^?1?-|\^-\s*)$/i.test(work) || work === "e-") {
    return ok({
      rawFormula: "e-",
      formula: "e-",
      state: null,
      userCoefficient,
      counts: {},
      charge: -1,
      isElectron: true,
    });
  }

  const parsed = parseFormula(work);
  if (!parsed.ok) {
    return fail(`Espèce « ${work} » invalide : ${parsed.error}`);
  }

  return ok({
    rawFormula: work,
    formula: formatHillFormula(parsed.value.counts, parsed.value.charge),
    state,
    userCoefficient,
    counts: parsed.value.counts,
    charge: parsed.value.charge,
    isElectron: false,
  });
}

export function parseChemicalEquation(raw: string): Result<ParsedEquation> {
  const safety = checkReactionSafety(raw);
  if (!safety.ok) return safety;

  const sides = splitSides(raw);
  if (!sides.ok) return sides;

  const leftTokens = splitSpeciesTokens(sides.value.left);
  const rightTokens = splitSpeciesTokens(sides.value.right);

  if (leftTokens.length === 0 || rightTokens.length === 0) {
    return fail("Les deux membres doivent comporter au moins une espèce.");
  }
  if (leftTokens.length + rightTokens.length > MAX_SPECIES_COUNT) {
    return fail(`Nombre maximal d'espèces dépassé (${MAX_SPECIES_COUNT} maximum).`);
  }

  const reactants: ParsedEquationSpecies[] = [];
  for (const tok of leftTokens) {
    const sp = parseSpeciesToken(tok);
    if (!sp.ok) return sp;
    reactants.push(sp.value);
  }

  const products: ParsedEquationSpecies[] = [];
  for (const tok of rightTokens) {
    const sp = parseSpeciesToken(tok);
    if (!sp.ok) return sp;
    products.push(sp.value);
  }

  // Vérifier qu'une même espèce (formule exacte + état) n'apparaît pas en double sur un même côté
  const seenLeft = new Set<string>();
  for (const r of reactants) {
    const k = `${r.formula}|${r.state ?? ""}`;
    if (seenLeft.has(k)) return fail(`Espèce dupliquée côté réactifs : ${r.rawFormula}.`);
    seenLeft.add(k);
  }
  const seenRight = new Set<string>();
  for (const p of products) {
    const k = `${p.formula}|${p.state ?? ""}`;
    if (seenRight.has(k)) return fail(`Espèce dupliquée côté produits : ${p.rawFormula}.`);
    seenRight.add(k);
  }

  const elementSet = new Set<string>();
  let hasCharges = false;
  let userProvidedCoefficients = false;

  for (const sp of [...reactants, ...products]) {
    for (const sym of Object.keys(sp.counts)) elementSet.add(sym);
    if (sp.charge !== 0) hasCharges = true;
    if (sp.userCoefficient !== null) userProvidedCoefficients = true;
  }

  // Vérifier que les mêmes éléments apparaissent des deux côtés
  const leftElems = new Set<string>();
  const rightElems = new Set<string>();
  for (const r of reactants) for (const el of Object.keys(r.counts)) leftElems.add(el);
  for (const p of products) for (const el of Object.keys(p.counts)) rightElems.add(el);

  for (const el of leftElems) {
    if (!rightElems.has(el)) {
      return fail(`L'élément « ${el} » est présent côté réactifs mais absent côté produits : conservation impossible.`);
    }
  }
  for (const el of rightElems) {
    if (!leftElems.has(el)) {
      return fail(`L'élément « ${el} » est présent côté produits mais absent côté réactifs : conservation impossible.`);
    }
  }

  return ok({
    raw,
    arrow: sides.value.arrow,
    reactants,
    products,
    elements: [...elementSet].sort(),
    hasCharges,
    userProvidedCoefficients,
  });
}

export function sumElementCounts(species: Array<{ counts: ElementCounts; coefficient: number }>): ElementCounts {
  const out: ElementCounts = {};
  for (const s of species) {
    for (const [el, n] of Object.entries(s.counts)) {
      out[el] = (out[el] ?? 0) + n * s.coefficient;
    }
  }
  return out;
}
