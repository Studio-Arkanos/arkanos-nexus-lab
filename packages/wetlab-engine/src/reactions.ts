/**
 * Réactions prises en charge par le laboratoire virtuel.
 *
 * Toutes les réactions sont **stœchiométriquement exactes** : les quantités de matière proviennent
 * des volumes, concentrations et masses saisis ; aucune réaction dangereuse, explosive ou non
 * documentée n'est proposée. Les couples rédox se limitent au cas scolaire Fe/Cu²⁺.
 *
 * Chaque espèce est décrite par :
 * - ses charges « fixes » (équivalents par mole) portées par des ions spectateurs ;
 * - éventuellement un couple acide/base faible traité par `computePh` (électroneutralité exacte).
 */
import { computePh, dissociatedFraction, indicatorColor, KW, type IndicatorZone } from "./acidBase";
import { findSpecies, INDICATOR_BY_SPECIES, WATER_ID } from "./catalog";
import type { LabReactionRecord, LabSolutionState, LabSpeciesSpec } from "./types";

export interface LabContent {
  speciesId: string;
  mol: number;
  /** Volume versé pour cette espèce (mL). */
  volumeMl: number;
  concentrationMPerL: number;
}

export interface ReactionContext {
  contents: LabContent[];
  volumeMl: number;
  temperatureC: number;
  stirring: boolean;
  heating: boolean;
}

export interface ReactionOutcome {
  records: LabReactionRecord[];
  ph: number;
  conductivityMSmPerCm: number;
  colorHex: string;
  colorLabelFr: string;
  turbidity: number;
  bubbling: boolean;
  precipitates: Array<{ formula: string; labelFr: string; color: string; mol: number }>;
  /** Espèces effectivement présentes, en moles. */
  speciesMol: Record<string, number>;
  temperatureAfterC: number;
  warningsFr: string[];
  /** Bilan de charge du modèle (pour l'affichage pédagogique). */
  chargeBalance: { cationsEqPerL: number; anionsEqPerL: number };
}

/**
 * Charges « fixes » par mole d'espèce (équivalents), c'est-à-dire les charges portées par des
 * ions qui ne participent pas au couple acido-basique modélisé.
 * Exemples : HCl → 1 anion Cl⁻ ; Na₂CO₃ → 2 cations Na⁺ et 1 anion (la seconde charge négative
 * étant portée par le couple HCO₃⁻/CO₃²⁻ traité séparément).
 */
export const SPECIES_FIXED_CHARGE: Readonly<Record<string, { cations: number; anions: number }>> = {
  "chlorure-d-hydrogene": { cations: 0, anions: 1 },
  "acide-acetique": { cations: 0, anions: 0 },
  // Les deux autres acidités de l'acide citrique sont traitées comme totalement dissociées.
  "acide-citrique": { cations: 0, anions: 2 },
  "acide-ascorbique": { cations: 0, anions: 0 },
  "hydroxyde-de-sodium": { cations: 1, anions: 0 },
  ammoniac: { cations: 0, anions: 0 },
  methylamine: { cations: 0, anions: 0 },
  "chlorure-de-sodium": { cations: 1, anions: 1 },
  "nitrate-de-sodium": { cations: 1, anions: 1 },
  "carbonate-de-sodium": { cations: 2, anions: 1 },
  "sulfate-de-cuivre": { cations: 2, anions: 2 },
  "chlorure-de-calcium": { cations: 2, anions: 2 },
  fer: { cations: 0, anions: 0 },
  cuivre: { cations: 0, anions: 0 },
};

const PRECIPITATE_COLORS = {
  cuoh2: "#3aa8ff",
  cu: "#c8794a",
} as const;

/** Mobilités ioniques relatives (loi de Kohlrausch simplifiée ; H₃O⁺ et HO⁻ très mobiles). */
const IONIC_MOBILITY: Readonly<Record<string, number>> = {
  "H3O+": 35,
  "HO-": 20,
  "Na+": 5.0,
  "Cl-": 7.6,
  "Ca2+": 12.0,
  "Cu2+": 10.8,
  "CH3COO-": 4.1,
  "NO3-": 7.1,
  "SO4^2-": 16.0,
  "CO3^2-": 13.8,
  "NH4+": 7.3,
  "Cit3-": 5.0,
  "Asc-": 4.0,
  "CH3NH3+": 6.0,
};

/** Constante d'équilibre pédagogique de l'estérification (CH₃COOH + C₂H₅OH ⇌ ester + H₂O). */
export const ESTERIFICATION_K = 4;

/** Seuil de « matière négligeable » (mol). */
const EPS = 1e-12;

function speciesOf(id: string): LabSpeciesSpec | null {
  return findSpecies(id);
}

/**
 * Applique les réactions du mélange et calcule les grandeurs mesurables (pH, conductivité,
 * couleur, turbidité, effervescence, température). Résultat strictement déterministe.
 */
export function runReactions(ctx: ReactionContext): ReactionOutcome {
  const warningsFr: string[] = [];
  const records: LabReactionRecord[] = [];
  const speciesMol: Record<string, number> = {};
  const volumeMl = Math.max(0, ctx.volumeMl);
  const volumeL = volumeMl / 1000;

  for (const c of ctx.contents) {
    if (c.mol <= EPS) continue;
    speciesMol[c.speciesId] = (speciesMol[c.speciesId] ?? 0) + c.mol;
  }

  const hasSolvent = Object.keys(speciesMol).some((id) => {
    const s = speciesOf(id);
    return s?.state === "aqueous" || s?.state === "liquid" || id === WATER_ID;
  });
  if (!hasSolvent && Object.keys(speciesMol).length > 0) {
    warningsFr.push(
      "Aucun solvant aqueux versé : les équilibres acido-basiques modélisés ne s'appliquent qu'en solution.",
    );
  }

  /* ---------------- 1. Précipitation de l'hydroxyde de cuivre(II) ---------------- */
  const cuInitial = speciesMol["sulfate-de-cuivre"] ?? 0;
  const hoFromSoda = speciesMol["hydroxyde-de-sodium"] ?? 0;
  let precipCuOH2 = 0;
  if (cuInitial > EPS && hoFromSoda > EPS) {
    const n = Math.min(cuInitial, hoFromSoda / 2);
    if (n > EPS) {
      precipCuOH2 = n;
      speciesMol["sulfate-de-cuivre"] = cuInitial - n;
      speciesMol["hydroxyde-de-sodium"] = hoFromSoda - 2 * n;
      records.push({
        id: "precipitation-cuoh2",
        equation: "Cu^2+ + 2 HO^- -> Cu(OH)2 (s)",
        titleFr: "Précipitation de l'hydroxyde de cuivre(II)",
        kind: "precipitation",
        convertedPercent: 100,
        drivingForceFr:
          "Produit de solubilité très faible (Ks ≈ 2,2·10⁻²⁰ pour Cu(OH)₂) : la précipitation est totale et limitée par le réactif minoritaire.",
        noteFr:
          "Précipité bleu gélatineux. Les quantités converties sont calculées à partir des volumes versés (aucune manipulation réelle).",
      });
    }
  }

  /* ---------------- 2. Oxydoréduction Fe + Cu²⁺ ---------------- */
  const feInitial = speciesMol["fer"] ?? 0;
  const cuRemaining = speciesMol["sulfate-de-cuivre"] ?? 0;
  let copperFormed = 0;
  if (feInitial > EPS && cuRemaining > EPS) {
    const n = Math.min(feInitial, cuRemaining);
    copperFormed = n;
    speciesMol["fer"] = feInitial - n;
    speciesMol["sulfate-de-cuivre"] = cuRemaining - n;
    speciesMol["cuivre"] = (speciesMol["cuivre"] ?? 0) + n;
    records.push({
      id: "redox-fe-cu2",
      equation: "Fe (s) + Cu^2+ -> Fe^2+ + Cu (s)",
      titleFr: "Réduction des ions Cu²⁺ par le fer",
      kind: "oxydo-reduction-scolaire",
      convertedPercent: 100,
      drivingForceFr:
        "E°(Cu²⁺/Cu) = +0,34 V et E°(Fe²⁺/Fe) = −0,44 V : le transfert d'électrons du fer vers Cu²⁺ est spontané (ΔE° = +0,78 V).",
      noteFr:
        "Le fer s'oxyde en Fe²⁺ tandis qu'un dépôt rouge-orangé de cuivre métallique se forme. C'est le principe d'une pile Daniell simplifiée.",
    });
  }

  /* ---------------- 3. Dégagement de CO₂ en milieu acide ---------------- */
  const carbonate = speciesMol["carbonate-de-sodium"] ?? 0;
  let co2Released = 0;
  if (carbonate > EPS) {
    const acidIds = Object.keys(speciesMol).filter((id) => {
      const s = speciesOf(id);
      return s?.pkaKind === "acid" && (speciesMol[id] ?? 0) > EPS;
    });
    const availableH = acidIds.reduce((sum, id) => sum + (speciesMol[id] ?? 0), 0);
    const n = Math.min(carbonate, availableH / 2);
    if (n > EPS) {
      co2Released = n;
      speciesMol["carbonate-de-sodium"] = carbonate - n;
      let toConsume = 2 * n;
      for (const id of acidIds) {
        const take = Math.min(speciesMol[id] ?? 0, toConsume);
        speciesMol[id] = (speciesMol[id] ?? 0) - take;
        toConsume -= take;
        if (toConsume <= EPS) break;
      }
      records.push({
        id: "decomposition-carbonate",
        equation: "CO3^2- + 2 H3O+ -> CO2 (g) + 3 H2O",
        titleFr: "Dégagement de dioxyde de carbone",
        kind: "dissolution",
        convertedPercent: 100,
        drivingForceFr:
          "H₂CO₃ formé se décompose en CO₂ peu soluble : le départ du gaz déplace l'équilibre vers les produits.",
        noteFr:
          "Effervescence simulée. Le CO₂ est un gaz non toxique aux quantités représentées ; aucune observation réelle n'est décrite.",
      });
    }
  }

  /* ---------------- 4. Estérification (équilibre) ---------------- */
  const acetic = speciesMol["acide-acetique"] ?? 0;
  const ethanol = speciesMol["ethanol"] ?? 0;
  if (acetic > EPS && ethanol > EPS) {
    // x² = K·(a − x)(e − x) → (1 − K)x² + K(a + e)x − K·a·e = 0
    const k = ESTERIFICATION_K;
    const A = 1 - k;
    const B = k * (acetic + ethanol);
    const C = -k * acetic * ethanol;
    const disc = B * B - 4 * A * C;
    let x = 0;
    if (disc >= 0 && Math.abs(A) > EPS) {
      const r1 = (-B + Math.sqrt(disc)) / (2 * A);
      const r2 = (-B - Math.sqrt(disc)) / (2 * A);
      const candidates = [r1, r2].filter((v) => v > EPS && v < Math.min(acetic, ethanol) + EPS);
      x = candidates.sort((p, q) => q - p)[0] ?? 0;
    }
    if (x > EPS) {
      speciesMol["acide-acetique"] = acetic - x;
      speciesMol["ethanol"] = ethanol - x;
      speciesMol["acetate-d-ethyle"] = (speciesMol["acetate-d-ethyle"] ?? 0) + x;
      const limiting = Math.min(acetic, ethanol);
      records.push({
        id: "esterification-ethyl-acetate",
        equation: "CH3COOH + C2H5OH <-> CH3COOC2H5 + H2O",
        titleFr: "Estérification : formation d'acétate d'éthyle",
        kind: "hydrolyse-ester",
        convertedPercent: Math.round((x / limiting) * 100),
        drivingForceFr: `Réaction équilibrée : K ≈ ${k} à 25 °C, la conversion est donc limitée à environ ${Math.round((x / limiting) * 100)} % du réactif minoritaire — chauffer accélère l'équilibre sans déplacer cette limite.`,
        noteFr:
          "L'odeur fruitée est représentée par une icône : l'ester indiqué est le produit de l'équation, pas un échantillon réel.",
      });
    }
  }

  /* ---------------- 5. Neutralisation acide fort / base forte ---------------- */
  const strongAcidMol = Object.entries(speciesMol)
    .filter(([id, mol]) => mol > EPS && speciesOf(id)?.pkaKind === "acid" && (speciesOf(id)?.pka ?? 0) < -1)
    .reduce((sum, [, mol]) => sum + mol, 0);
  if (strongAcidMol > EPS && (speciesMol["hydroxyde-de-sodium"] ?? 0) > EPS) {
    records.push({
      id: "neutralisation-forte",
      equation: "H3O+ + HO^- -> 2 H2O",
      titleFr: "Neutralisation acide fort / base forte",
      kind: "neutralisation",
      convertedPercent: 100,
      drivingForceFr:
        "Réaction quasi totale (K = 1/Kw = 10¹⁴) : à l'équivalence, les ions H₃O⁺ et HO⁻ ont réagi dans les proportions 1:1.",
      noteFr:
        "Cette neutralisation est légèrement exothermique (≈ −56 kJ/mol) : la température simulée du mélange augmente donc à l'équivalence.",
    });
  }

  /* ---------------- 6. Acido-basicité : électroneutralité exacte ---------------- */
  const acidsMol: Array<{ id: string; mol: number; pka: number }> = [];
  const basesMol: Array<{ id: string; mol: number; pka: number }> = [];
  let spectatorCationsMol = 0;
  let spectatorAnionsMol = 0;

  for (const [id, mol] of Object.entries(speciesMol)) {
    if (mol <= EPS) continue;
    const s = speciesOf(id);
    if (!s) continue;
    const fixed = SPECIES_FIXED_CHARGE[s.id];
    if (fixed) {
      spectatorCationsMol += fixed.cations * mol;
      spectatorAnionsMol += fixed.anions * mol;
    }
    if (s.pkaKind === "acid" && typeof s.pka === "number") {
      acidsMol.push({ id, mol, pka: s.pka });
    } else if (s.pkaKind === "base" && typeof s.pka === "number") {
      basesMol.push({ id, mol, pka: s.pka });
    }
  }
  // Les ions Fe²⁺ formés par oxydation sont des cations spectateurs (charge +2).
  spectatorCationsMol += 2 * copperFormed;

  // Les espèces fortes (acide pKa < −1, base pKa > 13,5) sont totalement dissociées :
  // `computePh` les exclut de l'équilibre, mais **leur ion déjà compté** l'est une seule fois
  // via `SPECIES_FIXED_CHARGE` (Cl⁻ de HCl, Na⁺ de NaOH…). L'ion H₃O⁺ / HO⁻ correspondant est
  // lui-même traité par le terme Kw/x de l'électroneutralité : aucune charge ne doit être
  // rajoutée ici, sinon le pH est faussé de 0,30 unité (HCl 0,1 mol/L donnerait 0,70).
  // Cas non couvert : une espèce forte absente de `SPECIES_FIXED_CHARGE` romprait le bilan de
  // charge ; on le signale explicitement plutôt que d'inventer une charge.
  for (const s of [...acidsMol.filter((x) => x.pka < -1), ...basesMol.filter((x) => x.pka > 13.5)]) {
    const fixed = SPECIES_FIXED_CHARGE[s.id];
    if (!fixed || (fixed.cations === 0 && fixed.anions === 0)) {
      warningsFr.push(
        `Espèce forte « ${s.id} » sans ion spectateur déclaré : son bilan de charge n'est pas modélisé, le pH peut être décalé.`,
      );
    }
  }

  const phResolved = computePh({ volumeL, acidsMol, basesMol, spectatorCationsMol, spectatorAnionsMol });
  if (!phResolved.ok) {
    warningsFr.push("Mélange hors du domaine du modèle acido-basique : le pH affiché n'est pas significatif.");
  }
  const ph = phResolved.ph;

  /* ---------------- 7. Conductivité (Kohlrausch simplifié) ---------------- */
  // σ (mS/cm) = Σ c_i (mol/L) · |z_i| · Λ_i (S·cm²/mol).
  // `IONIC_MOBILITY` stocke Λ/10 : les valeurs 35 / 20 / 7,6 correspondent aux conductivités
  // ioniques limites 350 / 199 / 76 S·cm²·mol⁻¹ (H₃O⁺, HO⁻, Cl⁻ à 25 °C). Le facteur 10 restitue
  // donc des mS/cm directement, sans le 0,1 qui divisait par 100 le résultat (HCl 0,1 mol/L
  // affichait 0,78 mS/cm au lieu de ≈ 40 mS/cm). Les ions des couples faibles ne sont comptés
  // qu'à hauteur de leur fraction dissociée, sinon un acide faible serait surestimé ×50.
  const LAMBDA_PER_MOBILITY = 10;
  const hConcMolPerL = phResolved.hydroniumMol / Math.max(volumeL, 1e-6);
  let conductivity = 0;
  for (const [id, mol] of Object.entries(speciesMol)) {
    if (mol <= EPS) continue;
    const s = speciesOf(id);
    if (!s?.ions) continue;
    const cTot = mol / Math.max(volumeL, 1e-6);
    const weakAcid = s.pkaKind === "acid" && typeof s.pka === "number" && s.pka >= -1;
    const weakBase = s.pkaKind === "base" && typeof s.pka === "number" && s.pka <= 13.5;
    const fraction = weakAcid
      ? dissociatedFraction(ph, s.pka as number)
      : weakBase
        ? 1 - dissociatedFraction(ph, s.pka as number)
        : 1;
    for (const ion of s.ions) {
      if (ion.symbol === "H3O+" || ion.symbol === "HO-") continue; // comptés via le pH exact
      const c = cTot * ion.count * fraction;
      conductivity += c * Math.abs(ion.charge) * (IONIC_MOBILITY[ion.symbol] ?? 4) * LAMBDA_PER_MOBILITY;
    }
  }
  conductivity += hConcMolPerL * (IONIC_MOBILITY["H3O+"] ?? 35) * LAMBDA_PER_MOBILITY;
  conductivity += (KW / Math.max(hConcMolPerL, 1e-30)) * (IONIC_MOBILITY["HO-"] ?? 20) * LAMBDA_PER_MOBILITY;

  /* ---------------- 8. Couleur perçue ---------------- */
  let colorHex = "#bde9ff";
  let colorLabelFr = "Incolore (solution aqueuse)";
  const indicatorEntry = [...INDICATOR_BY_SPECIES].find(([, def]) => (speciesMol[def.speciesId] ?? 0) > EPS);
  if (indicatorEntry) {
    const def = indicatorEntry[1];
    const zone: IndicatorZone = {
      range: def.range,
      acidColor: def.acidColor,
      midColor: def.midColor,
      baseColor: def.baseColor,
    };
    const c = indicatorColor(ph, zone);
    colorHex = c.hex;
    colorLabelFr = `${def.labelFr} — ${c.labelFr} · pH ${ph.toFixed(2)}`;
  } else {
    const colored = Object.entries(speciesMol)
      .map(([id, mol]) => ({ s: speciesOf(id), mol }))
      .filter((e): e is { s: LabSpeciesSpec; mol: number } => Boolean(e.s?.color) && e.mol > EPS);
    if (colored.length > 0) {
      let r = 0;
      let g = 0;
      let b = 0;
      let total = 0;
      for (const e of colored) {
        const [cr, cg, cb] = hexRgb(e.s.color as string);
        r += cr * e.mol;
        g += cg * e.mol;
        b += cb * e.mol;
        total += e.mol;
      }
      if (total > 0) {
        colorHex = rgbHex(r / total, g / total, b / total);
        colorLabelFr = colored.map((e) => e.s.labelFr).join(" + ");
      }
    }
  }

  /* ---------------- 9. Précipités, turbidité, température ---------------- */
  const precipitates: ReactionOutcome["precipitates"] = [];
  if (precipCuOH2 > EPS) {
    precipitates.push({
      formula: "Cu(OH)2",
      labelFr: "Hydroxyde de cuivre(II)",
      color: PRECIPITATE_COLORS.cuoh2,
      mol: precipCuOH2,
    });
  }
  if (copperFormed > EPS) {
    precipitates.push({ formula: "Cu", labelFr: "Cuivre métallique", color: PRECIPITATE_COLORS.cu, mol: copperFormed });
  }
  const turbidity = Math.min(1, precipitates.reduce((sum, p) => sum + p.mol, 0) / Math.max(1e-6, volumeL * 0.05));

  let deltaT = 0;
  if (strongAcidMol > EPS && (speciesMol["hydroxyde-de-sodium"] ?? 0) > EPS) {
    const n = Math.min(strongAcidMol, speciesMol["hydroxyde-de-sodium"] ?? 0);
    const heatJ = 56_000 * n;
    const massG = Math.max(1, volumeMl);
    deltaT = heatJ / (4.18 * massG);
  }
  if (ctx.heating) deltaT += 6;
  if (ctx.stirring) deltaT += 0.5;

  const temperatureAfterC = Math.round(clampTemperature(ctx.temperatureC) + deltaT);

  return {
    records,
    ph,
    conductivityMSmPerCm: round3(conductivity),
    colorHex,
    colorLabelFr,
    turbidity: round3(turbidity),
    bubbling: co2Released > EPS,
    precipitates,
    speciesMol,
    temperatureAfterC,
    warningsFr,
    chargeBalance: {
      cationsEqPerL: round3((spectatorCationsMol + phResolved.hydroniumMol) / Math.max(volumeL, 1e-6)),
      anionsEqPerL: round3((spectatorAnionsMol + phResolved.hydroxideMol) / Math.max(volumeL, 1e-6)),
    },
  };
}

/** Construit l'état de solution affiché (volume, couleur, turbidité, bulles, moles en mmol). */
export function buildSolutionState(outcome: ReactionOutcome, volumeMl: number): LabSolutionState {
  const amountsMolMmol: Record<string, number> = {};
  for (const [id, mol] of Object.entries(outcome.speciesMol)) {
    if (Math.abs(mol) <= EPS) continue;
    amountsMolMmol[id] = Math.round(mol * 1e6) / 1000;
  }
  return {
    volumeMl: Math.round(volumeMl * 10) / 10,
    colorHex: outcome.colorHex,
    colorLabelFr: outcome.colorLabelFr,
    amountsMolMmol,
    turbidity: outcome.turbidity,
    bubbling: outcome.bubbling,
  };
}

/** Couples rédox de référence utilisés par le schéma de pile (V vs ESH, 25 °C). */
export const REDOX_POTENTIALS = {
  "Fe2+/Fe": -0.44,
  "Cu2+/Cu": 0.34,
  "H+/H2": 0.0,
  "O2/H2O": 1.23,
} as const;

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgbHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0"))
    .join("")}`;
}

function clampTemperature(t: number): number {
  if (!Number.isFinite(t)) return 25;
  return Math.min(100, Math.max(-10, t));
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}
