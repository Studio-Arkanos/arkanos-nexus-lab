/**
 * Client asynchrone pour `phase4.worker.ts` (`crystal-lattice-solver` L2 et `biolab-simulator` L3).
 * - Navigateur (Web Worker disponible) : exécute hors fil principal.
 * - Tests Node / happy-dom (sans Worker) : repli synchrone/async strictement équivalent.
 */
import {
  BIOLAB_ENGINE_ID,
  BIOLAB_ENGINE_VERSION,
  ALL_BIO_SCENARIOS,
  createBioLabEngine,
  runBioLabSync,
  type BioLabInput,
  type BioLabOutput,
} from "@nexus-lab/biolab-engine";
import {
  CRYSTAL_LATTICE_SOLVER_ID,
  CRYSTAL_LATTICE_SOLVER_VERSION,
  createCrystalLatticeEngine,
  solveCrystalLatticeSync,
  type CrystalLatticeInput,
  type CrystalLatticeResult,
} from "@nexus-lab/materials-engine";
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationIssue,
} from "@nexus-lab/simulation-contracts";
import type { Phase4WorkerRequest, Phase4WorkerResponse } from "./phase4.worker";

let nextRequestId = 1;
let sharedWorker: Worker | null = null;
const pending = new Map<
  number,
  { resolve: (res: Phase4WorkerResponse) => void; reject: (err: Error) => void }
>();

function getWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL("./phase4.worker.ts", import.meta.url), { type: "module" });
    sharedWorker.onmessage = (ev: MessageEvent<Phase4WorkerResponse>) => {
      const msg = ev.data;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      entry.resolve(msg);
    };
    sharedWorker.onerror = (ev) => {
      const err = new Error(ev.message || "Erreur du Web Worker phase 4.");
      for (const [, p] of pending) p.reject(err);
      pending.clear();
      sharedWorker?.terminate();
      sharedWorker = null;
    };
  }
  return sharedWorker;
}

async function callWorker<T>(
  op: Phase4WorkerRequest["op"],
  payload: Phase4WorkerRequest["payload"],
  signal?: AbortSignal,
): Promise<{ ok: true; data: T } | { ok: false; error: string; unsupported?: boolean; cancelled?: boolean }> {
  if (signal?.aborted) return { ok: false, error: "Calcul annulé.", cancelled: true };
  const w = getWorker();
  if (!w) {
    if (op === "crystal") {
      return { ok: true, data: solveCrystalLatticeSync(payload as CrystalLatticeInput) as unknown as T };
    }
    return { ok: true, data: runBioLabSync(payload as BioLabInput) as unknown as T };
  }

  const id = nextRequestId++;
  return new Promise((resolve) => {
    const onAbort = () => {
      pending.delete(id);
      resolve({ ok: false, error: "Calcul annulé.", cancelled: true });
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    pending.set(id, {
      resolve: (msg) => {
        signal?.removeEventListener("abort", onAbort);
        if (msg.ok) resolve({ ok: true, data: msg.data as T });
        else resolve({ ok: false, error: msg.error, unsupported: msg.unsupported });
      },
      reject: (err) => {
        signal?.removeEventListener("abort", onAbort);
        resolve({ ok: false, error: err.message });
      },
    });

    const req = (
      op === "crystal"
        ? { id, op: "crystal", payload: payload as CrystalLatticeInput }
        : { id, op: "biolab", payload: payload as BioLabInput }
    ) satisfies Phase4WorkerRequest;
    w.postMessage(req);
  });
}

export function createAppCrystalLatticeEngine(): ScientificEngine<CrystalLatticeInput, CrystalLatticeResult> {
  const base = createCrystalLatticeEngine();
  const spec = { id: CRYSTAL_LATTICE_SOLVER_ID, version: CRYSTAL_LATTICE_SOLVER_VERSION, modelLevel: "L2" as const };

  return {
    ...base,
    async run(input: CrystalLatticeInput, context?: EngineContext): Promise<EngineResult<CrystalLatticeResult>> {
      if (typeof Worker === "undefined") {
        return base.run(input, context);
      }
      const started = Date.now();
      const meta = await startMetadata({
        engine: spec,
        method: `crystallographic-unit-cell-v1 (Web Worker):${input?.system ?? "unknown"}`,
        input,
        units: { lattice: "Å", volume: "Å³", density: "g/cm³", molarMass: "g/mol" },
        assumptions: [
          "Exécution isolée dans un Web Worker sans bloquer l'interface.",
          "Modèle géométrique de cristal parfait (sphères dures au contact sans défauts ni lacunes).",
          "Constante d'Avogadro SI 2019 (6,02214076 × 10²³ mol⁻¹).",
        ],
        limitations: [
          "Ne prédit ni module d'Young, ni résistance mécanique, ni conductivité, ni température de fusion à partir de la seule maille.",
        ],
        now: context?.now,
      });

      const check = base.validateInput(input);
      if (!check.valid) {
        return {
          ok: false,
          error: check.issues.map((i: ValidationIssue) => i.message).join(" "),
          unsupported: false,
          metadata: finishMetadata(meta, "error", started),
        };
      }

      const r = await callWorker<CrystalLatticeResult>("crystal", input, context?.signal);
      if (!r.ok) {
        return {
          ok: false,
          error: r.error,
          unsupported: Boolean(r.unsupported),
          metadata: finishMetadata(meta, r.cancelled ? "cancelled" : "error", started),
        };
      }

      const extraWarnings =
        input.system === "rocksalt"
          ? ["Cristal ionique : les segments représentés relient les premiers voisins cation–anion et ne sont pas des liaisons covalentes."]
          : [];
      return {
        ok: true,
        value: r.data,
        metadata: { ...finishMetadata(meta, "completed", started), warnings: [...meta.warnings, ...extraWarnings] },
      };
    },
  };
}

export function createAppBioLabEngine(): ScientificEngine<BioLabInput, BioLabOutput> {
  const base = createBioLabEngine();
  const spec = { id: BIOLAB_ENGINE_ID, version: BIOLAB_ENGINE_VERSION, modelLevel: "L3" as const };

  return {
    ...base,
    async run(input: BioLabInput, context?: EngineContext): Promise<EngineResult<BioLabOutput>> {
      if (typeof Worker === "undefined") {
        return base.run(input, context);
      }
      const started = Date.now();
      const s = ALL_BIO_SCENARIOS.find((x) => x.id === input?.scenarioId);
      const meta = await startMetadata({
        engine: spec,
        method: `biolab-${input?.scenarioId ?? "unknown"} (Web Worker)`,
        input,
        assumptions: s ? s.disclosure.representedVariables : ["Modèle biologique éducatif abstrait."],
        limitations: s ? [...s.disclosure.validityLimits, s.disclosure.illustrationVsPrediction] : ["Module éducatif uniquement."],
        warnings: [
          "Simulation purement pédagogique et abstraite : aucun diagnostic médical, aucune posologie, aucun protocole biologique.",
        ],
        now: context?.now,
      });

      const check = base.validateInput(input);
      if (!check.valid) {
        return {
          ok: false,
          error: check.issues.map((i) => i.message).join(" "),
          unsupported: false,
          metadata: finishMetadata(meta, "error", started),
        };
      }

      const r = await callWorker<BioLabOutput>("biolab", input, context?.signal);
      if (!r.ok) {
        return {
          ok: false,
          error: r.error,
          unsupported: Boolean(r.unsupported),
          metadata: finishMetadata(meta, r.cancelled ? "cancelled" : "error", started),
        };
      }

      return {
        ok: true,
        value: r.data,
        metadata: finishMetadata(meta, "completed", started),
      };
    },
  };
}
