/**
 * Vue 2D — régression et invariants de rendu.
 *
 * Ces tests portent sur le **modèle de scène** (ce qui est dessiné), pas sur les pixels : ils
 * garantissent que la représentation reste une représentation chimique correcte.
 */
import { describe, expect, it } from "vitest";
import { buildScene } from "./Viewer2D";
import { parseSdf } from "@/scientific/sdf";

/** Eau : 3 atomes, 2 liaisons — les hydrogènes doivent être repliés dans l'étiquette OH. */
const WATER = `water
  NEXUSLAB  2D

  3  2  0  0  0  0  0  0  0  0999 V2000
    0.0000    0.0000    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0
    0.9572    0.0000    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
   -0.2400    0.9270    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  1  3  1  0  0  0  0
M  END
`;

/** Méthane : un carbone sans voisin visible doit tout de même être étiqueté. */
const METHANE = `methane
  NEXUSLAB  2D

  5  4  0  0  0  0  0  0  0  0999 V2000
    0.0000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.0000    0.0000    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
   -1.0000    0.0000    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
    0.0000    1.0000    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
    0.0000   -1.0000    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  1  3  1  0  0  0  0
  1  4  1  0  0  0  0
  1  5  1  0  0  0  0
M  END
`;

describe("vue 2D — modèle de scène", () => {
  it("replie les hydrogènes d'un hétéroatome et masque ceux du carbone", () => {
    const parsed = parseSdf(WATER);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const scene = buildScene(parsed.value);
    // Seul l'oxygène reste dessiné, avec ses deux hydrogènes repliés.
    expect(scene.atoms).toHaveLength(1);
    expect(scene.atoms[0]!.symbol).toBe("O");
    expect(scene.atoms[0]!.hCount).toBe(2);
    expect(scene.bonds).toHaveLength(0);
  });

  it("garde visible un carbone sans voisin lourd (CH₄)", () => {
    const parsed = parseSdf(METHANE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const scene = buildScene(parsed.value);
    expect(scene.atoms).toHaveLength(1);
    expect(scene.atoms[0]!.symbol).toBe("C");
    expect(scene.atoms[0]!.hCount).toBe(4);
    // Le carbone doit être étiqueté : sans voisin visible, un sommet implicite serait invisible.
    expect(scene.atoms[0]!.visibleDegree).toBe(0);
  });

  it("une structure réellement plane n'est pas annoncée comme projetée", () => {
    const parsed = parseSdf(WATER);
    if (!parsed.ok) throw new Error("fixture invalide");
    const scene = buildScene(parsed.value);
    expect(scene.isVolumetric).toBe(false);
    expect(scene.overlappingAtoms).toBe(0);
  });

  it("une structure 3D est projetée et le nombre de recouvrements est calculé", () => {
    // Deux atomes strictement superposés en (x, y) : la projection doit le signaler.
    const stacked = `stacked
  NEXUSLAB  3D

  3  0  0  0  0  0  0  0  0  0999 V2000
    0.0000    0.0000    0.0000 Na  0  0  0  0  0  0  0  0  0  0  0  0
    0.0000    0.0000    5.0000 Cl  0  0  0  0  0  0  0  0  0  0  0  0
    4.0000    0.0000    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0
M  END
`;
    const parsed = parseSdf(stacked);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const scene = buildScene(parsed.value, "xy");
    expect(scene.isVolumetric).toBe(true);
    expect(scene.overlappingAtoms).toBe(2);
  });
});
