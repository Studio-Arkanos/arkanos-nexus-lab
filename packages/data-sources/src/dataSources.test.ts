import { describe, expect, it } from "vitest";
import { InMemoryCompoundCache, PubChemDataProvider } from "./index";

describe("@nexus-lab/data-sources (PubChemDataProvider)", () => {
  it("résout un nom → CID → fiche, met en cache daté et sert le cache hors ligne ensuite", async () => {
    const calls: string[] = [];
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.toLowerCase().includes("/compound/name/ibuprofen/cids/")) {
        return new Response(JSON.stringify({ IdentifierList: { CID: [3672] } }), { status: 200 });
      }
      if (url.includes("/compound/cid/3672/property/")) {
        return new Response(
          JSON.stringify({
            PropertyTable: {
              Properties: [
                {
                  CID: 3672,
                  Title: "Ibuprofen",
                  IUPACName: "2-[4-(2-methylpropyl)phenyl]propanoic acid",
                  MolecularFormula: "C13H18O2",
                  MolecularWeight: "206.28",
                  ExactMass: "206.130679813",
                  MonoisotopicMass: "206.130679813",
                  SMILES: "CC(C)Cc1ccc(C(C)C(=O)O)cc1",
                  InChIKey: "HEFNNWSXXWATRW-UHFFFAOYSA-N",
                  Charge: 0,
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/compound/cid/3672/record/SDF")) {
        return new Response(
          "\n  PubChem  2D\n\n  1  0  0     0  0  0  0  0  0999 V2000\n    0.0000    0.0000    0.0000 C   0  0  0  0  0  0\nM  END\n",
          { status: 200 },
        );
      }
      return new Response("Not found", { status: 404 });
    };

    let online = true;
    const cache = new InMemoryCompoundCache();
    const provider = new PubChemDataProvider({
      cache,
      fetchImpl: fetchMock,
      minIntervalMs: 0,
      now: () => new Date("2026-11-15T12:00:00.000Z"),
    });

    const first = await provider.lookup("Ibuprofen", { isOnline: () => online });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.fromCache).toBe(false);
    expect(first.record.cid).toBe(3672);
    expect(first.record.formula).toBe("C13H18O2");
    expect(first.record.provenance.retrievedAt).toBe("2026-11-15T12:00:00.000Z");
    expect(calls).toHaveLength(3);

    // Hors ligne ensuite : la même requête vient du cache local daté sans appel réseau
    online = false;
    const second = await provider.lookup("ibuprofen", { isOnline: () => online });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.fromCache).toBe(true);
    expect(second.cachedAt).toBe("2026-11-15T12:00:00.000Z");
    expect(calls).toHaveLength(3);

    // Hors ligne sur un composé absent du cache : erreur explicite « offline »
    const missing = await provider.lookup("paracetamol", { isOnline: () => false });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.reason).toBe("offline");
  });

  it("gère les réponses 429 (quota) et l'annulation par AbortSignal", async () => {
    const provider = new PubChemDataProvider({
      minIntervalMs: 0,
      fetchImpl: async () => new Response("Too Many Requests", { status: 429 }),
    });
    const throttled = await provider.lookup("caffeine", { isOnline: () => true });
    expect(throttled.ok).toBe(false);
    if (!throttled.ok) expect(throttled.reason).toBe("rate_limited");

    const ctrl = new AbortController();
    ctrl.abort();
    const cancelled = await provider.lookup("caffeine", { signal: ctrl.signal, isOnline: () => true });
    expect(cancelled.ok).toBe(false);
    if (!cancelled.ok) expect(cancelled.reason).toBe("cancelled");
  });

  it("respecte l'espacement minimal entre requêtes (limitation de débit)", async () => {
    const timestamps: number[] = [];
    const provider = new PubChemDataProvider({
      minIntervalMs: 35,
      fetchImpl: async () => {
        timestamps.push(Date.now());
        return new Response(JSON.stringify({ IdentifierList: { CID: [962] } }), { status: 200 });
      },
    });
    await provider.lookup("962", { isOnline: () => true });
    await provider.lookup("702", { isOnline: () => true });
    expect(timestamps.length).toBeGreaterThanOrEqual(2);
    expect(timestamps[timestamps.length - 1]! - timestamps[0]!).toBeGreaterThanOrEqual(25);
  });
});
