/**
 * Client asynchrone pour `reaction.worker.ts`.
 * - Navigateur (Web Worker disponible) : exécute équilibrage et simulation hors fil principal.
 * - Tests Node / happy-dom (sans Worker) : repli direct synchrone/async identique.
 */
import type { ChemicalElement } from "@nexus-lab/domain";
import {
  balanceChemicalEquation,
  createEquationBalancerEngine,
  createVirtualLabEngine,
  EQUATION_BALANCER_ID,
  EQUATION_BALANCER_VERSION,
  parseChemicalEquation,
  runVirtualExperiment,
  VIRTUAL_EXPERIMENTS,
  VIRTUAL_LAB_ENGINE_ID,
  VIRTUAL_LAB_ENGINE_VERSION,
  type EquationBalanceInput,
  type EquationBalanceOutput,
  type VirtualLabInput,
  type VirtualLabOutput,
} from "@nexus-lab/reaction-engine";
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
} from "@nexus-lab/simulation-contracts";
import type { ReactionWorkerRequest, ReactionWorkerResponse } from "./reaction.worker";

let nextRequestId = 1;
let sharedWorker: Worker | null = null;
const pending = new Map<
  number,
  { resolve: (res: ReactionWorkerResponse) => void; reject: (err: Error) => void }
>();

function getWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL("./reaction.worker.ts", import.meta.url), { type: "module" });
    sharedWorker.onmessage = (ev: MessageEvent<ReactionWorkerResponse>) => {
      const msg = ev.data;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      entry.resolve(msg);
    };
    sharedWorker.onerror = (ev) => {
      const err = new Error(ev.message || "Erreur du Web Worker réactions.");
      for (const [, p] of pending) p.reject(err);
      pending.clear();
      sharedWorker?.terminate();
      sharedWorker = null;
    };
  }
  return sharedWorker;
}

async function callWorker<T>(
  op: ReactionWorkerRequest["op"],
  payload: ReactionWorkerRequest["payload"],
  signal?: AbortSignal,
): Promise<{ ok: true; data: T } | { ok: false; error: string; unsupported?: boolean; cancelled?: boolean }> {
  if (signal?.aborted) return { ok: false, error: "Calcul annulé.", cancelled: true };
  const w = getWorker();
  if (!w) {
    if (op === "balance") {
      const r = balanceChemicalEquation((payload as EquationBalanceInput).equation);
      return r.ok ? { ok: true, data: r.value as unknown as T } : { ok: false, error: r.error, unsupported: r.unsupported };
    }
    return { ok: true, data: runVirtualExperiment(payload as VirtualLabInput) as unknown as T };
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
      op === "balance"
        ? { id, op: "balance", payload: payload as EquationBalanceInput }
        : { id, op: "simulate", payload: payload as VirtualLabInput }
    ) satisfies ReactionWorkerRequest;
    w.postMessage(req);
  });
}

export function createAppBalancerEngine(
  elementsBySymbol: Map<string, ChemicalElement>,
): ScientificEngine<EquationBalanceInput, EquationBalanceOutput> {
  const base = createEquationBalancerEngine(elementsBySymbol);
  const spec = { id: EQUATION_BALANCER_ID, version: EQUATION_BALANCER_VERSION, modelLevel: "L1" as const };

  return {
    ...base,
    async run(input: EquationBalanceInput, context?: EngineContext): Promise<EngineResult<EquationBalanceOutput>> {
      if (typeof Worker === "undefined") {
        return base.run(input, context);
      }
      const started = Date.now();
      const eq = typeof input?.equation === "string" ? input.equation.trim() : "";
      const meta = await startMetadata({
        engine: spec,
        method: "rref-bigint-nullspace-v1 (Web Worker) : résolution exacte de Ax = 0 sur Q(BigInt)",
        input: { equation: eq },
        units: { coefficients: "1", molarMass: "g/mol", charge: "e" },
        assumptions: [
          "Exécution isolée dans un Web Worker sans bloquer l'interface.",
          "Conservation exacte des éléments et de la charge électrique.",
        ],
        limitations: [
          "Vérifie uniquement la conservation algébrique ; n'évalue pas la thermodynamique ni la cinétique.",
          "Bloque par conception toute requête opératoire ou substance dangereuse réglementée.",
        ],
        warnings: ["Équilibrage mathématique ≠ faisabilité thermodynamique ou expérimentale."],
        now: context?.now,
      });

      const parsed = parseChemicalEquation(eq);
      if (!parsed.ok) {
        return {
          ok: false,
          error: parsed.error,
          unsupported: Boolean(parsed.unsupported),
          metadata: finishMetadata(meta, parsed.unsupported ? "unsupported" : "error", started),
        };
      }

      const r = await callWorker<EquationBalanceOutput>("balance", { equation: eq }, context?.signal);
      if (!r.ok) {
        return {
          ok: false,
          error: r.error,
          unsupported: Boolean(r.unsupported),
          metadata: finishMetadata(meta, r.cancelled ? "cancelled" : r.unsupported ? "unsupported" : "error", started),
        };
      }

      return { ok: true, value: r.data, metadata: finishMetadata(meta, "completed", started) };
    },
  };
}

export function createAppVirtualLabEngine(): ScientificEngine<VirtualLabInput, VirtualLabOutput> {
  const base = createVirtualLabEngine();
  const spec = { id: VIRTUAL_LAB_ENGINE_ID, version: VIRTUAL_LAB_ENGINE_VERSION, modelLevel: "L3" as const };

  return {
    ...base,
    async run(input: VirtualLabInput, context?: EngineContext): Promise<EngineResult<VirtualLabOutput>> {
      if (typeof Worker === "undefined") {
        return base.run(input, context);
      }
      const started = Date.now();
      const def = VIRTUAL_EXPERIMENTS.find((e) => e.id === input?.experimentId);
      const meta = await startMetadata({
        engine: spec,
        method: def ? `virtual-lab-v1 (Web Worker):${def.id}` : "virtual-lab-v1 (Web Worker)",
        input,
        assumptions: def ? [def.modelFormula, ...def.limitsFr] : [],
        limitations: [
          "Expériences entièrement virtuelles et idéalisées.",
          "Ne constitue ni un protocole pratique ni une validation expérimentale réelle.",
        ],
        now: context?.now,
      });

      const validation = base.validateInput(input);
      if (!validation.valid) {
        return {
          ok: false,
          error: validation.issues.map((i) => i.message).join(" "),
          unsupported: false,
          metadata: finishMetadata(meta, "error", started),
        };
      }

      const r = await callWorker<VirtualLabOutput>("simulate", input, context?.signal);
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
        metadata: { ...finishMetadata(meta, "completed", started), warnings: [r.data.educationalDisclaimer] },
      };
    },
  };
}
