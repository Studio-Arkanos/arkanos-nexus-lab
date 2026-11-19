import initRDKitModule from "@rdkit/rdkit";
import { describe, expect, it } from "vitest";
import elementsDataset from "../../../scientific-data/periodic-table/elements.json";
import type { ChemicalElement } from "@nexus-lab/domain";
import { parseSdf } from "@nexus-lab/chemistry";
import { isCompleteMetadata, type CalculationStatus } from "@nexus-lab/simulation-contracts";
import { EXACT_MASS_FIXTURES, STRUCTURE_VALIDATION_FIXTURES } from "@nexus-lab/test-fixtures";
import {
  analyzeStereo,
  analyzeStereoAsync,
  analyzeWithRdkit,
  createDirectRdkitRunner,
  createMassEngine,
  createRdkitEngine,
  createWorkerRdkitRunner,
  parseMolecule,
  parseMoleculeAsync,
  validateValence,
  validateValenceAsync,
  type RdkitModuleLike,
  type WorkerLike,
  type WorkerRequest,
  type WorkerResponse,
} from "./index";

const elementsMap = new Map<string, ChemicalElement>(
  (elementsDataset.elements as ChemicalElement[]).map((el) => [el.symbol, el]),
);

async function loadNodeRdkit(): Promise<RdkitModuleLike> {
  const fn = initRDKitModule as unknown as () => Promise<RdkitModuleLike>;
  return fn();
}

const nodeRunner = createDirectRdkitRunner(loadNodeRdkit);

describe("@nexus-lab/molecular-engine avec @rdkit/rdkit WASM réel", () => {
  it("charge RDKit MinimalLib et concorde avec les masses exactes PubChem", async () => {
    expect(await nodeRunner.isAvailable()).toBe(true);
    const engine = createRdkitEngine(nodeRunner, elementsMap, "PubChem test");
    expect(await engine.isAvailable()).toBe(true);

    for (const fix of EXACT_MASS_FIXTURES) {
      const res = await engine.run({ text: fix.smiles, format: "smiles" });
      expect(res.ok, fix.id).toBe(true);
      if (!res.ok) continue;
      expect(isCompleteMetadata(res.metadata)).toBe(true);
      expect(res.metadata.status).toBe("completed");
      expect(res.metadata.modelLevel).toBe("L2");
      expect(res.value.exactMass).not.toBeNull();
      expect(Math.abs(res.value.exactMass! - fix.expectedExactMass), fix.id).toBeLessThan(fix.tolerance);
      expect(res.value.formula).toBe(fix.formula);
      expect(res.value.molarMass).not.toBeNull();
      expect(res.value.svg).toContain("<svg");
      expect(res.value.inchi).toMatch(/^InChI=1S\//);
      expect(res.value.inchikey).toMatch(/^[A-Z]{14}-[A-Z]{10}-[A-Z]$/);
    }
  });

  it("valide les structures, la stéréochimie CIP, V3000, les erreurs de valence et le refus InChI", async () => {
    const engine = createRdkitEngine(nodeRunner, elementsMap, "PubChem test");

    for (const fix of STRUCTURE_VALIDATION_FIXTURES) {
      const res = await engine.run({ text: fix.input, format: fix.format });
      expect(res.ok, fix.id).toBe(fix.expectedValid);
      if (fix.expectedUnsupported) {
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.unsupported).toBe(true);
          expect(res.metadata.status).toBe("unsupported");
        }
      } else if (!fix.expectedValid) {
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.unsupported).toBe(false);
          expect(res.error).toMatch(/valence|syntaxe|cycle/i);
        }
      } else if (res.ok && fix.expectedStereo) {
        if (fix.expectedStereo.chiralCenters) {
          for (const [idx, cfg] of fix.expectedStereo.chiralCenters) {
            expect(res.value.stereo?.chiralCenters).toContainEqual({ atomIndex: idx, configuration: cfg });
          }
        }
        if (fix.expectedStereo.bondStereo) {
          for (const [a, b, cfg] of fix.expectedStereo.bondStereo) {
            expect(res.value.stereo?.bondStereo).toContainEqual({ atomA: a, atomB: b, configuration: cfg });
          }
        }
      }
    }
  });

  it("MoleculeParser et MoleculeValidator transforment les appels async en résultats vérifiés", async () => {
    const parsedSmiles = await parseMoleculeAsync("CC(=O)O", { format: "smiles", runner: nodeRunner });
    expect(parsedSmiles.ok).toBe(true);
    if (parsedSmiles.ok) {
      expect(parsedSmiles.value.atoms.length).toBe(4);
      expect(parsedSmiles.value.elementCounts).toEqual({ C: 2, O: 2 });
    }

    const valenceOk = await validateValenceAsync("CCO", { runner: nodeRunner, format: "smiles" });
    expect(valenceOk.ok && valenceOk.value.valid).toBe(true);

    const valenceBad = await validateValenceAsync("C(C)(C)(C)(C)C", { runner: nodeRunner, format: "smiles" });
    expect(valenceBad.ok).toBe(true);
    if (valenceBad.ok) {
      expect(valenceBad.value.valid).toBe(false);
      expect(valenceBad.value.diagnostics[0]).toMatch(/Valence dépassée/i);
    }

    const stereo = await analyzeStereoAsync("C[C@H](O)C(=O)O", { runner: nodeRunner, format: "smiles" });
    expect(stereo.ok).toBe(true);
    if (stereo.ok) {
      expect(stereo.value.chiralCenters[0]).toEqual({ atomIndex: 1, configuration: "(S)" });
    }

    // Signatures synchrones historiques préservées + utilisation optionnelle avec instance RDKit
    const rdkit = await loadNodeRdkit();
    const syncSmiles = parseMolecule("CCO", "smiles", rdkit);
    expect(syncSmiles.ok).toBe(true);
    const molV2k = parseSdf(analyzeWithRdkit(rdkit, { text: "C[C@H](O)C(=O)O", format: "smiles" }).ok ? (analyzeWithRdkit(rdkit, { text: "C[C@H](O)C(=O)O", format: "smiles" }) as { ok: true; value: { molblockV2000: string } }).value.molblockV2000 : "");
    if (molV2k.ok) {
      expect(validateValence(molV2k.value, rdkit).ok).toBe(true);
      expect(analyzeStereo(molV2k.value, rdkit).ok).toBe(true);
      // Sans RDKit en synchrone -> unsupported explicite
      const noRdkit = validateValence(molV2k.value);
      expect(noRdkit.ok).toBe(false);
      if (!noRdkit.ok) expect(noRdkit.unsupported).toBe(true);
    }
  });

  it("gère Web Worker simulé : statuts pending/running, annulation AbortSignal (cancelled) et dégradation sans WASM", async () => {
    const rdkit = await loadNodeRdkit();
    const statuses: CalculationStatus[] = [];
    const cancelledIds: string[] = [];

    const mockWorker = (): WorkerLike => {
      const w: WorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage(req: WorkerRequest) {
          if (req.type === "ping") {
            queueMicrotask(() => w.onmessage?.({ data: { type: "pong", requestId: req.requestId, available: true, rdkitVersion: rdkit.version() } }));
            return;
          }
          if (req.type === "cancel") {
            cancelledIds.push(req.requestId);
            return;
          }
          if (req.type === "analyze") {
            setTimeout(() => {
              const res = analyzeWithRdkit(rdkit, req.payload);
              const resp: WorkerResponse = { type: "result", requestId: req.requestId, result: res };
              w.onmessage?.({ data: resp });
            }, 35);
          }
        },
        terminate() {},
      };
      return w;
    };

    const workerRunner = createWorkerRdkitRunner(mockWorker);
    expect(await workerRunner.isAvailable()).toBe(true);

    const okRes = await workerRunner.analyze(
      { text: "CCO", format: "smiles" },
      { onStatusChange: (s) => statuses.push(s) },
    );
    expect(okRes.ok).toBe(true);
    expect(statuses).toEqual(["pending", "running"]);

    // Annulation en vol via AbortController
    const ctrl = new AbortController();
    const cancelStatuses: CalculationStatus[] = [];
    const inflight = workerRunner.analyze(
      { text: "CC(=O)Oc1ccccc1C(=O)O", format: "smiles" },
      { signal: ctrl.signal, onStatusChange: (s) => cancelStatuses.push(s) },
    );
    ctrl.abort();
    const cancelledRes = await inflight;
    expect(cancelledRes.ok).toBe(false);
    expect(cancelStatuses).toContain("cancelled");
    expect(cancelledIds.length).toBe(1);

    // Moteur complet avec AbortSignal déjà annulé
    const engine = createRdkitEngine(workerRunner, elementsMap, "PubChem");
    const c2 = new AbortController();
    c2.abort();
    const engCancelled = await engine.run({ text: "CCO" }, { signal: c2.signal });
    expect(engCancelled.ok).toBe(false);
    expect(engCancelled.metadata.status).toBe("cancelled");

    // Sans WASM -> unsupported propre
    const unavailableRunner = createDirectRdkitRunner(async () => null);
    const unavailableEngine = createRdkitEngine(unavailableRunner, elementsMap, "PubChem");
    expect(await unavailableEngine.isAvailable()).toBe(false);
    const uRes = await unavailableEngine.run({ text: "CCO" });
    expect(uRes.ok).toBe(false);
    if (!uRes.ok) {
      expect(uRes.unsupported).toBe(true);
      expect(uRes.metadata.status).toBe("unsupported");
    }

    workerRunner.dispose();
  });

  it("nexus-mass 1.1.0 fournit la composition massique (%) avec métadonnées complètes", async () => {
    const massEngine = createMassEngine(elementsMap, "PubChem test");
    expect(massEngine.version).toBe("1.1.0");
    const r = await massEngine.run({ formula: "H2O" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(isCompleteMetadata(r.metadata)).toBe(true);
    expect(r.metadata.units.massPercent).toBe("%");
    expect(r.value.contributions.find((c) => c.symbol === "O")?.massPercent).toBeCloseTo(88.81, 1);
  });
});
