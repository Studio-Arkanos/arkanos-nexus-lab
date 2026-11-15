/**
 * MoleculeValidator — contrôles STRUCTURELS déterministes sur une structure
 * parsée (cohérence du fichier), sans aucune règle chimique implicite.
 * Les vérifications chimiques (valence, aromaticité, stéréochimie) renvoient
 * explicitement « non pris en charge » tant qu'un moteur dédié n'est pas intégré.
 */
import type { SdfMolecule } from "./sdf";
import type { ChemicalElement } from "@nexus-lab/domain";
import { fail, type Result } from "@nexus-lab/domain";

export const VALIDATOR_VERSION = "validator-v1";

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

/** Validation structurelle : indices, symboles connus, liaisons dupliquées, fragments. */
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

/** Nombre de composantes connexes (union-find). Informatif : un sel a ≥ 2 fragments. */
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

/** Vérification des valences : volontairement non prise en charge (pas de règle chimique improvisée). */
export function validateValence(_mol: SdfMolecule): Result<never> {
  return fail("Vérification des valences non prise en charge dans cette version (moteur chimio-informatique prévu en phase 2).", true);
}

/** Analyse stéréochimique : non prise en charge dans cette version. */
export function analyzeStereo(_mol: SdfMolecule): Result<never> {
  return fail("Analyse stéréochimique non prise en charge dans cette version.", true);
}
