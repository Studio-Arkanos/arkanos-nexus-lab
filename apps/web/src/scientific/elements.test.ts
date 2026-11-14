import { describe, expect, it } from "vitest";
import { applyFilters, elementRepository, gridPosition } from "./elementRepository";
import { electronShells, valenceElectronsApprox } from "./electrons";

describe("jeu de données élémentaire", () => {
  const all = elementRepository.all();
  it("contient 118 éléments numérotés de 1 à 118", () => {
    expect(all).toHaveLength(118);
    all.forEach((e, i) => expect(e.atomicNumber).toBe(i + 1));
  });
  it("a des symboles uniques et des noms français", () => {
    expect(new Set(all.map((e) => e.symbol)).size).toBe(118);
    all.forEach((e) => expect(e.nameFr.length).toBeGreaterThan(1));
  });
  it("vérifie des valeurs de référence connues", () => {
    expect(elementRepository.bySymbol("Fe")?.atomicNumber).toBe(26);
    expect(elementRepository.byAtomicNumber(8)?.symbol).toBe("O");
    expect(elementRepository.byAtomicNumber(79)?.nameFr).toBe("Or");
    expect(elementRepository.bySymbol("Cl")?.group).toBe(17);
    expect(elementRepository.bySymbol("Cl")?.period).toBe(3);
    expect(elementRepository.bySymbol("Fe")?.block).toBe("d");
    expect(elementRepository.bySymbol("Ce")?.group).toBeNull();
    expect(elementRepository.bySymbol("La")?.group).toBe(3);
    expect(elementRepository.bySymbol("He")?.group).toBe(18);
  });
  it("positionne la grille (18 colonnes, lignes 9-10 pour le bloc f)", () => {
    expect(gridPosition(elementRepository.bySymbol("H")!)).toEqual({ row: 1, col: 1 });
    expect(gridPosition(elementRepository.bySymbol("He")!)).toEqual({ row: 1, col: 18 });
    expect(gridPosition(elementRepository.bySymbol("Ce")!)).toEqual({ row: 9, col: 4 });
    expect(gridPosition(elementRepository.bySymbol("Lu")!)).toEqual({ row: 9, col: 17 });
    expect(gridPosition(elementRepository.bySymbol("Lr")!)).toEqual({ row: 10, col: 17 });
  });
  it("recherche par nom, symbole, numéro (insensible aux accents)", () => {
    expect(elementRepository.search("fer")[0]?.symbol).toBe("Fe");
    expect(elementRepository.search("Fe")[0]?.symbol).toBe("Fe");
    expect(elementRepository.search("26")[0]?.symbol).toBe("Fe");
    expect(elementRepository.search("helium")[0]?.symbol).toBe("He");
    expect(elementRepository.search("oxygen").some((e) => e.symbol === "O")).toBe(true);
    expect(elementRepository.search("zzz")).toHaveLength(0);
  });
  it("filtre par famille, état, période et groupe", () => {
    expect(applyFilters(all, { category: "Noble gas" })).toHaveLength(7);
    expect(applyFilters(all, { period: 1 })).toHaveLength(2);
    expect(applyFilters(all, { group: 1 })).toHaveLength(7);
    expect(applyFilters(all, { state: "Liquid" }).map((e) => e.symbol).sort()).toEqual(["Br", "Hg"]);
  });
});

describe("electronShells", () => {
  it("développe les cœurs de gaz nobles", () => {
    expect(electronShells("[Ar]4s2 3d6")).toMatchObject({ ok: true, value: { shells: [2, 8, 14, 2], totalElectrons: 26 } });
    expect(electronShells("1s1")).toMatchObject({ ok: true, value: { shells: [1], totalElectrons: 1 } });
    expect(electronShells("[Xe]6s1 4f14 5d10")).toMatchObject({ ok: true, value: { shells: [2, 8, 18, 32, 18, 1], totalElectrons: 79 } });
  });
  it("signale les configurations prédites", () => {
    const r = electronShells("[Rn]7s2 7p6 5f14 6d10 (predicted)");
    expect(r.ok && r.value.predicted).toBe(true);
    expect(r.ok && r.value.totalElectrons).toBe(118);
  });
  it("cohérence : total des électrons = Z pour tous les éléments documentés", () => {
    for (const e of elementRepository.all()) {
      if (!e.electronConfiguration) continue;
      const r = electronShells(e.electronConfiguration);
      expect(r.ok, `${e.symbol}: ${e.electronConfiguration}`).toBe(true);
      if (r.ok) expect(r.value.totalElectrons, e.symbol).toBe(e.atomicNumber);
    }
  });
  it("refuse une configuration illisible", () => {
    expect(electronShells("[Zz]3x9").ok).toBe(false);
    expect(electronShells("abc").ok).toBe(false);
  });
  it("estime les électrons de valence pour les blocs s/p seulement", () => {
    expect(valenceElectronsApprox([2, 8, 7], "p")).toBe(7);
    expect(valenceElectronsApprox([2, 8, 14, 2], "d")).toBeNull();
  });
});
