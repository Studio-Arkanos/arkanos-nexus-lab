import { describe, expect, it } from "vitest";
import { bondOrderSummary, parseSdf } from "./sdf";
import water from "@data/reference-compounds/records/eau.json";
import aspirin from "@data/reference-compounds/records/aspirine.json";

describe("parseSdf", () => {
  it("lit la structure 2D de l'eau (PubChem)", () => {
    const r = parseSdf(water.structures.sdf2d as string);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.atoms).toHaveLength(3);
      expect(r.value.bonds).toHaveLength(2);
      expect(r.value.elementCounts).toEqual({ O: 1, H: 2 });
      expect(r.value.formalCharge).toBe(0);
      expect(r.value.dimension).toBe("2D");
    }
  });
  it("lit le conformère 3D de l'aspirine", () => {
    const r = parseSdf(aspirin.structures.sdf3d as string);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.atoms).toHaveLength(21);
      expect(r.value.elementCounts).toEqual({ C: 9, H: 8, O: 4 });
      expect(r.value.dimension).toBe("3D");
      const s = bondOrderSummary(r.value);
      expect(Object.values(s).reduce((a, b) => a + b, 0)).toBe(r.value.bonds.length);
    }
  });
  it("refuse les fichiers vides, tronqués ou V3000", () => {
    expect(parseSdf("").ok).toBe(false);
    expect(parseSdf("x\ny\nz\n  3  2  0     0  0  0  0  0  0999 V2000\n").ok).toBe(false);
    const v3 = parseSdf("t\np\n\n  0  0  0     0  0            999 V3000\n");
    expect(v3.ok).toBe(false);
    if (!v3.ok) expect(v3.unsupported).toBe(true);
  });
  it("refuse une liaison hors domaine", () => {
    const bad = ["t", "p", "", "  1  1  0     0  0  0  0  0  0999 V2000",
      "    0.0000    0.0000    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0",
      "  1  2  1  0  0  0  0", "M  END", "$$$$"].join("\n");
    expect(parseSdf(bad).ok).toBe(false);
  });
});
