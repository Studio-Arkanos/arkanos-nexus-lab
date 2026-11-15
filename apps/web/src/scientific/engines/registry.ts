/**
 * Registre des moteurs de calcul de l'application (cahier des charges §3.3, §5.4, §6.2).
 *
 * Règle : un moteur n'apparaît « disponible » que si `isAvailable()` renvoie `true`
 * à l'exécution. `rdkit-js` est désormais intégré en Web Worker WASM (L2) ;
 * `equation-balancer` reste prévu (Phase 3) via `plannedEngine()`.
 */
import {
  createMassEngine,
  createRdkitEngine,
  createStructureEngine,
  MASS_ENGINE_ID,
  RDKIT_ENGINE_ID,
  STRUCTURE_ENGINE_ID,
} from "@nexus-lab/molecular-engine";
import { EngineRegistry, plannedEngine } from "@nexus-lab/simulation-contracts";
import { elementRepository } from "../elementRepository";
import { rdkitRunner } from "../rdkitWorkerClient";

export { MASS_ENGINE_ID, RDKIT_ENGINE_ID, STRUCTURE_ENGINE_ID, rdkitRunner };

const datasetLabel = `${elementRepository.dataset.datasetId} récupéré le ${elementRepository.dataset.retrievedAt.slice(0, 10)}`;

export const engineRegistry = new EngineRegistry()
  .register(createMassEngine(elementRepository.symbolMap(), datasetLabel))
  .register(createStructureEngine(elementRepository.symbolMap()))
  .register(
    createRdkitEngine(rdkitRunner, elementRepository.symbolMap(), datasetLabel),
    "Exécuté en Web Worker WASM (SMILES, MOL V2000/V3000, coordonnées 2D, valence, stéréochimie CIP, masse exacte). Entrée InChI non prise en charge.",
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

/** Identifiants des moteurs opérationnels dans cette version. */
export const OPERATIONAL_ENGINE_IDS = [MASS_ENGINE_ID, STRUCTURE_ENGINE_ID, RDKIT_ENGINE_ID] as const;
