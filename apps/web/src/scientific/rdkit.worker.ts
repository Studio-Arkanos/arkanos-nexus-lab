/**
 * Web Worker dédié à RDKit.js (WASM) — exécution hors du fil principal.
 * Prend en charge `ping`, `analyze` et `cancel` pour éviter tout blocage UI.
 */
import initRDKitModule from "@rdkit/rdkit";
import rdkitWasmUrl from "@rdkit/rdkit/RDKit_minimal.wasm?url";
import {
  analyzeWithRdkit,
  type RdkitModuleLike,
  type WorkerRequest,
  type WorkerResponse,
} from "@nexus-lab/molecular-engine";

let rdkitPromise: Promise<RdkitModuleLike | null> | null = null;
const cancelledIds = new Set<string>();

function loadRdkit(): Promise<RdkitModuleLike | null> {
  if (!rdkitPromise) {
    const loader = initRDKitModule as unknown as (opts?: { locateFile?: (file: string) => string }) => Promise<RdkitModuleLike>;
    rdkitPromise = loader({
      locateFile: (file) => (file.endsWith(".wasm") ? rdkitWasmUrl : file),
    }).catch(() => null);
  }
  return rdkitPromise;
}

const ctx = self as unknown as {
  onmessage: ((ev: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (msg: WorkerResponse) => void;
};

ctx.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  if (!req || typeof req !== "object") return;

  if (req.type === "cancel") {
    cancelledIds.add(req.requestId);
    return;
  }

  if (req.type === "ping") {
    const mod = await loadRdkit();
    if (!mod) {
      ctx.postMessage({ type: "pong", requestId: req.requestId, available: false, error: "Initialisation WASM RDKit impossible." });
      return;
    }
    ctx.postMessage({ type: "pong", requestId: req.requestId, available: true, rdkitVersion: mod.version() });
    return;
  }

  if (req.type === "analyze") {
    if (cancelledIds.has(req.requestId)) {
      cancelledIds.delete(req.requestId);
      return;
    }
    const mod = await loadRdkit();
    if (cancelledIds.has(req.requestId)) {
      cancelledIds.delete(req.requestId);
      return;
    }
    if (!mod) {
      ctx.postMessage({
        type: "result",
        requestId: req.requestId,
        result: { ok: false, error: "Moteur RDKit.js (WebAssembly) indisponible dans ce Web Worker.", unsupported: true },
      });
      return;
    }
    const result = analyzeWithRdkit(mod, req.payload);
    if (cancelledIds.has(req.requestId)) {
      cancelledIds.delete(req.requestId);
      return;
    }
    ctx.postMessage({ type: "result", requestId: req.requestId, result });
  }
};
