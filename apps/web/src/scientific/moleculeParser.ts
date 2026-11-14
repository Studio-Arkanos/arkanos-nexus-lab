/**
 * MoleculeParser — point d'entrée unique pour convertir une représentation
 * textuelle en structure interne. Dans cette version, seul le format
 * MOL/SDF V2000 est pris en charge ; tout autre format renvoie un Result
 * « non pris en charge » explicite (jamais une estimation).
 */
import { parseSdf, type SdfMolecule } from "./sdf";
import { fail, type Result } from "@nexus-lab/domain";

export type MoleculeFormat = "sdf" | "mol" | "smiles" | "inchi" | "xyz" | "pdb" | "mol2" | "cml";

export const SUPPORTED_FORMATS: readonly MoleculeFormat[] = ["sdf", "mol"] as const;

export const PARSER_VERSION = "parser-v1";

export function isFormatSupported(format: MoleculeFormat): boolean {
  return SUPPORTED_FORMATS.includes(format);
}

/** Détection grossière du format d'après le contenu (indicative). */
export function detectFormat(text: string): MoleculeFormat | null {
  const t = text.trimStart();
  if (!t) return null;
  if (/V2000|V3000/.test(text) || /^\$\$\$\$/m.test(text)) return "sdf";
  if (/^InChI=/.test(t)) return "inchi";
  if (/^(ATOM|HETATM|HEADER|COMPND)/m.test(t)) return "pdb";
  if (/@<TRIPOS>/.test(t)) return "mol2";
  if (/^<\?xml|<molecule/.test(t)) return "cml";
  if (/^\d+\s*\n/.test(t)) return "xyz";
  if (!/\s/.test(t)) return "smiles";
  return null;
}

export function parseMolecule(text: string, format?: MoleculeFormat): Result<SdfMolecule> {
  const fmt = format ?? detectFormat(text);
  if (!fmt) return fail("Format non reconnu.", true);
  if (fmt === "sdf" || fmt === "mol") {
    if (/V3000/.test(text)) return fail("MOL V3000 non pris en charge dans cette version (V2000 uniquement).", true);
    return parseSdf(text);
  }
  return fail(`Format ${fmt.toUpperCase()} non pris en charge dans cette version (moteur chimio-informatique prévu en phase 2).`, true);
}
