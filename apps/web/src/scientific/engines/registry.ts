/**
 * Registre des moteurs de calcul de l'application (cahier des charges §3.3, §5.4, §6.2).
 *
 * Règle : un moteur n'apparaît « disponible » que si `isAvailable()` renvoie `true`
 * à l'exécution.
 */
import {
  createMassEngine,
  createRdkitEngine,
  createStructureEngine,
  MASS_ENGINE_ID,
  RDKIT_ENGINE_ID,
  STRUCTURE_ENGINE_ID,
} from "@nexus-lab/molecular-engine";
import { EQUATION_BALANCER_ID, VIRTUAL_LAB_ENGINE_ID } from "@nexus-lab/reaction-engine";
import { EngineRegistry, plannedEngine } from "@nexus-lab/simulation-contracts";
import { elementRepository } from "../elementRepository";
import { rdkitRunner } from "../rdkitWorkerClient";
import { createAppBalancerEngine, createAppVirtualLabEngine } from "../reactionWorkerClient";

export { EQUATION_BALANCER_ID, MASS_ENGINE_ID, RDKIT_ENGINE_ID, STRUCTURE_ENGINE_ID, VIRTUAL_LAB_ENGINE_ID, rdkitRunner };

const datasetLabel = `${elementRepository.dataset.datasetId} récupéré le ${elementRepository.dataset.retrievedAt.slice(0, 10)}`;

export const engineRegistry = new EngineRegistry()
  .register(createMassEngine(elementRepository.symbolMap(), datasetLabel))
  .register(createStructureEngine(elementRepository.symbolMap()))
  .register(
    createRdkitEngine(rdkitRunner, elementRepository.symbolMap(), datasetLabel),
    "Exécuté en Web Worker WASM (SMILES, MOL V2000/V3000, coordonnées 2D, valence, stéréochimie CIP, masse exacte). Entrée InChI non prise en charge.",
  )
  .register(
    createAppBalancerEngine(elementRepository.symbolMap()),
    "Équilibrage exact en arithmétique rationnelle BigInt (éléments + charge totale) isolé en Web Worker.",
  )
  .register(
    createAppVirtualLabEngine(),
    "5 expériences pédagogiques virtuelles déterministes (masse volumique, dilution, pH modèle, changement d'état, conservation de la masse).",
  )
  .register(
    plannedEngine({
      id: "crystal-lattice-solver",
      version: "0.0.0",
      name: "Modélisateur de mailles cristallines",
      modelLevel: "L2",
      capabilities: ["crystal-lattice"],
      reason: "Prévu en phase 4 (Materials Lab) : non intégré dans cette version.",
    }),
    "Phase 4 — module Matériaux.",
  );

/** Identifiants des moteurs opérationnels dans cette version. */
export const OPERATIONAL_ENGINE_IDS = [
  MASS_ENGINE_ID,
  STRUCTURE_ENGINE_ID,
  RDKIT_ENGINE_ID,
  EQUATION_BALANCER_ID,
  VIRTUAL_LAB_ENGINE_ID,
] as const;
