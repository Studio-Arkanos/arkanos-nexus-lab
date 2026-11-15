import { describe, expect, it } from "vitest";
import { DEFAULT_ELEMENT_COLOR, ELEMENT_COLORS, elementColor, elementColorMap, hexToInt } from "./elementColors";

/** Luminance relative (WCAG 2.x) d'une couleur « #rrggbb ». */
function luminance(hex: string): number {
  const n = hexToInt(hex);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}
function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
}

describe("palette des éléments (2D + 3D)", () => {
  it("couleurs valides, repli neutre pour un symbole inconnu", () => {
    for (const [sym, hex] of Object.entries(ELEMENT_COLORS)) {
      expect(hex, sym).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(elementColor("C")).toBe(ELEMENT_COLORS.C);
    expect(elementColor("Xx")).toBe(DEFAULT_ELEMENT_COLOR);
  });

  it("hexToInt : conversion exacte, formes courtes acceptées, repli sur une valeur finie", () => {
    expect(hexToInt("#ffffff")).toBe(0xffffff);
    expect(hexToInt("#35e0ff")).toBe(0x35e0ff);
    expect(hexToInt("#fff")).toBe(0xffffff);
    expect(Number.isFinite(hexToInt("#zzzzzz"))).toBe(true);
  });

  it("elementColorMap : une entrée entière par symbole demandé", () => {
    const m = elementColorMap(["H", "O", "Xx"]);
    expect(m).toEqual({ H: hexToInt(ELEMENT_COLORS.H!), O: hexToInt(ELEMENT_COLORS.O!), Xx: hexToInt(DEFAULT_ELEMENT_COLOR) });
  });

  it("contraste ≥ 3:1 de chaque couleur sur le fond des panneaux (#0a101f) — la couleur n'est jamais le seul indicateur", () => {
    for (const [sym, hex] of Object.entries(ELEMENT_COLORS)) {
      expect(contrast(hex, "#0a101f"), `${sym} ${hex}`).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(DEFAULT_ELEMENT_COLOR, "#0a101f")).toBeGreaterThanOrEqual(3);
  });
});
