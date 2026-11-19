/**
 * Moteur « nexus-structure-check » — contrôles structurels déterministes d'un fichier MOL/SDF V2000 (niveau L1).
 */
import type { ChemicalElement } from "@nexus-lab/domain";
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";
import { parseMolecule } from "../moleculeParser";
import { VALIDATOR_VERSION, validateStructure, type StructuralValidation } from "../moleculeValidator";
import type { MoleculeFormat } from "../rdkitTypes";

export interface StructureEngineInput {
  text: string;
  format?: MoleculeFormat;
}

export const STRUCTURE_ENGINE_ID = "nexus-structure-check";
export const STRUCTURE_ENGINE_VERSION = "1.0.0";
const MAX_TEXT = 2 * 1024 * 1024;

export function createStructureEngine(elementsBySymbol: Map<string, ChemicalElement>): ScientificEngine<StructureEngineInput, StructuralValidation> {
  const spec = { id: STRUCTURE_ENGINE_ID, version: STRUCTURE_ENGINE_VERSION, modelLevel: "L1" as const };
  return {
    id: spec.id,
    version: spec.version,
    name: "Contrôle structurel MOL/SDF (NEXUS LAB)",
    modelLevel: spec.modelLevel,
    capabilities: ["sdf-v2000-parse", "structure-consistency", "fragment-count"],
    async isAvailable() {
      return elementsBySymbol.size > 0;
    },
    validateInput(input: unknown): ValidationResult {
      if (!input || typeof input !== "object" || typeof (input as StructureEngineInput).text !== "string") {
        return { valid: false, issues: [{ code: "BAD_INPUT", message: "Entrée attendue : { text: string, format?: string }.", severity: "error" }] };
      }
      const t = (input as StructureEngineInput).text;
      if (!t.trim()) return { valid: false, issues: [{ code: "EMPTY", message: "Texte vide.", severity: "error" }] };
      if (t.length > MAX_TEXT) return { valid: false, issues: [{ code: "TOO_LARGE", message: "Fichier trop volumineux (2 Mio maximum).", severity: "error" }] };
      return { valid: true, issues: [] };
    },
    async run(input: StructureEngineInput, context?: EngineContext): Promise<EngineResult<StructuralValidation>> {
      const started = Date.now();
      const meta = await startMetadata({
        engine: spec,
        method: `parser-v2 (V2000) + ${VALIDATOR_VERSION} : analyse du bloc de connectivité V2000, contrôles d'indices, de symboles, de doublons et comptage des fragments connexes`,
        input: { text: input.text, format: input.format ?? null },
        units: {},
        assumptions: ["Premier enregistrement du fichier uniquement.", "Les ordres de liaison sont lus tels qu'écrits (1, 2, 3, 4 = aromatique)."],
        limitations: [
          "Aucune règle de valence, d'aromaticité ou de stéréochimie n'est appliquée ici (utilisez le moteur L2 rdkit-js pour la validation chimique).",
          "Entrée synchrone limitée au MOL/SDF V2000 (SMILES et V3000 passent par rdkit-js).",
          "Un fichier structurellement cohérent n'est pas pour autant une molécule chimiquement plausible.",
        ],
        now: context?.now,
      });
      if (context?.signal?.aborted) {
        return { ok: false, error: "Calcul annulé.", unsupported: false, metadata: finishMetadata(meta, "cancelled", started) };
      }
      const v = this.validateInput(input);
      if (!v.valid) return { ok: false, error: v.issues.map((i) => i.message).join(" "), unsupported: false, metadata: finishMetadata(meta, "error", started) };
      const parsed = parseMolecule(input.text, input.format);
      if (!parsed.ok) {
        return { ok: false, error: parsed.error, unsupported: Boolean(parsed.unsupported), metadata: finishMetadata(meta, parsed.unsupported ? "unsupported" : "error", started) };
      }
      const result = validateStructure(parsed.value, elementsBySymbol);
      return { ok: true, value: result, metadata: finishMetadata(meta, "completed", started) };
    },
  };
}
