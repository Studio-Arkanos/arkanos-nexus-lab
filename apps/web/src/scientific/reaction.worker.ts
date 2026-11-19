/**
 * Web Worker dédié aux moteurs de la phase 3 (`equation-balancer` et `virtual-lab`).
 * Isolé du fil principal (Cahier des charges §6.3).
 */
import {
  balanceChemicalEquation,
  runVirtualExperiment,
  type EquationBalanceInput,
  type VirtualLabInput,
} from "@nexus-lab/reaction-engine";
import { elementRepository } from "./elementRepository";

export type ReactionWorkerRequest =
  | { id: number; op: "balance"; payload: EquationBalanceInput }
  | { id: number; op: "simulate"; payload: VirtualLabInput };

export type ReactionWorkerResponse =
  | { id: number; ok: true; data: unknown }
  | { id: number; ok: false; error: string; unsupported?: boolean };

self.onmessage = (event: MessageEvent<ReactionWorkerRequest>) => {
  const req = event.data;
  try {
    if (req.op === "balance") {
      const res = balanceChemicalEquation(req.payload.equation, elementRepository.symbolMap());
      if (res.ok) {
        self.postMessage({ id: req.id, ok: true, data: res.value } satisfies ReactionWorkerResponse);
      } else {
        self.postMessage({
          id: req.id,
          ok: false,
          error: res.error,
          unsupported: res.unsupported,
        } satisfies ReactionWorkerResponse);
      }
      return;
    }

    if (req.op === "simulate") {
      const data = runVirtualExperiment(req.payload);
      self.postMessage({ id: req.id, ok: true, data } satisfies ReactionWorkerResponse);
      return;
    }

    self.postMessage({
      id: (req as { id: number }).id,
      ok: false,
      error: "Opération Worker inconnue.",
    } satisfies ReactionWorkerResponse);
  } catch (err) {
    self.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : "Erreur dans le Worker de réaction.",
    } satisfies ReactionWorkerResponse);
  }
};
