/**
 * `dimension-v1` et `uncertainty-v1` — cohérence dimensionnelle et propagation.
 *
 * Ces tests vérifient des valeurs **de référence connues** (définitions exactes du SI, résultats
 * analytiques) plutôt que le comportement du code vis-à-vis de lui-même. Un test qui compare une
 * fonction à elle-même ne prouve rien.
 */
import { describe, expect, it } from "vitest";
import {
  add,
  assertDimensions,
  convert,
  divide,
  DIMENSIONLESS,
  DimensionError,
  dimensionsToString,
  isKnownUnit,
  multiply,
  pow,
  quantity,
  sameDimensions,
  subtract,
  toSI,
  UNITS,
} from "./units/dimensions";
import {
  combineProduct,
  combineSum,
  expandedUncertainty,
  formatMeasurement,
  normalizedDeviation,
  propagateGradient,
  propagateUnary,
  relativeUncertainty,
  UncertaintyError,
} from "./units/uncertainty";

describe("dimension-v1 — conversions exactes", () => {
  it("convertit les longueurs selon les définitions du SI", () => {
    // 1 pouce = 2,54 cm exactement (définition internationale de 1959).
    expect(convert(quantity(1, "in"), "cm").value).toBeCloseTo(2.54, 12);
    expect(convert(quantity(1, "ft"), "m").value).toBeCloseTo(0.3048, 12);
    expect(convert(quantity(1, "km"), "m").value).toBe(1000);
    expect(convert(quantity(2.5, "cm"), "mm").value).toBeCloseTo(25, 12);
  });

  it("convertit les vitesses : 36 km/h vaut exactement 10 m/s", () => {
    expect(convert(quantity(36, "km/h"), "m/s").value).toBeCloseTo(10, 12);
    expect(convert(quantity(1, "m/s"), "km/h").value).toBeCloseTo(3.6, 12);
  });

  it("convertit les pressions : 1 atm = 101 325 Pa et 1 bar = 100 000 Pa", () => {
    expect(convert(quantity(1, "atm"), "Pa").value).toBeCloseTo(101325, 6);
    expect(convert(quantity(1, "bar"), "Pa").value).toBe(100000);
    expect(convert(quantity(1, "atm"), "bar").value).toBeCloseTo(1.01325, 10);
  });

  it("gère les températures à décalage : 0 °C = 273,15 K, 100 °C = 373,15 K", () => {
    expect(convert(quantity(0, "°C"), "K").value).toBeCloseTo(273.15, 10);
    expect(convert(quantity(100, "°C"), "K").value).toBeCloseTo(373.15, 10);
    expect(convert(quantity(273.15, "K"), "°C").value).toBeCloseTo(0, 10);
    // Une différence de température, elle, ne subit pas de décalage : 10 °C d'écart = 10 K d'écart.
    expect(convert(quantity(-40, "°C"), "K").value).toBeCloseTo(233.15, 10);
  });

  it("l'énergie : 1 kWh = 3,6 MJ exactement", () => {
    expect(convert(quantity(1, "kWh"), "J").value).toBeCloseTo(3.6e6, 3);
    expect(convert(quantity(1, "kJ"), "J").value).toBe(1000);
  });

  it("refuse une conversion entre dimensions différentes", () => {
    expect(() => convert(quantity(1, "m"), "s")).toThrow(DimensionError);
    expect(() => convert(quantity(1, "kg"), "m")).toThrow(/dimensions diffèrent/);
    // message explicite, pas un échec silencieux
    try {
      convert(quantity(1, "m"), "s");
    } catch (e) {
      expect((e as Error).message).toContain("L");
      expect((e as Error).message).toContain("T");
    }
  });

  it("refuse une unité inconnue au lieu de supposer", () => {
    expect(() => quantity(1, "furlong")).toThrow(/Unité inconnue/);
    expect(isKnownUnit("m")).toBe(true);
    expect(isKnownUnit("furlong")).toBe(false);
  });
});

describe("dimension-v1 — arithmétique dimensionnelle", () => {
  it("additionne des grandeurs de même dimension en les convertissant", () => {
    // 1 km + 300 m = 1,3 km : la somme est exprimée dans l'unité du premier terme (conversion
    // par substitution, sans arrondi choisi par le code).
    expect(add(quantity(1, "km"), quantity(300, "m")).value).toBeCloseTo(1.3, 12);
    expect(add(quantity(1, "km"), quantity(300, "m")).unit).toBe("km");
    // Et dans l'autre sens : 300 m + 1 km = 1300 m.
    expect(add(quantity(300, "m"), quantity(1, "km")).value).toBeCloseTo(1300, 9);
  });

  it("refuse d'additionner des dimensions incompatibles", () => {
    expect(() => add(quantity(1, "m"), quantity(2, "s"))).toThrow(/incompatibles/);
    expect(() => subtract(quantity(1, "N"), quantity(1, "J"))).toThrow(DimensionError);
  });

  it("compose les dimensions dans les produits et quotients", () => {
    const force = multiply(quantity(2, "kg"), quantity(3, "m/s²"));
    expect(force.value).toBeCloseTo(6, 12);
    expect(dimensionsToString(force.dimensions)).toBe("L·M·T⁻²");
    expect(sameDimensions(force.dimensions, UNITS.N!.dimensions)).toBe(true);

    const speed = divide(quantity(100, "m"), quantity(20, "s"));
    expect(speed.value).toBeCloseTo(5, 12);
    expect(dimensionsToString(speed.dimensions)).toBe("L·T⁻¹");
  });

  it("refuse la division par zéro", () => {
    expect(() => divide(quantity(1, "m"), quantity(0, "s"))).toThrow(/Division par zéro/);
  });

  it("élève à une puissance entière et refuse les puissances fractionnaires", () => {
    const surface = pow(quantity(3, "m"), 2);
    expect(surface.value).toBe(9);
    expect(dimensionsToString(surface.dimensions)).toBe("L²");
    expect(() => pow(quantity(4, "m"), 0.5)).toThrow(/puissance entière/);
  });

  it("ramène en unités SI de base", () => {
    expect(toSI(quantity(2, "km"))).toBe(2000);
    expect(toSI(quantity(273.15, "K"))).toBe(273.15);
  });

  it("vérifie les dimensions attendues avec un message explicite", () => {
    expect(() => assertDimensions(quantity(1, "m"), UNITS.N!.dimensions, "force")).toThrow(/force : dimension attendue/);
    expect(() => assertDimensions(quantity(1, "N"), UNITS.N!.dimensions, "force")).not.toThrow();
  });

  it("la dimension vide s'écrit 1", () => {
    expect(dimensionsToString(DIMENSIONLESS)).toBe("1");
  });
});

describe("uncertainty-v1 — propagation rigoureuse", () => {
  it("calcule l'incertitude relative et refuse une valeur nulle", () => {
    expect(relativeUncertainty({ value: 10, uncertainty: 0.5 })).toBeCloseTo(0.05, 12);
    expect(() => relativeUncertainty({ value: 0, uncertainty: 0.1 })).toThrow(UncertaintyError);
  });

  it("additionne les incertitudes en quadrature pour une somme", () => {
    // u(a+b) = √(0,3² + 0,4²) = 0,5 exactement (triangle 3-4-5).
    const sum = combineSum([
      { measurement: { value: 10, uncertainty: 0.3 } },
      { measurement: { value: 5, uncertainty: 0.4 } },
    ]);
    expect(sum.value).toBe(15);
    expect(sum.uncertainty).toBeCloseTo(0.5, 12);
  });

  it("gère la soustraction par le signe du terme", () => {
    const diff = combineSum([
      { measurement: { value: 10, uncertainty: 0.3 } },
      { measurement: { value: 5, uncertainty: 0.4 }, sign: -1 },
    ]);
    expect(diff.value).toBe(5);
    expect(diff.uncertainty).toBeCloseTo(0.5, 12);
  });

  it("additionne les incertitudes relatives en quadrature pour un produit", () => {
    // P = U·I avec U = 12,0 ± 0,1 V et I = 2,0 ± 0,05 A
    // u(P)/P = √((0,1/12)² + (0,05/2)²) ≈ 0,02635 → u(P) ≈ 0,632
    const p = combineProduct([
      { measurement: { value: 12, uncertainty: 0.1 } },
      { measurement: { value: 2, uncertainty: 0.05 } },
    ]);
    expect(p.value).toBeCloseTo(24, 12);
    const expectedRelative = Math.hypot(0.1 / 12, 0.05 / 2);
    expect(p.uncertainty).toBeCloseTo(24 * expectedRelative, 10);
  });

  it("respecte les exposants dans un produit (puissance, volume)", () => {
    // V = a³ avec a = 2,00 ± 0,01 m → u(V)/V = 3 × (0,01/2) = 1,5 % → u(V) ≈ 0,12 m³
    const v = combineProduct([{ measurement: { value: 2, uncertainty: 0.01 }, exponent: 3 }]);
    expect(v.value).toBeCloseTo(8, 12);
    expect(v.uncertainty).toBeCloseTo(8 * 0.015, 10);
  });

  it("propagation d'une fonction à une variable par sa dérivée", () => {
    // Aire d'un disque A = πr² → dA/dr = 2πr ; r = 1,0 ± 0,01 m
    const area = propagateUnary({ value: 1, uncertainty: 0.01 }, (r) => 2 * Math.PI * r);
    expect(area.uncertainty).toBeCloseTo(2 * Math.PI * 0.01, 12);
  });

  it("propagation par gradient numérique pour une fonction multi-variables", () => {
    // Période d'un pendule simple T = 2π√(L/g), L = 1,00 ± 0,01 m, g = 9,81 ± 0,01 m/s²
    const period = propagateGradient(
      [
        { value: 1, uncertainty: 0.01 },
        { value: 9.81, uncertainty: 0.01 },
      ],
      ([L, g]) => 2 * Math.PI * Math.sqrt((L as number) / (g as number)),
      ["L", "g"],
    );
    expect(period.value).toBeCloseTo(2.006, 2);
    // La formule analytique donne u(T)/T = ½√((uL/L)² + (ug/g)²) ≈ 0,005
    const expectedRelative = 0.5 * Math.hypot(0.01 / 1, 0.01 / 9.81);
    expect(period.uncertainty / period.value).toBeCloseTo(expectedRelative, 4);
  });

  it("élargit l'incertitude avec le facteur de couverture", () => {
    const widened = expandedUncertainty({ value: 10, uncertainty: 0.5 });
    expect(widened.uncertainty).toBeCloseTo(1, 12);
    expect(expandedUncertainty({ value: 10, uncertainty: 0.5 }, 3).uncertainty).toBeCloseTo(1.5, 12);
    expect(() => expandedUncertainty({ value: 1, uncertainty: 0.1 }, 0)).toThrow(UncertaintyError);
  });

  it("formate une mesure avec un nombre de chiffres significatifs cohérent", () => {
    // Deux chiffres si le premier chiffre de u est 1 ou 2, un seul sinon (GUM §7.2.6).
    expect(formatMeasurement({ value: 9.7923, uncertainty: 0.0123 }, "m/s²")).toBe("(9.792 ± 0.012) m/s²");
    // 0,35 doit s'arrondir à 0,4 et non à 0,3 : arrondir une incertitude vers le bas annoncerait
    // moins d'erreur qu'il n'y en a (piège classique de `toFixed` en binaire).
    expect(formatMeasurement({ value: 9.79, uncertainty: 0.35 }, "m/s²")).toBe("(9.8 ± 0.4) m/s²");
    expect(formatMeasurement({ value: 42, uncertainty: 0 }, "kg")).toContain("incertitude non renseignée");
  });

  it("calcule l'écart normalisé et refuse des incertitudes toutes nulles", () => {
    expect(normalizedDeviation({ value: 9.79, uncertainty: 0.02 }, { value: 9.81, uncertainty: 0.0 })).toBeCloseTo(
      -1,
      6,
    );
    expect(() => normalizedDeviation({ value: 1, uncertainty: 0 }, { value: 1, uncertainty: 0 })).toThrow(
      UncertaintyError,
    );
  });

  it("refuse une incertitude négative", () => {
    expect(() => combineSum([{ measurement: { value: 1, uncertainty: -0.1 } }])).toThrow(UncertaintyError);
  });
});

describe("dimension-v1 — groupes d'unités proposés à l'interface", () => {
  it("chaque groupe ne contient que des unités connues et de sa propre dimension", async () => {
    const { DIMENSIONS_GROUPS, UNITS, sameDimensions } = await import("./units/dimensions");
    for (const g of DIMENSIONS_GROUPS) {
      expect(g.units.length).toBeGreaterThan(0);
      for (const u of g.units) {
        const def = UNITS[u];
        expect(def).toBeDefined();
        // Invariant : un groupe ne doit jamais proposer une conversion dimensionnellement fausse.
        expect(sameDimensions(def!.dimensions, g.dimensions)).toBe(true);
      }
    }
  });

  it("couvre exactement l'ensemble des unités nommées (aucune unité orpheline)", async () => {
    const { DIMENSIONS_GROUPS, UNITS } = await import("./units/dimensions");
    const grouped = new Set(DIMENSIONS_GROUPS.flatMap((g) => g.units));
    // « » et « 1 » sont les deux écritures du sans-unité, déjà couvertes par le groupe Proportion.
    for (const key of Object.keys(UNITS)) {
      if (key === "" ) continue;
      expect(grouped.has(key as never)).toBe(true);
    }
  });
});

describe("uncertainty-v1 — formatNumber", () => {
  it("écrit les entiers sans décimale parasite", async () => {
    const { formatNumber } = await import("./units/uncertainty");
    expect(formatNumber(1)).toBe("1");
    expect(formatNumber(-20)).toBe("-20");
    expect(formatNumber(0)).toBe("0");
  });

  it("limite à 6 chiffres significatifs et supprime les zéros inutiles", async () => {
    const { formatNumber } = await import("./units/uncertainty");
    expect(formatNumber(0.1 + 0.2)).toBe("0.3");
    expect(formatNumber(1 / 3)).toBe("0.333333");
    expect(formatNumber(2.5)).toBe("2.5");
  });

  it("bascule en notation scientifique hors plage lisible, sans jamais renvoyer NaN", async () => {
    const { formatNumber } = await import("./units/uncertainty");
    // 10⁸ reste un entier lisible : on ne bascule PAS en notation scientifique.
    expect(formatNumber(1e8)).toBe("100000000");
    // Au-delà de la précision entière de JavaScript, la notation scientifique évite les zéros trompeurs.
    expect(formatNumber(1.23e21)).toContain("10^21");
    expect(formatNumber(1e-6)).toContain("10^-6");
    expect(formatNumber(Number.NaN)).toBe("—");
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe("—");
  });
});
