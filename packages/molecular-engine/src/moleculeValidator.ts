/**
 * MoleculeValidator (v2) — contrôles structurels déterministes + validation chimique L2 (valence, stéréochimie) via RDKit.js.
 */
import { serializeSdfV2000, type SdfMolecule } from "@nexus-lab/chemistry";
import { fail, ok, type ChemicalElement, type Result } from "@nexus-lab/domain";
import { analyzeWithRdkit } from "./rdkitCore";
import type { RdkitModuleLike, RdkitRunner, RdkitStereoAnalysis, RdkitValenceReport } from "./rdkitTypes";

export const VALIDATOR_VERSION = "validator-v2";

export interface ValidationIssue {
  code: "EMPTY" | "UNKNOWN_ELEMENT" | "BOND_OUT_OF_RANGE" | "SELF_BOND" | "DUPLICATE_BOND" | "BAD_BOND_ORDER" | "TOO_LARGE";
  message: string;
  atomIndex?: number;
  bondIndex?: number;
}

export interface StructuralValidation {
  valid: boolean;
  issues: ValidationIssue[];
  atomCount: number;
  bondCount: number;
  disconnectedFragments: number;
}

export const MAX_ATOMS = 2000;

export function validateStructure(mol: SdfMolecule, elementsBySymbol: Map<string, ChemicalElement>): StructuralValidation {
  const issues: ValidationIssue[] = [];
  const n = mol.atoms.length;
  if (n === 0) issues.push({ code: "EMPTY", message: "Aucun atome." });
  if (n > MAX_ATOMS) issues.push({ code: "TOO_LARGE", message: `Plus de ${MAX_ATOMS} atomes : non pris en charge dans cette version.` });

  mol.atoms.forEach((a) => {
    if (!elementsBySymbol.has(a.symbol)) {
      issues.push({ code: "UNKNOWN_ELEMENT", message: `Symbole inconnu « ${a.symbol} » (atome ${a.index}).`, atomIndex: a.index });
    }
  });

  const seen = new Set<string>();
  mol.bonds.forEach((b, i) => {
    if (b.a < 1 || b.a > n || b.b < 1 || b.b > n) {
      issues.push({ code: "BOND_OUT_OF_RANGE", message: `Liaison ${i + 1} : indice d'atome hors limites.`, bondIndex: i + 1 });
      return;
    }
    if (b.a === b.b) issues.push({ code: "SELF_BOND", message: `Liaison ${i + 1} : un atome lié à lui-même.`, bondIndex: i + 1 });
    const key = b.a < b.b ? `${b.a}-${b.b}` : `${b.b}-${b.a}`;
    if (seen.has(key)) issues.push({ code: "DUPLICATE_BOND", message: `Liaison ${i + 1} : doublon (${key}).`, bondIndex: i + 1 });
    seen.add(key);
    if (![1, 2, 3, 4].includes(b.order)) issues.push({ code: "BAD_BOND_ORDER", message: `Liaison ${i + 1} : ordre ${b.order} non reconnu.`, bondIndex: i + 1 });
  });

  return {
    valid: issues.length === 0,
    issues,
    atomCount: n,
    bondCount: mol.bonds.length,
    disconnectedFragments: countFragments(mol),
  };
}

export function countFragments(mol: SdfMolecule): number {
  const n = mol.atoms.length;
  if (n === 0) return 0;
  const parent = Array.from({ length: n + 1 }, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x] as number] as number;
      x = parent[x] as number;
    }
    return x;
  };
  for (const b of mol.bonds) {
    if (b.a < 1 || b.a > n || b.b < 1 || b.b > n) continue;
    const ra = find(b.a);
    const rb = find(b.b);
    if (ra !== rb) parent[ra] = rb;
  }
  const roots = new Set<number>();
  for (let i = 1; i <= n; i++) roots.add(find(i));
  return roots.size;
}

function toMolText(molOrText: SdfMolecule | string): string {
  if (typeof molOrText === "string") return molOrText;
  return serializeSdfV2000({ title: molOrText.title || "NEXUS", atoms: molOrText.atoms, bonds: molOrText.bonds });
}

/**
 * Vérification des valences :
 * - si `rdkit` est fourni, vérifie via RDKit (sinon renvoie `unsupported: true`, ou utiliser `validateValenceAsync`).
 */
export function validateValence(mol: SdfMolecule, rdkit?: RdkitModuleLike | null): Result<RdkitValenceReport> {
  if (!rdkit) {
    return fail("Vérification synchrone des valences non disponible sans instance RDKit : utilisez validateValenceAsync ou le moteur rdkit-js.", true);
  }
  const text = toMolText(mol);
  const res = analyzeWithRdkit(rdkit, { text, format: "mol" });
  if (!res.ok) {
    if (res.unsupported) return fail(res.error, true);
    return ok({ valid: false, diagnostics: [res.error], rawLog: res.rawLog ?? "" });
  }
  return ok({ valid: res.value.valid, diagnostics: res.value.diagnostics, rawLog: res.value.rawLog });
}

export async function validateValenceAsync(
  molOrText: SdfMolecule | string,
  options: { runner: RdkitRunner; format?: "mol" | "sdf" | "smiles"; signal?: AbortSignal },
): Promise<Result<RdkitValenceReport>> {
  const available = await options.runner.isAvailable();
  if (!available) return fail("Moteur RDKit.js indisponible pour la validation de valence.", true);
  const text = toMolText(molOrText);
  const format = typeof molOrText === "string" ? options.format : "mol";
  const res = await options.runner.analyze({ text, format }, { signal: options.signal });
  if (!res.ok) {
    if (res.unsupported) return fail(res.error, true);
    return ok({ valid: false, diagnostics: [res.error], rawLog: res.rawLog ?? "" });
  }
  return ok({ valid: res.value.valid, diagnostics: res.value.diagnostics, rawLog: res.value.rawLog });
}

/**
 * Analyse stéréochimique :
 * - si `rdkit` est fourni, calcule les descripteurs CIP atomes/liaisons (sinon utiliser `analyzeStereoAsync`).
 */
export function analyzeStereo(mol: SdfMolecule, rdkit?: RdkitModuleLike | null): Result<RdkitStereoAnalysis> {
  if (!rdkit) {
    return fail("Analyse stéréochimique synchrone non disponible sans instance RDKit : utilisez analyzeStereoAsync ou le moteur rdkit-js.", true);
  }
  const text = toMolText(mol);
  const res = analyzeWithRdkit(rdkit, { text, format: "mol" });
  if (!res.ok) return fail(res.error, res.unsupported);
  if (!res.value.stereo) return fail("Stéréochimie indisponible.");
  return ok(res.value.stereo);
}

export async function analyzeStereoAsync(
  molOrText: SdfMolecule | string,
  options: { runner: RdkitRunner; format?: "mol" | "sdf" | "smiles"; signal?: AbortSignal },
): Promise<Result<RdkitStereoAnalysis>> {
  const available = await options.runner.isAvailable();
  if (!available) return fail("Moteur RDKit.js indisponible pour l'analyse stéréochimique.", true);
  const text = toMolText(molOrText);
  const format = typeof molOrText === "string" ? options.format : "mol";
  const res = await options.runner.analyze({ text, format }, { signal: options.signal });
  if (!res.ok) return fail(res.error, res.unsupported);
  if (!res.value.stereo) return fail("Stéréochimie indisponible.");
  return ok(res.value.stereo);
}
