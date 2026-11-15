/**
 * Registre des moteurs de calcul de l'application (cahier des charges §3.3, §5.4, §6.2).
 *
 * Règle : un moteur n'apparaît « disponible » que si `isAvailable()` renvoie `true`
 * à l'exécution. Les moteurs prévus (RDKit.js, mécanique moléculaire, équilibrage)
 * sont enregistrés via `plannedEngine()` : ils répondent toujours « non pris en charge »
 * avec des métadonnées complètes, et ne sont jamais présentés comme opérationnels.
 */
import { EngineRegistry, plannedEngine } from "@nexus-lab/simulation-contracts";
import { elementRepository } from "../elementRepository";
import { createMassEngine, MASS_ENGINE_ID } from "./massEngine";
import { createStructureEngine, STRUCTURE_ENGINE_ID } from "./structureEngine";

export { MASS_ENGINE_ID, STRUCTURE_ENGINE_ID };

const datasetLabel = `${elementRepository.dataset.datasetId} récupéré le ${elementRepository.dataset.retrievedAt.slice(0, 10)}`;

export const engineRegistry = new EngineRegistry()
  .register(createMassEngine(elementRepository.symbolMap(), datasetLabel))
  .register(createStructureEngine(elementRepository.symbolMap()))
  .register(
    plannedEngine({
      id: "rdkit-js",
      version: "0.0.0",
      name: "RDKit.js (chimio-informatique, WebAssembly)",
      modelLevel: "L2",
      capabilities: ["smiles-parse", "valence-check", "stereo-perception", "descriptors-2d", "depiction-svg"],
      reason: "Prévu en phase 2 : non intégré dans cette version. Aucune approximation n'est fournie à la place.",
    }),
    "Phase 2 — intégration dans un Web Worker, derrière les adaptateurs MoleculeParser/MoleculeValidator.",
  )
  .register(
    plannedEngine({
      id: "equation-balancer",
      version: "0.0.0",
      name: "Équilibrage d'équations (algèbre linéaire entière)",
      modelLevel: "L1",
      capabilities: ["balance-equation"],
      reason: "Prévu en phase 3 : non intégré dans cette version.",
    }),
    "Phase 3 — module Réactions.",
  );

/** Identifiants des moteurs réellement exécutables dans cette version (liste fermée, vérifiée par les tests). */
export const OPERATIONAL_ENGINE_IDS = [MASS_ENGINE_ID, STRUCTURE_ENGINE_ID] as const;
