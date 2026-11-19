import type { CalculationStatus } from "@nexus-lab/simulation-contracts";
import { analyzeWithRdkit } from "./rdkitCore";
import type { RdkitAnalyzeInput, RdkitCoreResult, RdkitModuleLike, RdkitRunner } from "./rdkitTypes";

export type WorkerRequest =
  | { type: "ping"; requestId: string }
  | { type: "analyze"; requestId: string; payload: RdkitAnalyzeInput }
  | { type: "cancel"; requestId: string };

export type WorkerResponse =
  | { type: "pong"; requestId: string; available: boolean; rdkitVersion?: string; error?: string }
  | { type: "result"; requestId: string; result: RdkitCoreResult };

export interface WorkerLike {
  postMessage(message: WorkerRequest): void;
  terminate(): void;
  onmessage: ((ev: { data: WorkerResponse }) => void) | null;
  onerror: ((ev: { message?: string }) => void) | null;
}

const DEFAULT_TIMEOUT_MS = 20_000;

function makeReqId(): string {
  return `rk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Runner direct (Node, Vitest, ou environnement sans Web Worker) avec support d'annulation `AbortSignal`. */
export function createDirectRdkitRunner(loadRdkit: () => Promise<RdkitModuleLike | null>): RdkitRunner {
  let cached: Promise<RdkitModuleLike | null> | null = null;
  const getModule = () => {
    if (!cached) {
      cached = loadRdkit().catch(() => null);
    }
    return cached;
  };

  return {
    async isAvailable() {
      const m = await getModule();
      return m !== null;
    },
    async analyze(input, options) {
      options?.onStatusChange?.("pending");
      if (options?.signal?.aborted) {
        options?.onStatusChange?.("cancelled");
        return { ok: false, error: "Calcul annulé avant exécution.", unsupported: false };
      }
      const mod = await getModule();
      if (options?.signal?.aborted) {
        options?.onStatusChange?.("cancelled");
        return { ok: false, error: "Calcul annulé.", unsupported: false };
      }
      if (!mod) {
        options?.onStatusChange?.("unsupported");
        return { ok: false, error: "RDKit.js (WebAssembly) indisponible dans cet environnement.", unsupported: true };
      }
      options?.onStatusChange?.("running");
      return analyzeWithRdkit(mod, input);
    },
    dispose() {
      cached = null;
    },
  };
}

/**
 * Runner Web Worker pour exécuter RDKit.js hors du fil principal :
 * - file de requêtes avec statuts `pending` → `running` → `completed` / `cancelled` ;
 * - annulation réelle via `AbortSignal` (envoie `{ type: "cancel", requestId }`) ;
 * - reprise sur erreur/timeout sans bloquer l'interface.
 */
export function createWorkerRdkitRunner(createWorker: () => WorkerLike, timeoutMs = DEFAULT_TIMEOUT_MS): RdkitRunner {
  let worker: WorkerLike | null = null;
  let availabilityProbe: Promise<boolean> | null = null;

  const pending = new Map<
    string,
    {
      resolve: (res: WorkerResponse) => void;
      timer: ReturnType<typeof setTimeout>;
      onStatusChange?: (status: CalculationStatus) => void;
    }
  >();

  const rejectAll = (reason: string) => {
    for (const [requestId, entry] of pending.entries()) {
      clearTimeout(entry.timer);
      entry.resolve({
        type: "result",
        requestId,
        result: { ok: false, error: reason, unsupported: false },
      });
    }
    pending.clear();
  };

  const ensureWorker = (): WorkerLike => {
    if (worker) return worker;
    const w = createWorker();
    w.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== "object" || !("requestId" in msg)) return;
      const entry = pending.get(msg.requestId);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(msg.requestId);
      entry.resolve(msg);
    };
    w.onerror = (ev) => {
      const message = ev?.message ? `Erreur du Web Worker RDKit : ${ev.message}` : "Erreur inattendue du Web Worker RDKit.";
      rejectAll(message);
      worker = null;
      availabilityProbe = null;
    };
    worker = w;
    return w;
  };

  const send = (
    req: WorkerRequest,
    signal?: AbortSignal,
    onStatusChange?: (status: CalculationStatus) => void,
  ): Promise<WorkerResponse> => {
    return new Promise((resolve) => {
      onStatusChange?.("pending");
      if (signal?.aborted) {
        onStatusChange?.("cancelled");
        resolve({
          type: "result",
          requestId: req.requestId,
          result: { ok: false, error: "Calcul annulé avant envoi.", unsupported: false },
        });
        return;
      }

      const w = ensureWorker();
      const cleanupAbort = () => {
        signal?.removeEventListener("abort", onAbort);
      };
      const onAbort = () => {
        const entry = pending.get(req.requestId);
        if (!entry) return;
        clearTimeout(entry.timer);
        pending.delete(req.requestId);
        cleanupAbort();
        try {
          w.postMessage({ type: "cancel", requestId: req.requestId });
        } catch {
          // ignore
        }
        onStatusChange?.("cancelled");
        resolve({
          type: "result",
          requestId: req.requestId,
          result: { ok: false, error: "Calcul annulé.", unsupported: false },
        });
      };

      const timer = setTimeout(() => {
        pending.delete(req.requestId);
        cleanupAbort();
        resolve({
          type: "result",
          requestId: req.requestId,
          result: { ok: false, error: "Délai dépassé dans le Web Worker RDKit.", unsupported: false },
        });
      }, timeoutMs);

      pending.set(req.requestId, {
        resolve: (res) => {
          cleanupAbort();
          resolve(res);
        },
        timer,
        onStatusChange,
      });

      signal?.addEventListener("abort", onAbort, { once: true });
      onStatusChange?.("running");
      w.postMessage(req);
    });
  };

  return {
    async isAvailable() {
      if (typeof WebAssembly === "undefined") return false;
      if (!availabilityProbe) {
        availabilityProbe = send({ type: "ping", requestId: makeReqId() })
          .then((res) => (res.type === "pong" ? res.available : false))
          .catch(() => false);
      }
      return availabilityProbe;
    },
    async analyze(payload, options) {
      if (options?.signal?.aborted) {
        options?.onStatusChange?.("cancelled");
        return { ok: false, error: "Calcul annulé.", unsupported: false };
      }
      const res = await send({ type: "analyze", requestId: makeReqId(), payload }, options?.signal, options?.onStatusChange);
      if (res.type !== "result") {
        return { ok: false, error: "Réponse inattendue du Web Worker.", unsupported: false };
      }
      return res.result;
    },
    dispose() {
      rejectAll("Worker arrêté.");
      worker?.terminate();
      worker = null;
      availabilityProbe = null;
    },
  };
}
