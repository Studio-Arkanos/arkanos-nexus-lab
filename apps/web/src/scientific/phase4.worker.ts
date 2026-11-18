/**
 * Web Worker dédié aux moteurs de la phase 4 (`crystal-lattice-solver` et `biolab-simulator`).
 * Isolé du fil principal (Cahier des charges §6.3).
 */
import { runBioLabSync, validateBioLabInput, type BioLabInput } from "@nexus-lab/biolab-engine";
import { solveCrystalLatticeSync, validateCrystalLatticeInput, type CrystalLatticeInput } from "@nexus-lab/materials-engine";

export type Phase4WorkerRequest =
  | { id: number; op: "crystal"; payload: CrystalLatticeInput }
  | { id: number; op: "biolab"; payload: BioLabInput };

export type Phase4WorkerResponse =
  | { id: number; ok: true; data: unknown }
  | { id: number; ok: false; error: string; unsupported?: boolean };

self.onmessage = (event: MessageEvent<Phase4WorkerRequest>) => {
  const req = event.data;
  try {
    if (req.op === "crystal") {
      const check = validateCrystalLatticeInput(req.payload);
      if (!check.valid) {
        self.postMessage({
          id: req.id,
          ok: false,
          error: check.issues.map((i) => i.message).join(" "),
        } satisfies Phase4WorkerResponse);
        return;
      }
      const data = solveCrystalLatticeSync(req.payload);
      self.postMessage({ id: req.id, ok: true, data } satisfies Phase4WorkerResponse);
      return;
    }

    if (req.op === "biolab") {
      const check = validateBioLabInput(req.payload);
      if (!check.valid) {
        self.postMessage({
          id: req.id,
          ok: false,
          error: check.issues.map((i) => i.message).join(" "),
        } satisfies Phase4WorkerResponse);
        return;
      }
      const data = runBioLabSync(req.payload);
      self.postMessage({ id: req.id, ok: true, data } satisfies Phase4WorkerResponse);
      return;
    }

    self.postMessage({
      id: (req as { id: number }).id,
      ok: false,
      error: "Opération Worker phase 4 inconnue.",
    } satisfies Phase4WorkerResponse);
  } catch (err) {
    self.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : "Erreur dans le Worker phase 4.",
    } satisfies Phase4WorkerResponse);
  }
};
