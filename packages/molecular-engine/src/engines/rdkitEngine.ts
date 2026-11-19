/**
 * Moteur « rdkit-js » (1.0.0) — chimio-informatique de niveau L2 en WebAssembly / Web Worker.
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
import { detectFormat, MAX_MOLECULE_TEXT_BYTES } from "../rdkitCore";
import type { MoleculeFormat, RdkitAnalysisOutput, RdkitRunner } from "../rdkitTypes";

export interface RdkitEngineInput {
  text: string;
  format?: MoleculeFormat;
  regenerateCoords?: boolean;
  svgWidth?: number;
  svgHeight?: number;
  svgTheme?: "dark" | "light";
}

export const RDKIT_ENGINE_ID = "rdkit-js";
export const RDKIT_ENGINE_VERSION = "1.0.0";

export function createRdkitEngine(
  runner: RdkitRunner,
  elementsBySymbol: Map<string, ChemicalElement>,
  datasetLabel: string,
): ScientificEngine<RdkitEngineInput, RdkitAnalysisOutput> {
  const spec = { id: RDKIT_ENGINE_ID, version: RDKIT_ENGINE_VERSION, modelLevel: "L2" as const };
  const atomicWeights: Record<string, number | null> = {};
  for (const [sym, el] of elementsBySymbol.entries()) {
    atomicWeights[sym] = el.atomicWeight;
  }

  return {
    id: spec.id,
    version: spec.version,
    name: "RDKit.js (chimio-informatique, WebAssembly / Web Worker)",
    modelLevel: spec.modelLevel,
    capabilities: [
      "smiles-parse",
      "mol-v3000-parse",
      "coords-2d-generate",
      "valence-check",
      "stereo-perception",
      "descriptors-2d",
      "depiction-svg",
      "exact-mass",
      "mass-composition",
    ],
    async isAvailable() {
      return runner.isAvailable();
    },
    validateInput(input: unknown): ValidationResult {
      if (!input || typeof input !== "object" || typeof (input as RdkitEngineInput).text !== "string") {
        return { valid: false, issues: [{ code: "BAD_INPUT", message: "Entrée attendue : { text: string, format?: MoleculeFormat }.", severity: "error" }] };
      }
      const t = (input as RdkitEngineInput).text;
      if (!t.trim()) return { valid: false, issues: [{ code: "EMPTY", message: "Entrée moléculaire vide.", severity: "error" }] };
      if (t.length > MAX_MOLECULE_TEXT_BYTES) {
        return { valid: false, issues: [{ code: "TOO_LARGE", message: "Entrée trop volumineuse (2 Mio maximum).", severity: "error" }] };
      }
      return { valid: true, issues: [] };
    },
    async run(input: RdkitEngineInput, context?: EngineContext): Promise<EngineResult<RdkitAnalysisOutput>> {
      const started = Date.now();
      const fmt = input.format ?? detectFormat(input.text ?? "");
      const meta = await startMetadata({
        engine: spec,
        method: "RDKit MinimalLib (C++ WASM, CoordGen 2D) : sanitisation chimique, valence, descripteurs CIP, masse exacte monoisotopique (CalcExactMolWt), descripteurs 2D et rendu SVG",
        input: {
          text: input.text,
          format: fmt,
          regenerateCoords: Boolean(input.regenerateCoords),
        },
        units: {
          exactMass: "u",
          molarMass: "g/mol",
          massPercent: "%",
          tpsa: "Å²",
        },
        assumptions: [
          "Standardisation et sanitisation chimique par RDKit (règles de valence organique/inorganique usuelles, hydrogènes implicites complétés automatiquement selon les valences standards).",
          `Masse molaire conventionnelle et composition massique (%) calculées avec le jeu de données embarqué (${datasetLabel}).`,
          "Masse exacte monoisotopique (exactmw) calculée avec la table isotopique interne de RDKit (isotope le plus abondant de chaque élément).",
        ],
        limitations: [
          "Entrée InChI non prise en charge par RDKit MinimalLib (seuls SMILES et MOL/SDF V2000/V3000 sont lus ; InChI/InChIKey sont générés en sortie).",
          "Aucune génération de conformère 3D ni minimisation de géométrie (2D uniquement).",
          "Descripteurs (Crippen CLogP, TPSA, stéréocentres) calculés sur modèle 2D ; ne remplacent pas une mesure expérimentale.",
        ],
        now: context?.now,
      });

      if (context?.signal?.aborted) {
        return { ok: false, error: "Calcul annulé.", unsupported: false, metadata: finishMetadata(meta, "cancelled", started) };
      }

      const v = this.validateInput(input);
      if (!v.valid) {
        return {
          ok: false,
          error: v.issues.map((i) => i.message).join(" "),
          unsupported: false,
          metadata: finishMetadata(meta, "error", started),
        };
      }

      const available = await runner.isAvailable();
      if (!available) {
        const msg = "Moteur RDKit.js (WebAssembly) indisponible dans cet environnement.";
        return { ok: false, error: msg, unsupported: true, metadata: finishMetadata(meta, "unsupported", started) };
      }

      const res = await runner.analyze(
        {
          text: input.text,
          format: input.format,
          regenerateCoords: input.regenerateCoords,
          svgWidth: input.svgWidth,
          svgHeight: input.svgHeight,
          svgTheme: input.svgTheme,
          atomicWeights,
        },
        { signal: context?.signal },
      );

      if (context?.signal?.aborted) {
        return { ok: false, error: "Calcul annulé.", unsupported: false, metadata: finishMetadata(meta, "cancelled", started) };
      }

      if (!res.ok) {
        return {
          ok: false,
          error: res.error,
          unsupported: res.unsupported,
          metadata: finishMetadata(meta, res.unsupported ? "unsupported" : "error", started),
        };
      }

      return {
        ok: true,
        value: res.value,
        metadata: {
          ...finishMetadata(meta, "completed", started),
          warnings: res.value.diagnostics,
        },
      };
    },
  };
}
