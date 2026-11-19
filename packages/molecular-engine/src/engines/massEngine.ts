/**
 * Moteur « nexus-mass » (1.1.0) — masse molaire & composition massique à partir de la formule brute.
 */
import {
  COMPOSITION_MODEL_VERSION,
  MASS_MODEL_VERSION,
  molarMassFromCounts,
  parseFormula,
  type MolarMassResult,
} from "@nexus-lab/chemistry";
import type { ChemicalElement } from "@nexus-lab/domain";
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";

export interface MassEngineInput {
  formula: string;
}

export const MASS_ENGINE_ID = "nexus-mass";
export const MASS_ENGINE_VERSION = "1.1.0";

export const NO_STANDARD_ATOMIC_WEIGHT: ReadonlySet<number> = new Set([
  43, 61, 84, 85, 86, 87, 88, 89,
  ...Array.from({ length: 118 - 93 + 1 }, (_, i) => 93 + i),
]);

export function createMassEngine(
  elementsBySymbol: Map<string, ChemicalElement>,
  datasetLabel: string,
): ScientificEngine<MassEngineInput, MolarMassResult> {
  const spec = { id: MASS_ENGINE_ID, version: MASS_ENGINE_VERSION, modelLevel: "L1" as const };
  const assumptions = [
    `Masses atomiques conventionnelles du jeu de données embarqué (${datasetLabel}), telles que publiées par PubChem.`,
    "La formule brute est interprétée selon la grammaire formula-v1 (parenthèses, hydrates, charges explicites).",
    "Les indices sont des nombres entiers d'atomes ; aucune composition isotopique n'est prise en compte.",
  ];
  const limitations = [
    "Masse molaire arrondie à 3 décimales, composition massique (%) à 2 décimales ; aucune incertitude propagée.",
    "Éléments sans masse atomique standard IUPAC (Tc, Pm, Po–Ac, Np et au-delà) : la valeur PubChem embarquée correspond à un isotope particulier ; un avertissement est émis.",
    "Élément dont la masse atomique est absente du jeu de données : calcul refusé (non pris en charge), pas d'approximation.",
    "Masse exacte monoisotopique : calculée par le moteur L2 rdkit-js, pas par ce moteur de formule.",
  ];

  return {
    id: spec.id,
    version: spec.version,
    name: "Masse molaire et composition massique (NEXUS LAB)",
    modelLevel: spec.modelLevel,
    capabilities: ["molar-mass", "mass-composition", "formula-parsing"],
    async isAvailable() {
      return elementsBySymbol.size > 0;
    },
    validateInput(input: unknown): ValidationResult {
      if (!input || typeof input !== "object" || typeof (input as MassEngineInput).formula !== "string") {
        return { valid: false, issues: [{ code: "BAD_INPUT", message: "Entrée attendue : { formula: string }.", severity: "error" }] };
      }
      const f = (input as MassEngineInput).formula.trim();
      if (!f) return { valid: false, issues: [{ code: "EMPTY", message: "Formule vide.", severity: "error" }] };
      if (f.length > 200) return { valid: false, issues: [{ code: "TOO_LONG", message: "Formule trop longue (200 caractères maximum).", severity: "error" }] };
      const parsed = parseFormula(f);
      if (!parsed.ok) return { valid: false, issues: [{ code: "PARSE", message: parsed.error, severity: "error" }] };
      return { valid: true, issues: [] };
    },
    async run(input: MassEngineInput, context?: EngineContext): Promise<EngineResult<MolarMassResult>> {
      const started = Date.now();
      const meta = await startMetadata({
        engine: spec,
        method: `${MASS_MODEL_VERSION} + ${COMPOSITION_MODEL_VERSION} : M = Σ (n_i × A_i) et %_i = 100 × (n_i × A_i) / M`,
        input: { formula: input.formula.trim() },
        units: { value: "g/mol", atomicWeight: "u", massPercent: "%" },
        assumptions,
        limitations,
        now: context?.now,
      });
      if (context?.signal?.aborted) {
        return { ok: false, error: "Calcul annulé.", unsupported: false, metadata: finishMetadata(meta, "cancelled", started) };
      }
      const validation = this.validateInput(input);
      if (!validation.valid) {
        const msg = validation.issues.map((i) => i.message).join(" ");
        return { ok: false, error: msg, unsupported: false, metadata: finishMetadata(meta, "error", started) };
      }
      const parsed = parseFormula(input.formula.trim());
      if (!parsed.ok) {
        return { ok: false, error: parsed.error, unsupported: Boolean(parsed.unsupported), metadata: finishMetadata(meta, "error", started) };
      }
      const r = molarMassFromCounts(parsed.value.counts, elementsBySymbol);
      if (!r.ok) {
        return { ok: false, error: r.error, unsupported: Boolean(r.unsupported), metadata: finishMetadata(meta, r.unsupported ? "unsupported" : "error", started) };
      }
      const warnings = [...meta.warnings];
      if (parsed.value.charge !== 0) warnings.push("La charge indiquée est ignorée pour la masse molaire (masse des électrons négligée).");
      const noStd = r.value.contributions
        .map((c) => elementsBySymbol.get(c.symbol))
        .filter((el): el is ChemicalElement => Boolean(el && NO_STANDARD_ATOMIC_WEIGHT.has(el.atomicNumber)));
      if (noStd.length > 0) {
        warnings.push(
          `Sans masse atomique standard IUPAC : ${noStd.map((el) => el.symbol).join(", ")} — la valeur utilisée est la masse d'un isotope particulier (PubChem), pas une masse molaire moyenne.`,
        );
      }
      return { ok: true, value: r.value, metadata: { ...finishMetadata(meta, "completed", started), warnings } };
    },
  };
}
