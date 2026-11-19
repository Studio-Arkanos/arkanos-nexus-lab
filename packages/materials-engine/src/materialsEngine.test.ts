import { describe, expect, it } from "vitest";
import { parseSdf } from "@nexus-lab/chemistry";
import { isCompleteMetadata } from "@nexus-lab/simulation-contracts";
import {
  CRYSTAL_LATTICE_SOLVER_ID,
  CURATED_MATERIALS,
  createCrystalLatticeEngine,
  findMaterialById,
} from "./index";

describe("@nexus-lab/materials-engine", () => {
  const engine = createCrystalLatticeEngine();

  it("catalogue 12 matériaux sourcés couvrant métaux, semi-conducteurs, céramiques, polymères et composites", () => {
    expect(CURATED_MATERIALS.length).toBeGreaterThanOrEqual(12);
    const categories = new Set(CURATED_MATERIALS.map((m) => m.category));
    expect(categories).toEqual(new Set(["metal", "semiconductor", "ceramic", "polymer", "composite"]));
    for (const m of CURATED_MATERIALS) {
      expect(m.sources.length).toBeGreaterThan(0);
      expect(m.properties.density_g_cm3.value).not.toBeNull();
      expect(m.safetyAndLimits.length).toBeGreaterThan(0);
    }
    expect(findMaterialById("silice-vitreuse")?.crystalLattice).toBeNull();
    expect(findMaterialById("cfrp-epoxy")?.properties.hardness.value).toBeNull();
  });

  it("calcule exactement la maille CFC du Cuivre (compacité 0,7405, densité théorique ≈ 8,93 g/cm³) et génère un SDF valide", async () => {
    const cu = findMaterialById("cuivre")!;
    const res = await engine.run({
      system: "fcc",
      a_A: cu.crystalLattice!.a_A,
      primarySymbol: "Cu",
      molarMassPrimary_g_mol: 63.546,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.metadata.engine).toBe(CRYSTAL_LATTICE_SOLVER_ID);
    expect(res.metadata.modelLevel).toBe("L2");
    expect(isCompleteMetadata(res.metadata)).toBe(true);
    expect(res.value.formulaUnitsZ).toBe(4);
    expect(res.value.coordinationNumber).toBe(12);
    expect(res.value.atomicPackingFactor).toBeCloseTo(0.7405, 3);
    expect(res.value.theoreticalDensity_g_cm3).toBeCloseTo(8.93, 1);
    const parsed = parseSdf(res.value.sdf3d);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.atoms.length).toBe(14);
  });

  it("calcule exactement le Silicium diamant (compacité 0,3401, densité ≈ 2,329 g/cm³)", async () => {
    const res = await engine.run({
      system: "diamond",
      a_A: 5.43102,
      primarySymbol: "Si",
      molarMassPrimary_g_mol: 28.085,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.atomicPackingFactor).toBeCloseTo(0.3401, 3);
    expect(res.value.theoreticalDensity_g_cm3).toBeCloseTo(2.329, 2);
  });

  it("calcule exactement la structure halite NaCl et le Titane HC", async () => {
    const nacl = await engine.run({
      system: "rocksalt",
      a_A: 5.6401,
      primarySymbol: "Na",
      secondarySymbol: "Cl",
      molarMassPrimary_g_mol: 22.99,
      molarMassSecondary_g_mol: 35.453,
      ionicRadii_A: { Na: 1.02, Cl: 1.81 },
    });
    expect(nacl.ok).toBe(true);
    if (nacl.ok) {
      expect(nacl.value.theoreticalDensity_g_cm3).toBeCloseTo(2.164, 2);
      expect(nacl.value.atoms.length).toBe(27);
      expect(nacl.metadata.warnings.some((w) => /ionique/i.test(w))).toBe(true);
    }

    const ti = await engine.run({
      system: "hcp",
      a_A: 2.9508,
      c_A: 4.6855,
      primarySymbol: "Ti",
      molarMassPrimary_g_mol: 47.867,
    });
    expect(ti.ok).toBe(true);
    if (ti.ok) {
      expect(ti.value.theoreticalDensity_g_cm3).toBeCloseTo(4.499, 2);
      expect(ti.value.atoms.length).toBe(17);
    }
  });

  it("rejette les paramètres invalides et annule proprement sur AbortSignal", async () => {
    const bad = await engine.run({
      system: "bcc",
      a_A: -2,
      primarySymbol: "Fe",
      molarMassPrimary_g_mol: 55.845,
    });
    expect(bad.ok).toBe(false);
    expect(bad.metadata.status).toBe("error");

    const ctrl = new AbortController();
    ctrl.abort();
    const aborted = await engine.run(
      { system: "sc", a_A: 3.3, primarySymbol: "Po", molarMassPrimary_g_mol: 209 },
      { signal: ctrl.signal },
    );
    expect(aborted.ok).toBe(false);
    expect(aborted.metadata.status).toBe("cancelled");
  });
});
