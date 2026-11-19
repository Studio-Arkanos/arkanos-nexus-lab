/**
 * MoleculeParser (v2) — point d'entrée unifié pour convertir une représentation
 * textuelle en structure interne (`SdfMolecule`).
 *
 * Prise en charge :
 * - MOL / SDF V2000 : synchrone (`parseSdf`) ET asynchrone (`rdkit-js` via Web Worker) ;
 * - SMILES et MOL/SDF V3000 : via RDKit.js (`parseMoleculeAsync`, ou `parseMolecule` si une instance RDKit est fournie) ;
 * - InChI en entrée : explicitement non pris en charge par `@rdkit/rdkit` MinimalLib (`unsupported: true`).
 */
import { parseSdf, type SdfMolecule } from "@nexus-lab/chemistry";
import { fail, ok, type Result } from "@nexus-lab/domain";
import { analyzeWithRdkit, detectFormat } from "./rdkitCore";
import type { MoleculeFormat, RdkitModuleLike, RdkitRunner } from "./rdkitTypes";

export type { MoleculeFormat } from "./rdkitTypes";
export { detectFormat } from "./rdkitCore";

export const SUPPORTED_FORMATS: readonly MoleculeFormat[] = ["sdf", "mol", "smiles"] as const;
export const SYNC_SUPPORTED_FORMATS: readonly MoleculeFormat[] = ["sdf", "mol"] as const;
export const PARSER_VERSION = "parser-v2";

export function isFormatSupported(format: MoleculeFormat, withRdkit = false): boolean {
  return withRdkit ? SUPPORTED_FORMATS.includes(format) : SYNC_SUPPORTED_FORMATS.includes(format);
}

/**
 * Conversion synchrone (signature historique conservée) :
 * - sans instance RDKit : MOL/SDF V2000 uniquement ;
 * - avec `rdkit` optionnel : MOL/SDF V2000/V3000 et SMILES pris en charge.
 */
export function parseMolecule(text: string, format?: MoleculeFormat, rdkit?: RdkitModuleLike | null): Result<SdfMolecule> {
  const fmt = format ?? detectFormat(text);
  if (!fmt) return fail("Format non reconnu.", true);

  if (rdkit && (fmt === "sdf" || fmt === "mol" || fmt === "smiles")) {
    const res = analyzeWithRdkit(rdkit, { text, format: fmt });
    if (!res.ok) return fail(res.error, res.unsupported);
    if (!res.value.parsedStructure) return fail("Structure 2D absente après analyse RDKit.");
    return ok(res.value.parsedStructure);
  }

  if (fmt === "sdf" || fmt === "mol") {
    if (/V3000/i.test(text)) {
      return fail("MOL V3000 nécessite le moteur RDKit.js (appel asynchrone).", true);
    }
    return parseSdf(text);
  }
  if (fmt === "smiles") {
    return fail("Format SMILES : utilisez l'analyseur asynchrone RDKit.js (Web Worker).", true);
  }
  if (fmt === "inchi") {
    return fail("Format INCHI non pris en charge en entrée (RDKit MinimalLib ne lit pas l'InChI ; il le génère en sortie).", true);
  }
  return fail(`Format ${fmt.toUpperCase()} non pris en charge dans cette version.`, true);
}

/** Conversion asynchrone via le runner RDKit.js (Web Worker dans le navigateur). */
export async function parseMoleculeAsync(
  text: string,
  options: { format?: MoleculeFormat; runner?: RdkitRunner | null; signal?: AbortSignal } = {},
): Promise<Result<SdfMolecule>> {
  const fmt = options.format ?? detectFormat(text);
  if (!fmt) return fail("Format non reconnu.", true);
  if (fmt === "inchi") {
    return fail("Format INCHI non pris en charge en entrée (RDKit MinimalLib ne lit pas l'InChI ; il le génère en sortie).", true);
  }
  if ((fmt === "sdf" || fmt === "mol") && !/V3000/i.test(text) && !options.runner) {
    return parseSdf(text);
  }
  if (!options.runner) {
    return fail(`Moteur RDKit.js indisponible pour lire le format ${fmt.toUpperCase()}.`, true);
  }
  const available = await options.runner.isAvailable();
  if (!available) {
    if ((fmt === "sdf" || fmt === "mol") && !/V3000/i.test(text)) return parseSdf(text);
    return fail("Moteur RDKit.js indisponible (WebAssembly requis).", true);
  }
  const res = await options.runner.analyze({ text, format: fmt }, { signal: options.signal });
  if (!res.ok) return fail(res.error, res.unsupported);
  if (!res.value.parsedStructure) return fail("Structure impossible à convertir en MOL V2000.");
  return ok(res.value.parsedStructure);
}
