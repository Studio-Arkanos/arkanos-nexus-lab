/**
 * Pont entre l'application et le moteur `@nexus-lab/wetlab-engine` (laboratoire de chimie virtuel).
 *
 * Choix d'architecture : le moteur est pur TypeScript et s'exécute en ~1 ms (bissection bornée),
 * il n'est donc pas isolé dans un Web Worker — cela évite d'envoyer le jeu de données des
 * 118 éléments dans un worker à chaque calcul, tout en gardant l'interface fluide.
 * Les masses atomiques et les symboles autorisés sont injectés depuis le jeu embarqué.
 */
import { createWetLabEngine, type LabInput, type LabOutput, type WetLabEngineInput } from "@nexus-lab/wetlab-engine";
import type { ScientificEngine } from "@nexus-lab/simulation-contracts";
import { elementRepository } from "./elementRepository";

const atomicWeights: Record<string, number> = {};
const knownSymbols: string[] = [];
for (const el of elementRepository.all()) {
  knownSymbols.push(el.symbol);
  if (typeof el.atomicWeight === "number") atomicWeights[el.symbol] = el.atomicWeight;
}

export const wetLabEngine: ScientificEngine<WetLabEngineInput, LabOutput> = createWetLabEngine({
  atomicWeights,
  knownSymbols,
  datasetLabel: `${elementRepository.dataset.datasetId} (récupéré le ${elementRepository.dataset.retrievedAt.slice(0, 10)})`,
});

export { WETLAB_ENGINE_ID, SAFETY_NOTICE_FR, labToCsv } from "@nexus-lab/wetlab-engine";
export type { LabInput, LabOutput };

/** Raccourci d'exécution d'une expérience (sans atelier de synthèse). */
export async function runWetLabExperiment(input: LabInput) {
  return wetLabEngine.run({ experiment: input });
}

/** Raccourci d'exécution avec composé assemblé dans l'atelier. */
export async function runWetLabExperimentWithMolecule(input: LabInput, moleculeAtoms: Record<string, number> | undefined) {
  return wetLabEngine.run({ experiment: input, ...(moleculeAtoms ? { moleculeAtoms } : {}) });
}
