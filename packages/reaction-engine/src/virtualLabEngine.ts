import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";
import type {
  VirtualExperimentId,
  VirtualLabInput,
  VirtualLabOutput,
  VirtualLabPoint,
  VirtualLabTableRow,
} from "./types";

export const VIRTUAL_LAB_ENGINE_ID = "virtual-lab";
export const VIRTUAL_LAB_ENGINE_VERSION = "1.0.0";

export interface VirtualExperimentDefinition {
  id: VirtualExperimentId;
  titleFr: string;
  subtitleFr: string;
  modelLevel: "L1" | "L3";
  objectivesFr: string[];
  prerequisitesFr: string[];
  apparatusFr: string[];
  modelFormula: string;
  limitsFr: string[];
  referencesFr: string[];
}

export const BENIGN_LIQUIDS = {
  water: { label: "Eau pure (20 °C)", densityGPerMl: 0.9982, color: "#38bdf8", source: "CRC / NIST (ρ = 0,9982 g/mL à 20 °C)" },
  ethanol: { label: "Éthanol de référence (20 °C)", densityGPerMl: 0.789, color: "#60a5fa", source: "PubChem / CRC (ρ = 0,789 g/mL à 20 °C)" },
  glycerol: { label: "Glycérol (20 °C)", densityGPerMl: 1.261, color: "#a78bfa", source: "PubChem / CRC (ρ = 1,261 g/mL à 20 °C)" },
  oil: { label: "Huile végétale modèle (20 °C)", densityGPerMl: 0.92, color: "#fbbf24", source: "Valeur pédagogique moyenne (0,920 g/mL)" },
} as const;

export const VIRTUAL_EXPERIMENTS: readonly VirtualExperimentDefinition[] = [
  {
    id: "density-identification",
    titleFr: "Masse, volume et masse volumique (ρ = m / V)",
    subtitleFr: "Lecture sur éprouvette graduée virtuelle et balance analytique simulée.",
    modelLevel: "L1",
    objectivesFr: [
      "Relier proportionnellement masse m et volume V pour une substance homogène.",
      "Déterminer graphiquement la pente ρ = m / V à 20 °C.",
    ],
    prerequisitesFr: ["Unités g, mL (cm³), masse volumique."],
    apparatusFr: ["Éprouvette graduée virtuelle", "Balance virtuelle (0,01 g)", "Graphique m = f(V)"],
    modelFormula: "m = ρ × V",
    limitsFr: [
      "Modèle linéaire sans dilatation thermique ni incertitude de ménisque réelle.",
      "Les masses affichées sont calculées numériquement (aucune pesée physique).",
    ],
    referencesFr: ["NIST Chemistry WebBook / CRC Handbook (densités de référence à 20 °C)."],
  },
  {
    id: "aqueous-dilution",
    titleFr: "Dilution mathématique abstraite (C₁ · V₁ = C₂ · V₂)",
    subtitleFr: "Conservation de la quantité de matière d'un traceur coloré inoffensif.",
    modelLevel: "L1",
    objectivesFr: [
      "Vérifier la conservation du nombre de moles n = C₁ · V₁ = C₂ · V₂.",
      "Calculer le facteur de dilution F = V₂ / V₁.",
    ],
    prerequisitesFr: ["Concentration molaire (mol/L) et conversions mL ↔ L."],
    apparatusFr: ["Pipette virtuelle", "Fiole jaugée virtuelle", "Indicateur de concentration"],
    modelFormula: "C₂ = C₁ × (V₁ / V₂)",
    limitsFr: [
      "Additivité idéale des volumes supposée (ΔV_mélange négligé).",
      "Traceur abstrait inoffensif ; aucune préparation réelle décrite.",
    ],
    referencesFr: ["Chimie des solutions — principe de conservation de la matière lors d'une dilution."],
  },
  {
    id: "ph-pedagogical",
    titleFr: "Mesure virtuelle de pH aqueux (modèle simplifié 25 °C)",
    subtitleFr: "pH-mètre pédagogique sur solutions diluées (10⁻⁶ à 10⁻¹ mol/L).",
    modelLevel: "L3",
    objectivesFr: [
      "Comparer pH d'une solution acide modèle, neutre et basique modèle.",
      "Observer l'échelle logarithmique (diviser C par 10 décale le pH de 1 unité).",
    ],
    prerequisitesFr: ["Logarithme décimal log₁₀ et autoprotolyse de l'eau (Ke = 10⁻¹⁴)."],
    apparatusFr: ["Bécher virtuel", "pH-mètre pédagogique", "Indicateur universel numérique"],
    modelFormula: "pH = -log₁₀([H₃O⁺]) (acide fort dilué) ; pH = 14 + log₁₀([OH⁻]) (base forte diluée)",
    limitsFr: [
      "Modèle idéal (γ = 1) restreint au domaine [10⁻⁶ ; 10⁻¹] mol/L à 25 °C.",
      "Non valable pour acides/bases faibles sans constante pKa ni force ionique élevée.",
    ],
    referencesFr: ["IUPAC — Définition opérationnelle et pédagogique du pH en solution diluée."],
  },
  {
    id: "phase-change-water",
    titleFr: "Changement d'état de l'eau pure (P = 1 atm)",
    subtitleFr: "Paliers isothermes de fusion (0 °C) et de vaporisation (100 °C).",
    modelLevel: "L3",
    objectivesFr: [
      "Distinguer chaleur sensible (variation de T) et chaleur latente (palier isotherme).",
      "Observer l'état solide, liquide, diphasique ou vapeur selon l'énergie apportée.",
    ],
    prerequisitesFr: ["Capacité thermique massique et enthalpie de changement d'état."],
    apparatusFr: ["Enceinte calorimétrique modèle", "Thermomètre virtuel", "Graphe T = f(Q)"],
    modelFormula: "Q_sensible = m · c · ΔT ; Q_latente = m · L",
    limitsFr: [
      "Enceinte isobare idéale (101,325 kPa) sans fuite thermique ni surchauffe.",
      "Simulation énergétique abstraite, sans protocole de chauffage réel.",
    ],
    referencesFr: ["NIST / IAPWS (c_glace = 2,09 J/g·K, L_fus = 333,5 J/g, c_eau = 4,184 J/g·K, L_vap = 2257 J/g)."],
  },
  {
    id: "mass-conservation",
    titleFr: "Conservation de la masse en système fermé vs ouvert",
    subtitleFr: "Comparaison pédagogique lors d'un dégagement gazeux théorique.",
    modelLevel: "L1",
    objectivesFr: [
      "Montrer que la masse totale reste rigoureusement constante en système fermé.",
      "Expliquer la baisse apparente de masse en système ouvert par le départ de gaz CO₂.",
    ],
    prerequisitesFr: ["Loi de Lavoisier et notion de système fermé."],
    apparatusFr: ["Balance virtuelle double plateau", "Système fermé / ouvert modèle"],
    modelFormula: "m_totale(initiale) = m_totale(finale) (système fermé)",
    limitsFr: [
      "Transformation modèle CH₃COOH + NaHCO₃ → CH₃COONa + H₂O + CO₂(g) sans cinétique.",
      "Ne modélise pas la poussée d'Archimède de l'air.",
    ],
    referencesFr: ["Loi de conservation de la masse (Lavoisier, 1789) — programmes scolaires."],
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
}

function runDensityExperiment(params: Record<string, number | string | boolean>): VirtualLabOutput {
  const key = (typeof params.liquid === "string" && params.liquid in BENIGN_LIQUIDS ? params.liquid : "water") as keyof typeof BENIGN_LIQUIDS;
  const liquid = BENIGN_LIQUIDS[key];
  const volumeMl = clamp(Number(params.volumeMl ?? 50), 5, 250);
  const massG = Number((volumeMl * liquid.densityGPerMl).toFixed(2));

  const steps = [10, 25, 50, 100, 150, 200, 250].filter((v) => v <= Math.max(volumeMl, 100));
  if (!steps.includes(volumeMl)) steps.push(volumeMl);
  steps.sort((a, b) => a - b);

  const points: VirtualLabPoint[] = steps.map((v) => ({
    x: v,
    y: Number((v * liquid.densityGPerMl).toFixed(2)),
    label: `${v} mL`,
  }));

  const tableRows: VirtualLabTableRow[] = points.map((p) => ({
    "Volume (mL)": p.x,
    "Masse calculée (g)": p.y,
    "Rapport m/V (g/mL)": Number((p.y / p.x).toFixed(4)),
  }));

  return {
    experimentId: "density-identification",
    titleFr: "Masse, volume et masse volumique (ρ = m / V)",
    modelLevel: "L1",
    summaryFr: `${liquid.label} : pour V = ${volumeMl} mL, la masse simulée vaut ${massG.toFixed(2)} g (ρ = ${liquid.densityGPerMl} g/mL).`,
    metrics: [
      { label: "Volume virtuel (V)", value: volumeMl, unit: "mL", status: "illustrative" },
      { label: "Masse calculée (m)", value: massG.toFixed(2), unit: "g", status: "computed" },
      { label: "Masse volumique (ρ)", value: liquid.densityGPerMl, unit: "g/mL", status: "database" },
    ],
    seriesLabel: { xLabel: "Volume V (mL)", yLabel: "Masse m (g)" },
    points,
    tableColumns: ["Volume (mL)", "Masse calculée (g)", "Rapport m/V (g/mL)"],
    tableRows,
    visualState: {
      apparatus: "cylinder-balance",
      fillRatio: volumeMl / 250,
      liquidColor: liquid.color,
      massDisplay: `${massG.toFixed(2)} g`,
      volumeDisplay: `${volumeMl} mL`,
    },
    explanationFr: `Source de densité : ${liquid.source}. La courbe m = f(V) est une droite passant par l'origine dont le coefficient directeur est ρ.`,
    educationalDisclaimer: "Mesures simulées à partir de constantes tabulées à 20 °C — ne constituent pas une pesée physique.",
  };
}

function runDilutionExperiment(params: Record<string, number | string | boolean>): VirtualLabOutput {
  const c1 = clamp(Number(params.c1 ?? 1.0), 0.05, 2.0);
  const v1Ml = clamp(Number(params.v1Ml ?? 20), 1, 100);
  const v2Ml = clamp(Number(params.v2Ml ?? 100), v1Ml, 1000);
  const c2 = Number(((c1 * v1Ml) / v2Ml).toFixed(4));
  const factor = Number((v2Ml / v1Ml).toFixed(2));
  const nMmol = Number((c1 * v1Ml).toFixed(3));
  const waterAddedMl = Number((v2Ml - v1Ml).toFixed(1));

  const targetVolumes = [v1Ml, Math.round(v1Ml + (v2Ml - v1Ml) * 0.25), Math.round(v1Ml + (v2Ml - v1Ml) * 0.5), v2Ml];
  const uniqueVols = [...new Set(targetVolumes)].sort((a, b) => a - b);
  const points: VirtualLabPoint[] = uniqueVols.map((v) => ({
    x: v,
    y: Number(((c1 * v1Ml) / v).toFixed(4)),
    label: `${v} mL`,
  }));

  const tableRows: VirtualLabTableRow[] = points.map((p) => ({
    "Volume final V₂ (mL)": p.x,
    "Concentration C₂ (mol/L)": p.y,
    "Facteur F = V₂/V₁": Number((p.x / v1Ml).toFixed(2)),
  }));

  return {
    experimentId: "aqueous-dilution",
    titleFr: "Dilution mathématique abstraite (C₁ · V₁ = C₂ · V₂)",
    modelLevel: "L1",
    summaryFr: `Dilution d'un prélèvement abstrait V₁ = ${v1Ml} mL (C₁ = ${c1} mol/L) vers V₂ = ${v2Ml} mL : C₂ = ${c2} mol/L (F = ${factor}×).`,
    metrics: [
      { label: "Concentration finale (C₂)", value: c2, unit: "mol/L", status: "computed" },
      { label: "Facteur de dilution (F)", value: `${factor}×`, status: "computed" },
      { label: "Quantité de matière (n)", value: nMmol, unit: "mmol", status: "computed" },
      { label: "Complément théorique", value: waterAddedMl, unit: "mL", status: "computed" },
    ],
    seriesLabel: { xLabel: "Volume total V₂ (mL)", yLabel: "Concentration C₂ (mol/L)" },
    points,
    tableColumns: ["Volume final V₂ (mL)", "Concentration C₂ (mol/L)", "Facteur F = V₂/V₁"],
    tableRows,
    visualState: {
      apparatus: "volumetric-flask",
      fillRatio: clamp(v2Ml / 1000, 0.08, 1),
      opacityRatio: clamp(c2 / c1, 0.12, 1),
      c2Display: `${c2} mol/L`,
    },
    explanationFr: `La quantité de soluté traceur n = ${nMmol} mmol est conservée : seule la proportion de solvant augmente.`,
    educationalDisclaimer: "Modèle mathématique idéal à volumes additifs, appliqué à un traceur abstrait sans préparation réelle.",
  };
}

function runPhExperiment(params: Record<string, number | string | boolean>): VirtualLabOutput {
  const mode = params.mode === "acid" || params.mode === "base" ? params.mode : "neutral";
  const exp = clamp(Number(params.exponent ?? 2), 1, 6);
  const conc = Math.pow(10, -exp);

  let ph = 7.0;
  let h3o = 1e-7;
  let oh = 1e-7;
  if (mode === "acid") {
    h3o = conc;
    ph = Number((-Math.log10(conc)).toFixed(2));
    oh = 1e-14 / h3o;
  } else if (mode === "base") {
    oh = conc;
    ph = Number((14 + Math.log10(conc)).toFixed(2));
    h3o = 1e-14 / oh;
  }

  const exponents = [1, 2, 3, 4, 5, 6];
  const points: VirtualLabPoint[] = exponents.map((e) => {
    const val = mode === "acid" ? e : mode === "base" ? 14 - e : 7;
    return { x: e, y: val, label: `10^-${e} mol/L` };
  });

  const tableRows: VirtualLabTableRow[] = exponents.map((e) => {
    const val = mode === "acid" ? e : mode === "base" ? 14 - e : 7;
    return {
      "Exposant (-log₁₀ C)": e,
      "Concentration (mol/L)": `1e-${e}`,
      "pH modèle (25 °C)": val.toFixed(2),
    };
  });

  const nature = ph < 6.8 ? "Acide" : ph > 7.2 ? "Basique" : "Neutre";
  const color = ph <= 3 ? "#f87171" : ph < 6.5 ? "#fbbf24" : ph <= 7.5 ? "#34d399" : ph <= 10.5 ? "#38bdf8" : "#818cf8";

  return {
    experimentId: "ph-pedagogical",
    titleFr: "Mesure virtuelle de pH aqueux (modèle simplifié 25 °C)",
    modelLevel: "L3",
    summaryFr: `Solution ${nature.toLowerCase()} modèle (C = 10⁻${exp} mol/L) → pH simulé = ${ph.toFixed(2)} à 25 °C.`,
    metrics: [
      { label: "pH affiché (25 °C)", value: ph.toFixed(2), unit: "unité pH", status: "computed" },
      { label: "[H₃O⁺] modèle", value: h3o.toExponential(1), unit: "mol/L", status: "computed" },
      { label: "[OH⁻] modèle", value: oh.toExponential(1), unit: "mol/L", status: "computed" },
      { label: "Nature", value: nature, status: "computed" },
    ],
    seriesLabel: { xLabel: "-log₁₀(C)", yLabel: "pH (25 °C)" },
    points,
    tableColumns: ["Exposant (-log₁₀ C)", "Concentration (mol/L)", "pH modèle (25 °C)"],
    tableRows,
    visualState: {
      apparatus: "ph-meter",
      phValue: ph.toFixed(2),
      indicatorColor: color,
      nature,
    },
    explanationFr: `Modèle restreint au domaine dilué [10⁻⁶ ; 10⁻¹] mol/L avec γ ≈ 1 et Ke = 1,0×10⁻¹⁴. Chaque dilution par 10 rapproche le pH de 7 d'une unité.`,
    educationalDisclaimer: "Modèle simplifié d'acide/base forte très dilué à 25 °C — ne remplace pas une mesure réelle.",
  };
}

function temperatureWaterAtHeat(qKj: number, massG: number, tStartC: number): { tempC: number; phase: string } {
  const cpIce = 2.09e-3;
  const lFus = 0.3335;
  const cpWater = 4.184e-3;
  const lVap = 2.257;
  const cpSteam = 2.01e-3;

  let qRemaining = qKj;
  let temp = tStartC;

  if (temp < 0) {
    const qToZero = massG * cpIce * (0 - temp);
    if (qRemaining < qToZero) {
      return { tempC: Number((temp + qRemaining / (massG * cpIce)).toFixed(1)), phase: "Solide (glace)" };
    }
    qRemaining -= qToZero;
    temp = 0;

    const qMelt = massG * lFus;
    if (qRemaining < qMelt) {
      const frac = Math.round((qRemaining / qMelt) * 100);
      return { tempC: 0, phase: `Fusion (glace + liquide, ${frac}% fondu)` };
    }
    qRemaining -= qMelt;
  }

  if (temp < 100) {
    const qToBoil = massG * cpWater * (100 - temp);
    if (qRemaining < qToBoil) {
      return { tempC: Number((temp + qRemaining / (massG * cpWater)).toFixed(1)), phase: "Liquide (eau)" };
    }
    qRemaining -= qToBoil;
    temp = 100;

    const qVap = massG * lVap;
    if (qRemaining < qVap) {
      const frac = Math.round((qRemaining / qVap) * 100);
      return { tempC: 100, phase: `Ébullition (liquide + vapeur, ${frac}% vaporisé)` };
    }
    qRemaining -= qVap;
  }

  return { tempC: Number((100 + qRemaining / (massG * cpSteam)).toFixed(1)), phase: "Gaz (vapeur d'eau)" };
}

function runPhaseChangeExperiment(params: Record<string, number | string | boolean>): VirtualLabOutput {
  const massG = clamp(Number(params.massG ?? 100), 10, 500);
  const tStartC = clamp(Number(params.tStartC ?? -15), -20, 20);
  const qMaxKj = clamp(Number(params.heatKj ?? 150), 10, 400);

  const current = temperatureWaterAtHeat(qMaxKj, massG, tStartC);
  const samplePoints = 12;
  const points: VirtualLabPoint[] = [];
  const tableRows: VirtualLabTableRow[] = [];

  for (let i = 0; i <= samplePoints; i++) {
    const q = Number(((qMaxKj * i) / samplePoints).toFixed(1));
    const st = temperatureWaterAtHeat(q, massG, tStartC);
    points.push({ x: q, y: st.tempC, label: st.phase });
    if (i % 2 === 0 || i === samplePoints) {
      tableRows.push({
        "Énergie Q (kJ)": q,
        "Température (°C)": st.tempC,
        "État physique": st.phase,
      });
    }
  }

  return {
    experimentId: "phase-change-water",
    titleFr: "Changement d'état de l'eau pure (P = 1 atm)",
    modelLevel: "L3",
    summaryFr: `Pour m = ${massG} g initialement à ${tStartC} °C après apport modèle Q = ${qMaxKj} kJ : T = ${current.tempC} °C (${current.phase}).`,
    metrics: [
      { label: "Température finale", value: current.tempC, unit: "°C", status: "computed" },
      { label: "État physique", value: current.phase, status: "computed" },
      { label: "Énergie simulée (Q)", value: qMaxKj, unit: "kJ", status: "illustrative" },
      { label: "Masse d'eau", value: massG, unit: "g", status: "illustrative" },
    ],
    seriesLabel: { xLabel: "Énergie Q (kJ)", yLabel: "Température T (°C)" },
    points,
    tableColumns: ["Énergie Q (kJ)", "Température (°C)", "État physique"],
    tableRows,
    visualState: {
      apparatus: "thermometer-calorimeter",
      tempC: current.tempC,
      phase: current.phase,
    },
    explanationFr: "Pendant un changement d'état d'un corps pur à pression constante (1 atm), la température reste fixe (0 °C ou 100 °C) : l'énergie sert à rompre les interactions intermoléculaires.",
    educationalDisclaimer: "Modèle calorimétrique isobare idéal sans perte thermique ni manipulation réelle.",
  };
}

function runMassConservationExperiment(params: Record<string, number | string | boolean>): VirtualLabOutput {
  const closedSystem = params.closedSystem !== false && params.closedSystem !== "false";
  const totalInitialG = clamp(Number(params.reactantMassG ?? 120), 20, 500);
  const gasMassG = Number((totalInitialG * 0.036).toFixed(2));
  const finalMeasuredG = closedSystem ? totalInitialG : Number((totalInitialG - gasMassG).toFixed(2));
  const deltaG = Number((finalMeasuredG - totalInitialG).toFixed(2));

  const points: VirtualLabPoint[] = [
    { x: 0, y: totalInitialG, label: "Avant réaction" },
    { x: 1, y: finalMeasuredG, label: closedSystem ? "Système fermé" : "Système ouvert" },
  ];

  const tableRows: VirtualLabTableRow[] = [
    { Étape: "État initial (réactifs)", "Masse lue (g)": totalInitialG, Observation: "Tout le système est confiné sur le plateau" },
    {
      Étape: closedSystem ? "État final (enceinte fermée)" : "État final (enceinte ouverte)",
      "Masse lue (g)": finalMeasuredG,
      Observation: closedSystem ? `CO₂ retenu (${gasMassG} g) : Δm = 0,00 g` : `CO₂ échappé (${gasMassG} g) : perte apparente ${deltaG} g`,
    },
  ];

  return {
    experimentId: "mass-conservation",
    titleFr: "Conservation de la masse en système fermé vs ouvert",
    modelLevel: "L1",
    summaryFr: closedSystem
      ? `Système fermé : m_initiale = ${totalInitialG.toFixed(2)} g → m_finale = ${finalMeasuredG.toFixed(2)} g (Δm = 0,00 g).`
      : `Système ouvert : départ de ${gasMassG} g de CO₂ → la balance n'indique plus que ${finalMeasuredG.toFixed(2)} g (Δm apparent = ${deltaG} g).`,
    metrics: [
      { label: "Masse initiale", value: totalInitialG.toFixed(2), unit: "g", status: "illustrative" },
      { label: "Masse finale lue", value: finalMeasuredG.toFixed(2), unit: "g", status: "computed" },
      { label: "Gaz produit (CO₂)", value: gasMassG.toFixed(2), unit: "g", status: "computed" },
      { label: "Variation apparente Δm", value: deltaG.toFixed(2), unit: "g", status: "computed" },
    ],
    seriesLabel: { xLabel: "État (0=initial, 1=final)", yLabel: "Masse affichée (g)" },
    points,
    tableColumns: ["Étape", "Masse lue (g)", "Observation"],
    tableRows,
    visualState: {
      apparatus: "closed-balance",
      closedSystem,
      initialG: totalInitialG.toFixed(2),
      finalG: finalMeasuredG.toFixed(2),
    },
    explanationFr: closedSystem
      ? "Conformément à la loi de Lavoisier, aucun atome n'étant créé ni détruit et aucun gaz ne s'échappant, la masse totale reste rigoureusement identique."
      : "La matière est toujours conservée à l'échelle de l'univers, mais le gaz CO₂ qui quitte le bécher ouvert n'est plus pesé par la balance.",
    educationalDisclaimer: "Simulation pédagogique conceptuelle — aucune manipulation réelle décrite.",
  };
}

export function runVirtualExperiment(input: VirtualLabInput): VirtualLabOutput {
  switch (input.experimentId) {
    case "density-identification":
      return runDensityExperiment(input.params);
    case "aqueous-dilution":
      return runDilutionExperiment(input.params);
    case "ph-pedagogical":
      return runPhExperiment(input.params);
    case "phase-change-water":
      return runPhaseChangeExperiment(input.params);
    case "mass-conservation":
      return runMassConservationExperiment(input.params);
  }
}

export function virtualLabToCsv(output: VirtualLabOutput): string {
  const escape = (val: string | number) => {
    const s = String(val);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = output.tableColumns.map(escape).join(",");
  const lines = output.tableRows.map((row) => output.tableColumns.map((col) => escape(row[col] ?? "")).join(","));
  return [`# ${output.titleFr}`, `# ${output.educationalDisclaimer}`, header, ...lines].join("\n");
}

const VALID_IDS = new Set<string>(VIRTUAL_EXPERIMENTS.map((e) => e.id));

export function createVirtualLabEngine(): ScientificEngine<VirtualLabInput, VirtualLabOutput> {
  const spec = {
    id: VIRTUAL_LAB_ENGINE_ID,
    version: VIRTUAL_LAB_ENGINE_VERSION,
    modelLevel: "L3" as const,
  };
  const limitations = [
    "Expériences entièrement virtuelles et idéalisées (aucun effet réel de verrerie, perte thermique ou activité ionique élevée).",
    "Ne constitue en aucun cas un protocole pratique ni une validation expérimentale réelle.",
  ];

  return {
    id: spec.id,
    version: spec.version,
    name: "Simulateur de laboratoire virtuel pédagogique",
    modelLevel: spec.modelLevel,
    capabilities: [
      "virtual-density",
      "virtual-dilution",
      "virtual-ph-model",
      "virtual-phase-change",
      "virtual-mass-conservation",
    ],
    async isAvailable() {
      return true;
    },
    validateInput(input: unknown): ValidationResult {
      if (!input || typeof input !== "object") {
        return { valid: false, issues: [{ code: "BAD_INPUT", message: "Entrée attendue : { experimentId, params }.", severity: "error" }] };
      }
      const id = (input as VirtualLabInput).experimentId;
      if (typeof id !== "string" || !VALID_IDS.has(id)) {
        return { valid: false, issues: [{ code: "UNKNOWN_EXPERIMENT", message: `Expérience virtuelle inconnue : ${String(id)}.`, severity: "error" }] };
      }
      return { valid: true, issues: [] };
    },
    async run(input: VirtualLabInput, context?: EngineContext): Promise<EngineResult<VirtualLabOutput>> {
      const started = Date.now();
      const def = VIRTUAL_EXPERIMENTS.find((e) => e.id === input?.experimentId);
      const meta = await startMetadata({
        engine: spec,
        method: def ? `virtual-lab-v1:${def.id} (${def.modelFormula})` : "virtual-lab-v1",
        input,
        assumptions: def ? [def.modelFormula, ...def.limitsFr] : limitations,
        limitations,
        now: context?.now,
      });

      if (context?.signal?.aborted) {
        return { ok: false, error: "Simulation annulée.", unsupported: false, metadata: finishMetadata(meta, "cancelled", started) };
      }
      const validation = this.validateInput(input);
      if (!validation.valid) {
        return {
          ok: false,
          error: validation.issues.map((i) => i.message).join(" "),
          unsupported: false,
          metadata: finishMetadata(meta, "error", started),
        };
      }

      const out = runVirtualExperiment(input);
      return {
        ok: true,
        value: out,
        metadata: { ...finishMetadata(meta, "completed", started), warnings: [out.educationalDisclaimer] },
      };
    },
  };
}

export const virtualLabEngine = createVirtualLabEngine();
