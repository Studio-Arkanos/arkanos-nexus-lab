/**
 * Analyse et formatage de formules brutes (notation Hill ou usuelle).
 * Pris en charge : symboles d'éléments, indices entiers, parenthèses imbriquées,
 * crochets, point médian d'hydratation (ex. CuSO4·5H2O), charge finale (+, -, 2+, 3-).
 * Non pris en charge : isotopes entre crochets, formules structurales.
 */
import { fail, ok, type Result } from "@nexus-lab/domain";

export type ElementCounts = Record<string, number>;

export interface ParsedFormula {
  counts: ElementCounts;
  charge: number;
}

const SYMBOL_RE = /^[A-Z][a-z]?/;

export function parseFormula(input: string): Result<ParsedFormula> {
  const raw = input.trim();
  if (!raw) return fail("Formule vide.");

  let charge = 0;
  let body = raw;
  const sep = body.match(/(?:\^|\s+)(\d*)([+-])$/);
  if (sep) {
    const n = sep[1] ? Number(sep[1]) : 1;
    charge = sep[2] === "+" ? n : -n;
    body = body.slice(0, body.length - sep[0].length);
  } else {
    const pubchem = body.match(/([+-])(\d+)$/);
    if (pubchem) {
      const n = Number(pubchem[2]);
      charge = pubchem[1] === "+" ? n : -n;
      body = body.slice(0, body.length - pubchem[0].length);
    } else if (/\d[+-]$/.test(body)) {
      return fail(
        "Charge ambiguë : séparez la charge par un espace ou « ^ » (ex. « NH4 + », « Fe 3+ », « SO4 2- ») ou utilisez la convention PubChem (ex. « H4N+ », « Fe+3 »).",
      );
    } else {
      const bare = body.match(/([+-])$/);
      if (bare) {
        charge = bare[1] === "+" ? 1 : -1;
        body = body.slice(0, -1);
      }
    }
  }
  body = body.replace(/\s+/g, "");
  if (!body) return fail("Formule vide.");

  const parts = body.split(/[·.•]/);
  const total: ElementCounts = {};
  for (const part of parts) {
    const m = part.match(/^(\d+)(.*)$/);
    const multiplier = m ? Number(m[1]) : 1;
    const segment = m ? m[2] ?? "" : part;
    if (!segment) return fail(`Segment vide dans « ${raw} ».`);
    const res = parseSegment(segment);
    if (!res.ok) return res;
    for (const [sym, n] of Object.entries(res.value)) {
      total[sym] = (total[sym] ?? 0) + n * multiplier;
    }
  }
  if (Object.keys(total).length === 0) return fail("Aucun élément reconnu.");
  return ok({ counts: total, charge });
}

function parseSegment(segment: string): Result<ElementCounts> {
  const stack: ElementCounts[] = [{}];
  let i = 0;
  const openers = "([{";
  const closers = ")]}";
  while (i < segment.length) {
    const ch = segment[i] as string;
    if (openers.includes(ch)) {
      stack.push({});
      i++;
      continue;
    }
    if (closers.includes(ch)) {
      if (stack.length === 1) return fail(`Parenthèse fermante inattendue à la position ${i + 1}.`);
      i++;
      const numMatch = segment.slice(i).match(/^\d+/);
      const mult = numMatch ? Number(numMatch[0]) : 1;
      if (numMatch) i += numMatch[0].length;
      const group = stack.pop() as ElementCounts;
      const top = stack[stack.length - 1] as ElementCounts;
      for (const [sym, n] of Object.entries(group)) top[sym] = (top[sym] ?? 0) + n * mult;
      continue;
    }
    const symMatch = segment.slice(i).match(SYMBOL_RE);
    if (!symMatch) return fail(`Caractère inattendu « ${ch} » à la position ${i + 1}.`);
    const sym = symMatch[0];
    i += sym.length;
    const numMatch = segment.slice(i).match(/^\d+/);
    const count = numMatch ? Number(numMatch[0]) : 1;
    if (numMatch) i += numMatch[0].length;
    if (count === 0) return fail(`Indice nul pour ${sym}.`);
    const top = stack[stack.length - 1] as ElementCounts;
    top[sym] = (top[sym] ?? 0) + count;
  }
  if (stack.length !== 1) return fail("Parenthèse non fermée.");
  return ok(stack[0] as ElementCounts);
}

/** Convertit "C9H8O4" en segments pour affichage avec indices (<sub>). */
export function formulaSegments(formula: string): Array<{ text: string; kind: "sym" | "sub" | "sup" | "txt" }> {
  const out: Array<{ text: string; kind: "sym" | "sub" | "sup" | "txt" }> = [];
  const re = /([A-Z][a-z]?)(\d*)|([()\[\]·.])|\^?(\d+)([+-])$|([+-])$|(\d+)/g;
  let m: RegExpExecArray | null;
  let last = 0;
  while ((m = re.exec(formula))) {
    if (m.index > last) out.push({ text: formula.slice(last, m.index), kind: "txt" });
    if (m[1]) {
      out.push({ text: m[1], kind: "sym" });
      if (m[2]) out.push({ text: m[2], kind: "sub" });
    } else if (m[3]) {
      out.push({ text: m[3], kind: "txt" });
    } else if (m[4] && m[5]) {
      out.push({ text: m[4] + m[5], kind: "sup" });
    } else if (m[6]) {
      out.push({ text: m[6], kind: "sup" });
    } else if (m[7]) {
      out.push({ text: m[7], kind: "sub" });
    }
    last = re.lastIndex;
  }
  if (last < formula.length) out.push({ text: formula.slice(last), kind: "txt" });
  return out;
}

/** Nombre total d'atomes d'une formule analysée. */
export function atomCount(counts: ElementCounts): number {
  return Object.values(counts).reduce((a, b) => a + b, 0);
}

/**
 * Formate un comptage d'éléments selon le système de Hill :
 * C en premier (s'il existe), H ensuite (s'il y a du carbone), puis ordre alphabétique.
 * Si pas de carbone, ordre purement alphabétique.
 * La charge non nulle est suffixée au format PubChem (`+`, `-`, `+2`, `-2`) ou compatible `parseFormula`.
 */
export function formatHillFormula(counts: ElementCounts, charge = 0): string {
  const symbols = Object.keys(counts).filter((s) => (counts[s] ?? 0) > 0);
  if (symbols.length === 0) return "";
  const hasC = (counts.C ?? 0) > 0;
  const ordered: string[] = [];
  if (hasC) {
    ordered.push("C");
    if ((counts.H ?? 0) > 0) ordered.push("H");
    ordered.push(...symbols.filter((s) => s !== "C" && s !== "H").sort());
  } else {
    ordered.push(...symbols.sort());
  }
  const body = ordered
    .map((s) => {
      const n = counts[s] ?? 0;
      return n === 1 ? s : `${s}${n}`;
    })
    .join("");
  if (charge === 0) return body;
  const sign = charge > 0 ? "+" : "-";
  const mag = Math.abs(charge);
  return mag === 1 ? `${body}${sign}` : `${body}${sign}${mag}`;
}
