/**
 * Client du Web Worker RDKit.js pour l'application Web.
 * - Navigateur (Web Worker disponible) : exécute RDKit.js exclusivement dans `rdkit.worker.ts` (aucun JS RDKit chargé sur le fil principal).
 * - Tests Node / happy-dom (sans Worker) : import dynamique paresseux avec repli direct.
 */
import {
  createDirectRdkitRunner,
  createWorkerRdkitRunner,
  type RdkitModuleLike,
  type RdkitRunner,
  type WorkerLike,
} from "@nexus-lab/molecular-engine";

function createBrowserWorker(): WorkerLike {
  return new Worker(new URL("./rdkit.worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike;
}

async function loadDirectRdkit(): Promise<RdkitModuleLike | null> {
  if (typeof WebAssembly === "undefined") return null;
  const mod = await import("@rdkit/rdkit");
  const candidate = (mod as unknown as { default?: unknown }).default ?? mod;
  const loader = (
    typeof candidate === "function" ? candidate : (candidate as { default?: unknown }).default
  ) as ((opts?: { locateFile?: (file: string) => string }) => Promise<RdkitModuleLike>) | undefined;
  return loader ? loader() : null;
}

export function createAppRdkitRunner(): RdkitRunner {
  if (typeof Worker !== "undefined") {
    return createWorkerRdkitRunner(createBrowserWorker);
  }
  return createDirectRdkitRunner(loadDirectRdkit);
}

export const rdkitRunner: RdkitRunner = createAppRdkitRunner();
