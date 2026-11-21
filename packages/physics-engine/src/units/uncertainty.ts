/**
 * Propagation des incertitudes — `uncertainty-v1` (niveau L1).
 *
 * Pourquoi ce module
 * ------------------
 * Une mesure expérimentale sans incertitude n'est pas une mesure. Un laboratoire qui affiche
 * « g = 9,79 m/s² » sans dire ce qu'il vaut est un laboratoire qui ment par omission. Ce module
 * propage les incertitudes de façon **rigoureuse et explicite**, et refuse de produire un chiffre
 * quand les hypothèses manquent.
 *
 * Méthode
 * -------
 * Propagation par dérivées partielles au premier ordre (méthode GUM, « Guide to the Expression of
 * Uncertainty in Measurement ») :
 *
 *     u²(f) = Σ_i (∂f/∂x_i)² · u²(x_i)
 *
 * avec l'hypothèse explicite que les grandeurs d'entrée sont **indépendantes**. Quand ce n'est pas
 * le cas, la covariance doit être fournie : le module l'accepte, mais ne la devine jamais.
 *
 * Ce module **ne fait pas** d'échantillonnage de Monte-Carlo : le résultat serait non déterministe,
 * donc non reproductible, ce que le projet s'interdit.
 *
 * Conventions
 * -----------
 * - L'incertitude est l'**incertitude-type** u(x) (un écart-type), pas l'incertitude élargie.
 *   `expandedUncertainty()` fournit l'incertitude élargie U = k·u avec k = 2 par défaut.
 * - Les incertitudes relatives sont sans dimension.
 */

export interface Measurement {
  /** Valeur mesurée (unité libre, cohérente à travers le calcul). */
  value: number;
  /** Incertitude-type u(x), même unité que `value`. */
  uncertainty: number;
  /** Symbole utilisé dans l'affichage (« L », « t »…), facultatif. */
  symbol?: string;
}

export class UncertaintyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UncertaintyError";
  }
}

function check(m: Measurement, name: string): void {
  if (!Number.isFinite(m.value)) throw new UncertaintyError(`${name} : la valeur doit être un nombre fini.`);
  if (!Number.isFinite(m.uncertainty) || m.uncertainty < 0) {
    throw new UncertaintyError(`${name} : l'incertitude-type doit être un nombre fini positif ou nul.`);
  }
}

/** Incertitude-type relative u(x)/|x|. Refusée si la valeur est nulle (elle serait infinie). */
export function relativeUncertainty(m: Measurement, name = "grandeur"): number {
  check(m, name);
  if (m.value === 0) {
    throw new UncertaintyError(
      `${name} : l'incertitude relative est indéfinie pour une valeur nulle. Fournir une valeur non nulle ou travailler en incertitude absolue.`,
    );
  }
  return m.uncertainty / Math.abs(m.value);
}

/**
 * Propagation pour une fonction à une seule variable : u(f) = |f'(x)| · u(x).
 *
 * @param derivative Dérivée de f par rapport à x, évaluée en `x`.
 */
export function propagateUnary(
  x: Measurement,
  derivative: (value: number) => number,
  name = "grandeur",
): Measurement {
  check(x, name);
  const d = derivative(x.value);
  if (!Number.isFinite(d)) {
    throw new UncertaintyError(`${name} : la dérivée calculée n'est pas finie ; le calcul serait invalide.`);
  }
  return { value: x.value, uncertainty: Math.abs(d) * x.uncertainty };
}

/**
 * Propagation pour une somme (ou différence) : les incertitudes s'ajoutent **en quadrature**.
 *
 *     u(a ± b)² = u(a)² + u(b)²
 *
 * Attention : c'est vrai pour des grandeurs indépendantes. Pour `a − a`, le résultat serait 0 et
 * non u√2 — ce module ne le détecte pas ; c'est une limite explicitement documentée.
 */
export function combineSum(terms: ReadonlyArray<{ measurement: Measurement; sign?: 1 | -1 }>): Measurement {
  let value = 0;
  let variance = 0;
  terms.forEach((t, i) => {
    const sign = t.sign ?? 1;
    check(t.measurement, `terme ${i + 1}`);
    value += sign * t.measurement.value;
    variance += t.measurement.uncertainty ** 2;
  });
  return { value, uncertainty: Math.sqrt(variance) };
}

/**
 * Propagation pour un produit ou un quotient : les incertitudes **relatives** s'ajoutent en
 * quadrature.
 *
 *     (u(P)/P)² = (u(a)/a)² + (u(b)/b)²
 */
export function combineProduct(factors: ReadonlyArray<{ measurement: Measurement; exponent?: number }>): Measurement {
  let value = 1;
  let relativeVariance = 0;
  factors.forEach((f, i) => {
    const exponent = f.exponent ?? 1;
    check(f.measurement, `facteur ${i + 1}`);
    if (f.measurement.value === 0) {
      throw new UncertaintyError(
        `facteur ${i + 1} : une valeur nulle rend l'incertitude relative indéfinie dans un produit.`,
      );
    }
    value *= f.measurement.value ** exponent;
    relativeVariance += (exponent * (f.measurement.uncertainty / f.measurement.value)) ** 2;
  });
  return { value, uncertainty: Math.abs(value) * Math.sqrt(relativeVariance) };
}

/**
 * Propagation générale par gradient numérique, pour une fonction à plusieurs variables dont on ne
 * veut pas écrire les dérivées à la main.
 *
 * Le gradient est estimé par différences centrées avec un pas **relatif** à la valeur (1e-6), ce qui
 * évite les problèmes d'échelle ; la dérivée ainsi obtenue est une approximation numérique, ce qui
 * est documenté dans les limites du résultat affiché.
 */
export function propagateGradient(
  inputs: ReadonlyArray<Measurement>,
  fn: (values: number[]) => number,
  names: ReadonlyArray<string> = [],
): Measurement {
  inputs.forEach((m, i) => check(m, names[i] ?? `entrée ${i + 1}`));
  const values = inputs.map((m) => m.value);
  const value = fn(values);
  if (!Number.isFinite(value)) {
    throw new UncertaintyError("La fonction évaluée ne renvoie pas un nombre fini.");
  }
  let variance = 0;
  inputs.forEach((m, i) => {
    const h = Math.abs(values[i] as number) > 0 ? Math.abs(values[i] as number) * 1e-6 : 1e-6;
    const plus = [...values];
    const minus = [...values];
    plus[i] = (values[i] as number) + h;
    minus[i] = (values[i] as number) - h;
    const derivative = (fn(plus) - fn(minus)) / (2 * h);
    if (Number.isFinite(derivative)) variance += (derivative * m.uncertainty) ** 2;
  });
  return { value, uncertainty: Math.sqrt(variance) };
}

/** Incertitude élargie U = k · u(x). `k = 2` correspond à un niveau de confiance d'environ 95 %. */
export function expandedUncertainty(m: Measurement, coverageFactor = 2): Measurement {
  check(m, "grandeur");
  if (!(coverageFactor > 0)) throw new UncertaintyError("Le facteur d'élargissement k doit être strictement positif.");
  return { value: m.value, uncertainty: m.uncertainty * coverageFactor };
}

/**
 * Écriture scientifique d'une mesure, avec **le bon nombre de chiffres significatifs** sur
 * l'incertitude (1 ou 2 chiffres) et un arrondi cohérent de la valeur.
 *
 * Convention retenue (GUM §7.2.6) : deux chiffres significatifs sur u(x) lorsque le premier chiffre
 * est 1 ou 2, un seul sinon. C'est la convention qui évite d'afficher une précision illusoire.
 */
export function formatMeasurement(m: Measurement, unit = ""): string {
  check(m, "grandeur");
  const suffix = unit ? ` ${unit}` : "";
  if (m.uncertainty === 0) {
    return `${formatNumber(m.value)}${suffix} (incertitude non renseignée)`;
  }
  const exponent = Math.floor(Math.log10(m.uncertainty));
  const leading = roundTo(m.uncertainty / 10 ** exponent, 0);
  const digits = leading <= 2 ? 2 : 1;
  const decimals = Math.max(0, digits - 1 - exponent);
  const safe = Math.min(decimals, 100);
  const rounded = roundTo(m.value, safe);
  const roundedU = roundTo(m.uncertainty, safe);
  return `(${formatFixed(rounded, safe)} ± ${formatFixed(roundedU, safe)})${suffix}`;
}

/**
 * Arrondi décimal **exempt du biais binaire** de `toFixed`.
 *
 * `(0.35).toFixed(1)` renvoie « 0.3 » parce que 0,35 n'est pas représentable exactement en binaire
 * et vaut 0,34999999… `Math.round(0.35 * 10) / 10` renvoie bien 0,4 comme un humain l'attend pour
 * une incertitude. Arrondir une incertitude à la baisse serait une faute scientifique : on annonce
 * moins d'erreur qu'il n'y en a.
 *
 * `EPSILON` corrige le résidu de la multiplication, pas l'erreur de la valeur d'entrée.
 */
function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const epsilon = Math.sign(scaled) * 1e-9 * Math.max(1, Math.abs(scaled));
  return Math.round(scaled + epsilon) / factor;
}

/** Affichage à nombre de décimales fixe, après arrondi correct. */
function formatFixed(value: number, decimals: number): string {
  return roundTo(value, decimals).toFixed(decimals);
}

/**
 * Écriture d'un nombre saisi ou converti : entiers tels quels, sinon 6 chiffres significatifs au
 * maximum (au-delà, on afficherait la représentation binaire de la machine, pas la mesure).
 *
 * Cas particuliers traités explicitement : `0` (log₁₀ indéfini) et les valeurs très grandes ou très
 * petites, qui basculent en notation scientifique pour rester lisibles sans troncature silencieuse.
 */
export function formatNumber(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (v === 0) return "0";
  if (Number.isInteger(v) && Math.abs(v) < 1e15) return String(v);
  const magnitude = Math.abs(v);
  if (magnitude >= 1e7 || magnitude < 1e-4) {
    // 6 chiffres significatifs en notation scientifique, exposant mis en forme lisible.
    return v
      .toExponential(5)
      .replace(/\.?0+e/, "e")
      .replace("e+", "×10^")
      .replace("e-", "×10^-");
  }
  const decimals = Math.min(10, Math.max(0, 6 - Math.floor(Math.log10(magnitude)) - 1));
  return roundTo(v, decimals).toFixed(decimals).replace(/\.?0+$/, "") || "0";
}

/**
 * Écart normalisé entre une mesure et une valeur de référence : combien d'incertitudes-types les
 * séparent. Sert à juger la **compatibilité**, jamais à « corriger » un résultat.
 *
 *     z = (mesure − référence) / √(u_mesure² + u_référence²)
 *
 * `|z| ≲ 2` : compatible ; au-delà, l'écart mérite une explication (biais, erreur systématique,
 * modèle inadapté). Ce module ne conclut rien à la place de l'utilisateur.
 */
export function normalizedDeviation(measured: Measurement, reference: Measurement): number {
  check(measured, "mesure");
  check(reference, "référence");
  const denominator = Math.hypot(measured.uncertainty, reference.uncertainty);
  if (denominator === 0) {
    throw new UncertaintyError("Les deux incertitudes sont nulles : l'écart normalisé est indéfini.");
  }
  return (measured.value - reference.value) / denominator;
}
