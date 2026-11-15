import { describe, expect, it } from "vitest";
import { FRAMING_PADDING_A, THREEDMOL_MIN_FIT_A, angleDeg, bondLengths, distance, extentOf, framing, measure } from "./geometry3d";
import { parseSdf } from "./sdf";
import water from "@data/reference-compounds/records/eau.json";

describe("géométrie 3D (mesures et cadrage)", () => {
  it("distance et angle : valeurs exactes sur des points de référence", () => {
    expect(distance({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 })).toBe(5);
    expect(angleDeg({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })).toBeCloseTo(90, 10);
    expect(angleDeg({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: -1, y: 0, z: 0 })).toBeCloseTo(180, 10);
    // vecteur nul → non défini (pas d'estimation)
    expect(angleDeg({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toBeNull();
  });

  it("measure : 2 atomes → distance, 3 atomes → angle au 2e atome, sinon null", () => {
    const a = { index: 1, symbol: "O", x: 0, y: 0, z: 0 };
    const b = { index: 2, symbol: "H", x: 0.96, y: 0, z: 0 };
    const c = { index: 3, symbol: "H", x: 0, y: 0.96, z: 0 };
    expect(measure([a])).toBeNull();
    const d = measure([a, b]);
    expect(d?.kind).toBe("distance");
    expect(d?.value).toBeCloseTo(0.96, 10);
    expect(d?.unit).toBe("Å");
    const ang = measure([b, a, c]);
    expect(ang?.kind).toBe("angle");
    expect(ang?.value).toBeCloseTo(90, 10);
    expect(ang?.unit).toBe("°");
    expect(measure([a, b, c, a])).toBeNull();
  });

  it("extentOf : centre, rayon et diagonale de la boîte englobante", () => {
    expect(extentOf([])).toBeNull();
    const e = extentOf([
      { x: -1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 2, z: 0 },
    ])!;
    expect(e.center).toEqual({ x: 0, y: 1, z: 0 });
    expect(e.radius).toBeCloseTo(Math.hypot(1, 1), 10);
    expect(e.diagonal).toBeCloseTo(Math.hypot(2, 2), 10);
  });

  it("bondLengths : l'eau PubChem (conformère) a deux liaisons O–H d'environ 0,96–0,97 Å", () => {
    const p = parseSdf(water.structures.sdf3d as string);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const bonds = bondLengths(p.value);
    expect(bonds).toHaveLength(2);
    for (const b of bonds) {
      expect([b.a.symbol, b.b.symbol].sort()).toEqual(["H", "O"]);
      expect(b.length).toBeGreaterThan(0.94);
      expect(b.length).toBeLessThan(0.99);
    }
  });

  it("framing : reproduit la règle de 3Dmol.js (demi-hauteur max(5 Å, rayon)) et vise rayon + sphère + aération", () => {
    expect(framing(null).zoomFactor).toBe(1);
    // Petite molécule (rayon 0,8 Å) en boules-bâtons : 3Dmol cadre 5 Å, on veut 0,8 + 0,41 + 0,6 → facteur ≈ 2,76
    const small = extentOf([
      { x: -0.8, y: 0, z: 0 },
      { x: 0.8, y: 0, z: 0 },
    ])!;
    const expectedSmall = THREEDMOL_MIN_FIT_A / (0.8 + 0.41 + FRAMING_PADDING_A);
    expect(framing(small, 0.41).zoomFactor).toBeCloseTo(expectedSmall, 2);
    // Même molécule en espace rempli (sphères de 1,52 Å) : facteur plus faible, les sphères doivent tenir dans le cadre.
    expect(framing(small, 1.52).zoomFactor).toBeLessThan(framing(small, 0.41).zoomFactor);
    // Grosse structure (rayon 12 Å) : 3Dmol cadre déjà 12 Å ; avec sphères de 1,8 Å le facteur passe sous 1.
    const big = extentOf([
      { x: -12, y: 0, z: 0 },
      { x: 12, y: 0, z: 0 },
    ])!;
    expect(framing(big, 1.8).zoomFactor).toBeCloseTo(12 / (12 + 1.8 + FRAMING_PADDING_A), 2);
    // Bornes
    expect(framing(extentOf([{ x: 0, y: 0, z: 0 }])!, 0).zoomFactor).toBeLessThanOrEqual(6);
    expect(framing(big, 200).zoomFactor).toBeGreaterThanOrEqual(0.25);
  });
});
