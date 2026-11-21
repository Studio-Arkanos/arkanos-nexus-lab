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
import { ASSISTANT_ENGINE_ID } from "@nexus-lab/assistant-engine";
import { BIOLAB_ENGINE_ID } from "@nexus-lab/biolab-engine";
import { CRYSTAL_LATTICE_SOLVER_ID } from "@nexus-lab/materials-engine";
import { EQUATION_BALANCER_ID, VIRTUAL_LAB_ENGINE_ID } from "@nexus-lab/reaction-engine";
import { WETLAB_ENGINE_ID } from "@nexus-lab/wetlab-engine";
import { createMechanicsEngine, MECHANICS_ENGINE_ID } from "@nexus-lab/physics-engine";
import { EngineRegistry } from "@nexus-lab/simulation-contracts";
import { assistantEngine } from "../assistantClient";
import { elementRepository } from "../elementRepository";
import { createAppBioLabEngine, createAppCrystalLatticeEngine } from "../phase4WorkerClient";
import { wetLabEngine } from "../wetLabClient";
import { rdkitRunner } from "../rdkitWorkerClient";
import { createAppBalancerEngine, createAppVirtualLabEngine } from "../reactionWorkerClient";

export {
  ASSISTANT_ENGINE_ID,
  BIOLAB_ENGINE_ID,
  CRYSTAL_LATTICE_SOLVER_ID,
  EQUATION_BALANCER_ID,
  MASS_ENGINE_ID,
  RDKIT_ENGINE_ID,
  STRUCTURE_ENGINE_ID,
  VIRTUAL_LAB_ENGINE_ID,
  WETLAB_ENGINE_ID,
  MECHANICS_ENGINE_ID,
  rdkitRunner,
};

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
    createAppCrystalLatticeEngine(),
    "Modélisateur géométrique de mailles cristallines (CS, CC, CFC, Diamant, HC, Halite) avec génération 3D SDF et densité cristallographique théorique en Web Worker.",
  )
  .register(
    createAppBioLabEngine(),
    "8 scénarios biologiques/biochimiques abstraits et strictement éducatifs (cinétique enzymatique, osmose, dogme central, respiration cellulaire, photosynthèse, mitose, dialyse, potentiel d'action) en Web Worker, avec schémas calculés.",
  )
  .register(
    wetLabEngine,
    "Laboratoire de chimie virtuel : verrerie, mélanges, équilibres acido-basiques exacts (bissection d'électroneutralité), indicateurs colorés, titrages, précipitations, rédox, atelier de molécules, organismes modèles et animations déterministes.",
  )
  .register(
    // Mécanique classique : calculs analytiques exacts (pas d'intégration numérique), donc pas de
    // Web Worker nécessaire — le coût est négligeable et le résultat reste vérifiable à la main.
    createMechanicsEngine(),
    "3 expériences de mécanique classique résolues analytiquement (chute libre, tir balistique, pendule simple) avec propagation GUM des incertitudes et trajectoires échantillonnées.",
  )
  .register(
    assistantEngine,
    "Assistant pédagogique local-d'abord (glossaire multi-niveaux, citations embarquées, délégation aux moteurs déterministes L1 et garde-fou sécurité).",
  );

/** Identifiants des moteurs opérationnels dans cette version. */
export const OPERATIONAL_ENGINE_IDS = [
  MASS_ENGINE_ID,
  STRUCTURE_ENGINE_ID,
  RDKIT_ENGINE_ID,
  EQUATION_BALANCER_ID,
  VIRTUAL_LAB_ENGINE_ID,
  CRYSTAL_LATTICE_SOLVER_ID,
  BIOLAB_ENGINE_ID,
  WETLAB_ENGINE_ID,
  MECHANICS_ENGINE_ID,
  ASSISTANT_ENGINE_ID,
] as const;
