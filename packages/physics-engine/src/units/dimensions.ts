/**
 * Grandeurs dimensionnées — `dimension-v1` (niveau L1).
 *
 * Principe
 * --------
 * Une grandeur physique n'est pas un nombre : c'est un nombre **et** une dimension, exprimée en
 * puissances entières des sept grandeurs de base du Système international. Toute opération
 * (addition, multiplication, puissance) vérifie la cohérence dimensionnelle, et toute conversion
 * s'écrit comme une **substitution d'unités**, jamais comme l'application d'un facteur magique.
 *
 * Ce module est volontairement sans dépendance : c'est la brique dont dépendent les quatre domaines
 * de la physique (mécanique, électricité, thermodynamique, optique) et l'analyse d'incertitudes.
 *
 * Ce qui est garanti
 * ------------------
 * - **Additions et soustractions refusées entre dimensions différentes** (on n'ajoute pas des mètres
 *   à des secondes). C'est le principal service rendu : une erreur d'unité est détectée à la
 *   construction, pas affichée silencieusement.
 * - **Conversion par substitution** : `1 km + 300 m` vaut exactement 1300 m, sans arrondi
 *   intermédiaire en unité flottante choisie par le développeur.
 * - **Déterminisme** : aucun aléatoire, aucune horloge.
 *
 * Ce qui n'est pas garanti
 * ------------------------
 * - Les calculs sont en virgule flottante double précision : une conversion répétée n'est pas exacte
 *   au bit près. Les incertitudes de ce fait sont traitées par `uncertainty.ts`, pas ici.
 * - Aucune unité « métier » non SI n'est inventée (pas de « goutte », de « psi » non documenté) : la
 *   table ci-dessous est la liste exhaustive de ce qui est convertible.
 */

/** Les sept dimensions de base du SI, en exposants entiers. */
export interface Dimensions {
  /** Longueur (m) */
  L: number;
  /** Masse (kg) */
  M: number;
  /** Temps (s) */
  T: number;
  /** Intensité électrique (A) */
  I: number;
  /** Température (K) */
  Θ: number;
  /** Quantité de matière (mol) */
  N: number;
  /** Intensité lumineuse (cd) */
  J: number;
}

export const DIMENSIONLESS: Dimensions = { L: 0, M: 0, T: 0, I: 0, Θ: 0, N: 0, J: 0 };

const DIMENSION_KEYS: ReadonlyArray<keyof Dimensions> = ["L", "M", "T", "I", "Θ", "N", "J"];

function dim(partial: Partial<Dimensions>): Dimensions {
  return { ...DIMENSIONLESS, ...partial };
}

/** Composition de dimensions : `a` multiplié par `b`. */
export function multiplyDimensions(a: Dimensions, b: Dimensions): Dimensions {
  const out = { ...DIMENSIONLESS };
  for (const k of DIMENSION_KEYS) out[k] = a[k] + b[k];
  return out;
}

/** Division de dimensions : `a` divisé par `b`. */
export function divideDimensions(a: Dimensions, b: Dimensions): Dimensions {
  const out = { ...DIMENSIONLESS };
  for (const k of DIMENSION_KEYS) out[k] = a[k] - b[k];
  return out;
}

/** Élévation à une puissance entière. */
export function powerDimensions(a: Dimensions, exponent: number): Dimensions {
  if (!Number.isInteger(exponent)) {
    throw new Error("Une dimension ne peut être élevée qu'à une puissance entière.");
  }
  const out = { ...DIMENSIONLESS };
  for (const k of DIMENSION_KEYS) out[k] = a[k] * exponent;
  return out;
}

export function sameDimensions(a: Dimensions, b: Dimensions): boolean {
  return DIMENSION_KEYS.every((k) => a[k] === b[k]);
}

/** Représentation lisible, par exemple `L·T⁻²` ou `M·L²·T⁻²·Θ⁻¹·N⁻¹`. */
export function dimensionsToString(d: Dimensions): string {
  const parts: string[] = [];
  for (const k of DIMENSION_KEYS) {
    const e = d[k];
    if (e === 0) continue;
    parts.push(e === 1 ? k : `${k}${toSuperscript(e)}`);
  }
  return parts.length === 0 ? "1" : parts.join("·");
}

function toSuperscript(n: number): string {
  const map: Record<string, string> = {
    "0": "⁰",
    "1": "¹",
    "2": "²",
    "3": "³",
    "4": "⁴",
    "5": "⁵",
    "6": "⁶",
    "7": "⁷",
    "8": "⁸",
    "9": "⁹",
    "-": "⁻",
  };
  return String(n)
    .split("")
    .map((c) => map[c] ?? c)
    .join("");
}

/* --------------------------------------------------------------------------
 * Unités SI et unités dérivées nommées
 * ------------------------------------------------------------------------ */

export interface UnitDefinition {
  /** Symbole affiché (« m », « km », « N »). */
  symbol: string;
  /** Facteur multiplicatif vers l'unité SI de base de la dimension. */
  factor: number;
  /** Décalage additif (uniquement pour les températures : °C → K). */
  offset?: number;
  dimensions: Dimensions;
  /** Nom lisible en français. */
  label: string;
}

const M = (n: number) => dim({ M: n });

/**
 * Table exhaustive des unités reconnues.
 *
 * Les facteurs sont les définitions exactes du SI (par exemple 1 pouce = 0,0254 m exactement,
 * 1 bar = 100 000 Pa exactement), sauf mention contraire. Aucune unité n'est approchée.
 */
export const UNITS: Record<string, UnitDefinition> = {
  /* --- Sans dimension --- */
  "": { symbol: "", factor: 1, dimensions: DIMENSIONLESS, label: "sans unité" },
  "1": { symbol: "1", factor: 1, dimensions: DIMENSIONLESS, label: "sans unité" },
  "%": { symbol: "%", factor: 0.01, dimensions: DIMENSIONLESS, label: "pour cent" },

  /* --- Longueur --- */
  m: { symbol: "m", factor: 1, dimensions: dim({ L: 1 }), label: "mètre" },
  km: { symbol: "km", factor: 1000, dimensions: dim({ L: 1 }), label: "kilomètre" },
  cm: { symbol: "cm", factor: 0.01, dimensions: dim({ L: 1 }), label: "centimètre" },
  mm: { symbol: "mm", factor: 0.001, dimensions: dim({ L: 1 }), label: "millimètre" },
  µm: { symbol: "µm", factor: 1e-6, dimensions: dim({ L: 1 }), label: "micromètre" },
  nm: { symbol: "nm", factor: 1e-9, dimensions: dim({ L: 1 }), label: "nanomètre" },
  in: { symbol: "in", factor: 0.0254, dimensions: dim({ L: 1 }), label: "pouce (2,54 cm exactement)" },
  ft: { symbol: "ft", factor: 0.3048, dimensions: dim({ L: 1 }), label: "pied (0,3048 m exactement)" },

  /* --- Masse --- */
  kg: { symbol: "kg", factor: 1, dimensions: M(1), label: "kilogramme" },
  g: { symbol: "g", factor: 0.001, dimensions: M(1), label: "gramme" },
  mg: { symbol: "mg", factor: 1e-6, dimensions: M(1), label: "milligramme" },
  t: { symbol: "t", factor: 1000, dimensions: M(1), label: "tonne" },

  /* --- Temps --- */
  s: { symbol: "s", factor: 1, dimensions: dim({ T: 1 }), label: "seconde" },
  ms: { symbol: "ms", factor: 0.001, dimensions: dim({ T: 1 }), label: "milliseconde" },
  min: { symbol: "min", factor: 60, dimensions: dim({ T: 1 }), label: "minute" },
  h: { symbol: "h", factor: 3600, dimensions: dim({ T: 1 }), label: "heure" },

  /* --- Vitesse --- */
  "m/s": { symbol: "m/s", factor: 1, dimensions: dim({ L: 1, T: -1 }), label: "mètre par seconde" },
  "km/h": { symbol: "km/h", factor: 1000 / 3600, dimensions: dim({ L: 1, T: -1 }), label: "kilomètre par heure" },

  /* --- Accélération --- */
  "m/s²": { symbol: "m/s²", factor: 1, dimensions: dim({ L: 1, T: -2 }), label: "mètre par seconde carrée" },

  /* --- Force --- */
  N: { symbol: "N", factor: 1, dimensions: dim({ M: 1, L: 1, T: -2 }), label: "newton" },
  kN: { symbol: "kN", factor: 1000, dimensions: dim({ M: 1, L: 1, T: -2 }), label: "kilonewton" },

  /* --- Énergie / travail --- */
  J: { symbol: "J", factor: 1, dimensions: dim({ M: 1, L: 2, T: -2 }), label: "joule" },
  kJ: { symbol: "kJ", factor: 1000, dimensions: dim({ M: 1, L: 2, T: -2 }), label: "kilojoule" },
  kWh: { symbol: "kWh", factor: 3.6e6, dimensions: dim({ M: 1, L: 2, T: -2 }), label: "kilowattheure" },

  /* --- Puissance --- */
  W: { symbol: "W", factor: 1, dimensions: dim({ M: 1, L: 2, T: -3 }), label: "watt" },
  kW: { symbol: "kW", factor: 1000, dimensions: dim({ M: 1, L: 2, T: -3 }), label: "kilowatt" },

  /* --- Pression --- */
  Pa: { symbol: "Pa", factor: 1, dimensions: dim({ M: 1, L: -1, T: -2 }), label: "pascal" },
  kPa: { symbol: "kPa", factor: 1000, dimensions: dim({ M: 1, L: -1, T: -2 }), label: "kilopascal" },
  bar: { symbol: "bar", factor: 100000, dimensions: dim({ M: 1, L: -1, T: -2 }), label: "bar (10⁵ Pa exactement)" },
  atm: { symbol: "atm", factor: 101325, dimensions: dim({ M: 1, L: -1, T: -2 }), label: "atmosphère normale (101 325 Pa exactement)" },

  /* --- Quantité de matière et concentration --- */
  mol: { symbol: "mol", factor: 1, dimensions: dim({ N: 1 }), label: "mole" },
  "mol/L": { symbol: "mol/L", factor: 1000, dimensions: dim({ N: 1, L: -3 }), label: "mole par litre" },

  /* --- Température (les seules unités à décalage) --- */
  K: { symbol: "K", factor: 1, dimensions: dim({ Θ: 1 }), label: "kelvin" },
  "°C": { symbol: "°C", factor: 1, offset: 273.15, dimensions: dim({ Θ: 1 }), label: "degré Celsius" },

  /* --- Angle (sans dimension, mais nommé pour la lisibilité) --- */
  rad: { symbol: "rad", factor: 1, dimensions: DIMENSIONLESS, label: "radian" },
  "°": { symbol: "°", factor: Math.PI / 180, dimensions: DIMENSIONLESS, label: "degré d'angle" },
};

/**
 * Regroupement des unités par **grandeur physique** pour l'interface.
 *
 * La liste est explicite plutôt que calculée par similarité de dimensions : deux unités de même
 * dimension ne sont pas toujours interchangeables au sens pédagogique (un angle est sans dimension,
 * un pourcentage aussi, mais 50 % n'est pas 50 rad). Le groupe dit donc quelle conversion est
 * *légitime* à proposer, et `convert` reste seul juge de la validité dimensionnelle.
 */
export interface DimensionGroup {
  /** Nom de la grandeur en français. */
  label: string;
  dimensions: Dimensions;
  /** Unités proposées, dans l'ordre d'affichage (unité SI d'abord). */
  units: ReadonlyArray<UnitSymbol>;
}

export const DIMENSIONS_GROUPS: ReadonlyArray<DimensionGroup> = [
  { label: "Longueur", dimensions: dim({ L: 1 }), units: ["m", "km", "cm", "mm", "µm", "nm", "in", "ft"] },
  { label: "Masse", dimensions: dim({ M: 1 }), units: ["kg", "g", "mg", "t"] },
  { label: "Temps", dimensions: dim({ T: 1 }), units: ["s", "ms", "min", "h"] },
  { label: "Vitesse", dimensions: dim({ L: 1, T: -1 }), units: ["m/s", "km/h"] },
  { label: "Accélération", dimensions: dim({ L: 1, T: -2 }), units: ["m/s²"] },
  { label: "Force", dimensions: dim({ M: 1, L: 1, T: -2 }), units: ["N", "kN"] },
  { label: "Énergie", dimensions: dim({ M: 1, L: 2, T: -2 }), units: ["J", "kJ", "kWh"] },
  { label: "Puissance", dimensions: dim({ M: 1, L: 2, T: -3 }), units: ["W", "kW"] },
  { label: "Pression", dimensions: dim({ M: 1, L: -1, T: -2 }), units: ["Pa", "kPa", "bar", "atm"] },
  { label: "Quantité de matière", dimensions: dim({ N: 1 }), units: ["mol"] },
  { label: "Concentration", dimensions: dim({ N: 1, L: -3 }), units: ["mol/L"] },
  { label: "Température", dimensions: dim({ Θ: 1 }), units: ["K", "°C"] },
  { label: "Angle", dimensions: DIMENSIONLESS, units: ["rad", "°"] },
  { label: "Proportion", dimensions: DIMENSIONLESS, units: ["%", "1"] },
];

export type UnitSymbol = keyof typeof UNITS;

export function isKnownUnit(symbol: string): boolean {
  return Object.prototype.hasOwnProperty.call(UNITS, symbol);
}

/* --------------------------------------------------------------------------
 * Grandeur
 * ------------------------------------------------------------------------ */

export interface Quantity {
  /** Valeur exprimée dans l'unité `unit`. */
  value: number;
  /** Symbole de l'unité (clé de `UNITS`). */
  unit: string;
  /** Dimensions, redondantes avec l'unité mais conservées pour les grandeurs composées. */
  dimensions: Dimensions;
}

export class DimensionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DimensionError";
  }
}

/** Construit une grandeur en vérifiant que l'unité est connue. */
export function quantity(value: number, unit: string): Quantity {
  const def = UNITS[unit];
  if (!def) throw new DimensionError(`Unité inconnue : « ${unit} ». Convertir vers une unité absente de la table est refusé.`);
  if (!Number.isFinite(value)) throw new DimensionError("Une grandeur physique doit être un nombre fini.");
  return { value, unit, dimensions: def.dimensions };
}

/** Grandeur composée : les dimensions sont fournies explicitement (ex. produit de deux grandeurs). */
export function derivedQuantity(value: number, unit: string, dimensions: Dimensions): Quantity {
  if (!Number.isFinite(value)) throw new DimensionError("Une grandeur physique doit être un nombre fini.");
  return { value, unit, dimensions };
}

/** Valeur ramenée en unités SI de base. */
export function toSI(q: Quantity): number {
  const def = UNITS[q.unit];
  if (!def) throw new DimensionError(`Unité inconnue : « ${q.unit} ».`);
  if (!sameDimensions(def.dimensions, q.dimensions)) {
    throw new DimensionError(
      `L'unité « ${q.unit} » (${dimensionsToString(def.dimensions)}) ne correspond pas aux dimensions de la grandeur (${dimensionsToString(q.dimensions)}).`,
    );
  }
  return (q.value + (def.offset ?? 0)) * def.factor;
}

/**
 * Conversion d'une grandeur vers une autre unité **de même dimension**.
 *
 * La conversion passe explicitement par les unités SI : `(v + offset_from) × factor_from`
 * puis `÷ factor_to − offset_to`. C'est ce qui rend `1 km → m` exact et `25 °C → K` correct.
 */
export function convert(q: Quantity, targetUnit: string): Quantity {
  const target = UNITS[targetUnit];
  if (!target) throw new DimensionError(`Unité cible inconnue : « ${targetUnit} ».`);
  if (!sameDimensions(q.dimensions, target.dimensions)) {
    throw new DimensionError(
      `Conversion impossible de « ${q.unit} » (${dimensionsToString(q.dimensions)}) vers « ${targetUnit} » (${dimensionsToString(target.dimensions)}) : les dimensions diffèrent.`,
    );
  }
  const si = toSI(q);
  const value = si / target.factor - (target.offset ?? 0);
  return { value, unit: targetUnit, dimensions: q.dimensions };
}

/** Addition (ou soustraction) : refuse des dimensions différentes. */
export function add(a: Quantity, b: Quantity, sign: 1 | -1 = 1): Quantity {
  if (!sameDimensions(a.dimensions, b.dimensions)) {
    throw new DimensionError(
      `Addition refusée : ${dimensionsToString(a.dimensions)} et ${dimensionsToString(b.dimensions)} sont incompatibles.`,
    );
  }
  const bInA = convert(b, a.unit);
  return { value: a.value + sign * bInA.value, unit: a.unit, dimensions: a.dimensions };
}

export function subtract(a: Quantity, b: Quantity): Quantity {
  return add(a, b, -1);
}

/** Multiplication : dimensions additionnées. */
export function multiply(a: Quantity, b: Quantity): Quantity {
  return derivedQuantity(a.value * b.value, `${a.unit}·${b.unit}`, multiplyDimensions(a.dimensions, b.dimensions));
}

/** Division : dimensions soustraites. Refuse une division par zéro. */
export function divide(a: Quantity, b: Quantity): Quantity {
  if (b.value === 0) throw new DimensionError("Division par zéro.");
  return derivedQuantity(a.value / b.value, `${a.unit}/${b.unit}`, divideDimensions(a.dimensions, b.dimensions));
}

/** Puissance entière : dimensions multipliées par l'exposant. */
export function pow(a: Quantity, exponent: number): Quantity {
  return derivedQuantity(a.value ** exponent, `${a.unit}^${exponent}`, powerDimensions(a.dimensions, exponent));
}

/** Vérifie qu'une grandeur a bien les dimensions attendues ; lève une erreur explicite sinon. */
export function assertDimensions(q: Quantity, expected: Dimensions, context: string): void {
  if (!sameDimensions(q.dimensions, expected)) {
    throw new DimensionError(
      `${context} : dimension attendue ${dimensionsToString(expected)}, obtenue ${dimensionsToString(q.dimensions)}.`,
    );
  }
}
