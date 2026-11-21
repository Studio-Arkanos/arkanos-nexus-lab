/**
 * Moteur `wetlab-simulator` — laboratoire de chimie virtuel (niveau L1).
 *
 * Pipeline d'exécution (déterministe, sans aléatoire) :
 *  1. validation de l'entrée (verrerie, volumes, espèces autorisées, instruments) ;
 *  2. conversion des ajouts en quantités de matière (mol) et en volumes ;
 *  3. réactions (`runReactions`) → pH exact, conductivité, couleur, précipités, température ;
 *  4. mesures instrumentales (pH-mètre, conductimètre, thermomètre) ;
 *  5. courbe de titrage reconstruite pas à pas (volume cumulé → pH, conductivité, couleur) ;
 *  6. effet sur organisme modèle (si demandé) ;
 *  7. atelier de synthèse (si des atomes sont fournis) ;
 *  8. séquence d'animation + synthèse rédigée.
 *
 * Sécurité : aucun protocole réel, aucune substance dangereuse, aucune donnée de toxicité.
 */
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";
import { runReactions, buildSolutionState, type LabContent } from "./reactions";
import { findSpecies, POURABLE_SPECIES_IDS, WATER_ID, INDICATOR_BY_SPECIES } from "./catalog";
import { buildAnimation } from "./animation";
import { buildMolecule } from "./moleculeBuilder";
import { estimateOsmolarity, evaluateOrganism } from "./organism";
import {
  VESSELS,
  type LabInput,
  type LabMetric,
  type LabOutput,
  type LabSpeciesSpec,
  type WetLabEngineInput,
} from "./types";

export const WETLAB_ENGINE_ID = "wetlab-simulator";
export const WETLAB_ENGINE_VERSION = "1.1.0";
export const WETLAB_MODEL_LEVEL = "L1" as const;

export const SAFETY_NOTICE_FR =
  "Laboratoire 100 % virtuel : aucun protocole, aucune consigne opératoire et aucune substance dangereuse. Les valeurs affichées proviennent de calculs déterministes ou de constantes documentées ; elles ne remplacent jamais une manipulation encadrée en laboratoire réel.";

const MAX_STEPS = 40;
const MAX_VOLUME_ML = 2000;

export interface WetLabEngineDeps {
  /** Masses atomiques conventionnelles (g/mol), issues du jeu d'éléments embarqué. */
  atomicWeights: Record<string, number>;
  /** Symboles autorisés (tableau périodique embarqué). */
  knownSymbols: readonly string[];
  /** Libellé du jeu de données (affiché dans les métadonnées). */
  datasetLabel?: string;
}

function vesselOf(id: string) {
  return VESSELS.find((v) => v.id === id) ?? VESSELS[0]!;
}

/** Masse (g) → moles pour un solide, en utilisant la masse molaire documentée de la fiche d'espèce. */
function molesFromMass(massG: number, species: LabSpeciesSpec): number | null {
  const m = species.molarMassGPerMol;
  if (!m || !Number.isFinite(m) || m <= 0) return null;
  return Math.max(0, massG) / m;
}

/**
 * Convertit les ajouts en contenus (mol + volume).
 * Les solides sont simulés en solution : leur masse est convertie en moles puis en un volume
 * apparent négligeable (0,5 mL), car un solide dissous n'ajoute pas de volume notable.
 */
export function stepsToContents(steps: LabInput["steps"], warningsFr: string[]): LabContent[] {
  const contents: LabContent[] = [];
  for (const step of steps) {
    const species = findSpecies(step.speciesId);
    if (!species) {
      warningsFr.push(`Espèce inconnue ignorée : ${step.speciesId}.`);
      continue;
    }
    if (!POURABLE_SPECIES_IDS.includes(species.id)) {
      warningsFr.push(`« ${species.labelFr} » n'est pas versable dans le laboratoire virtuel (échantillon illustratif).`);
      continue;
    }
    let mol = 0;
    let volumeMl = 0;
    if (species.state === "solid") {
      const mass = Number(step.massG ?? 0);
      const fromMass = molesFromMass(mass, species);
      if (fromMass === null) {
        warningsFr.push(`Masse molaire indisponible pour ${species.labelFr} : pesée ignorée.`);
        continue;
      }
      mol = fromMass;
      volumeMl = mass > 0 ? 0.5 : 0;
    } else {
      volumeMl = Math.max(0, Math.min(500, Number(step.volumeMl) || 0));
      const concentration = Math.max(0, Math.min(5, Number(step.concentrationMPerL ?? 1)));
      mol = (volumeMl / 1000) * concentration;
    }
    if (mol <= 0) continue;
    contents.push({
      speciesId: species.id,
      mol,
      volumeMl,
      concentrationMPerL: Number(step.concentrationMPerL ?? 1),
    });
    void step.toolId;
  }
  return contents;
}

function totalVolumeMl(contents: LabContent[]): number {
  return Math.min(MAX_VOLUME_ML, contents.reduce((sum, c) => sum + c.volumeMl, 0));
}

/**
 * Courbe de titrage : rejoue les ajouts de liquide pas à pas (volume cumulé) et calcule
 * pH, conductivité et couleur après chaque ajout. Les solides sont ajoutés en une seule fois.
 */
export function buildTitrationCurve(steps: LabInput["steps"], temperatureC: number) {
  const points: LabOutput["titrationCurve"] = [];
  const running: LabContent[] = [];
  const addPoint = () => {
    const volumeMl = totalVolumeMl(running);
    const outcome = runReactions({
      contents: running,
      volumeMl,
      temperatureC,
      stirring: true,
      heating: false,
    });
    points.push({
      volumeMl: Math.round(volumeMl * 10) / 10,
      ph: outcome.ph,
      conductivity: outcome.conductivityMSmPerCm,
      colorHex: outcome.colorHex,
      colorLabelFr: outcome.colorLabelFr,
    });
  };

  for (const step of steps) {
    const species = findSpecies(step.speciesId);
    if (!species || !POURABLE_SPECIES_IDS.includes(species.id)) continue;
    if (species.state === "solid") {
      const sub: string[] = [];
      const [content] = stepsToContents([step], sub);
      if (content) running.push(content);
      addPoint();
      continue;
    }
    const increment = 1; // pas de 1 mL pour une courbe lisible
    const targetMl = Math.max(0, Math.min(500, Number(step.volumeMl) || 0));
    const concentration = Math.max(0, Math.min(5, Number(step.concentrationMPerL ?? 1)));
    for (let v = 0; v < targetMl - 1e-9; v += increment) {
      const volumeStep = Math.min(increment, targetMl - v);
      running.push({ speciesId: species.id, mol: (volumeStep / 1000) * concentration, volumeMl: volumeStep, concentrationMPerL: concentration });
      addPoint();
    }
  }
  if (points.length === 0) addPoint();
  return points;
}

/** Détecte l'équivalence par le plus grand saut de pH entre deux points consécutifs. */
export function detectEquivalence(points: LabOutput["titrationCurve"]): number | null {
  if (points.length < 3) return null;
  let best = 0;
  let bestIndex = -1;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const cur = points[i]!;
    const jump = Math.abs(cur.ph - prev.ph);
    if (jump > best) {
      best = jump;
      bestIndex = i;
    }
  }
  if (bestIndex < 0 || best < 0.6) return null;
  const prev = points[bestIndex - 1]!;
  const cur = points[bestIndex]!;
  // Interpolation au pH 7 (approximation pédagogique du point d'équivalence).
  const t = Math.abs(cur.ph - prev.ph) > 1e-9 ? (7 - prev.ph) / (cur.ph - prev.ph) : 0.5;
  const v = prev.volumeMl + (cur.volumeMl - prev.volumeMl) * Math.min(1, Math.max(0, t));
  return Math.round(v * 10) / 10;
}

function fmt(value: number, digits = 2): number {
  return Math.round(value * 10 ** digits) / 10 ** digits;
}

/**
 * Construit le moteur. Les dépendances (masses atomiques, symboles) sont injectées afin que le
 * paquet reste testable en Node sans embarquer le jeu de données.
 */
export function createWetLabEngine(deps: WetLabEngineDeps): ScientificEngine<WetLabEngineInput, LabOutput> {
  const spec = { id: WETLAB_ENGINE_ID, version: WETLAB_ENGINE_VERSION, modelLevel: WETLAB_MODEL_LEVEL };

  const assumptions = [
    "Volumes additifs (ΔV_mélange négligé) et températures homogènes dans le récipient.",
    "Activité = concentration : coefficients d'activité négligés (solutions diluées).",
    "pH et équilibres calculés à 25 °C ; température utilisée pour l'effet biologique uniquement.",
    "Dissociation totale supposée pour les sels et les acides forts.",
    "Estérification traitée comme un équilibre de constante K ≈ 4 (valeur pédagogique).",
  ];
  const limitations = [
    "Aucune réaction secondaire, aucune cinétique temporelle réelle : le mélange est supposé à l'équilibre.",
    "Aucun protocole opératoire, aucune donnée de toxicité, aucune substance dangereuse.",
    "L'effet sur organisme modèle est une fonction mathématique bornée, sans valeur toxicologique.",
    "Les animations sont des illustrations déterministes, pas des mesures.",
  ];

  return {
    id: spec.id,
    version: spec.version,
    name: "Laboratoire de chimie virtuel (NEXUS LAB)",
    modelLevel: spec.modelLevel,
    capabilities: [
      "wetlab-vessels",
      "wetlab-acid-base-equilibrium",
      "wetlab-titration-curve",
      "wetlab-indicators",
      "wetlab-precipitation",
      "wetlab-redox-schematic",
      "wetlab-molecule-builder",
      "wetlab-model-organisms",
      "wetlab-animations",
    ],
    async isAvailable() {
      return Object.keys(deps.atomicWeights).length > 0;
    },
    validateInput(input: unknown): ValidationResult {
      const issues: ValidationResult["issues"] = [];
      if (!input || typeof input !== "object") {
        return { valid: false, issues: [{ code: "BAD_INPUT", message: "Entrée attendue : { experiment, moleculeAtoms? }.", severity: "error" }] };
      }
      const typed = input as Partial<WetLabEngineInput>;
      if (!typed.experiment || typeof typed.experiment !== "object") {
        issues.push({ code: "NO_EXPERIMENT", message: "Description d'expérience manquante.", severity: "error" });
        return { valid: false, issues };
      }
      const exp = typed.experiment;
      if (!VESSELS.some((v) => v.id === exp.vesselId)) {
        issues.push({ code: "BAD_VESSEL", message: "Verrerie inconnue.", severity: "error" });
      }
      if (!Array.isArray(exp.steps)) {
        issues.push({ code: "BAD_STEPS", message: "Les ajouts doivent être une liste.", severity: "error" });
      } else if (exp.steps.length > MAX_STEPS) {
        issues.push({ code: "TOO_MANY_STEPS", message: `${MAX_STEPS} ajouts maximum par expérience.`, severity: "error" });
      } else {
        exp.steps.forEach((step, i) => {
          if (!findSpecies(step.speciesId)) {
            issues.push({ code: "BAD_SPECIES", message: `Ajout ${i + 1} : espèce inconnue.`, severity: "error", path: `steps[${i}]` });
          }
          if (typeof step.volumeMl !== "number" || step.volumeMl < 0 || step.volumeMl > 500) {
            issues.push({ code: "BAD_VOLUME", message: `Ajout ${i + 1} : volume hors bornes (0–500 mL).`, severity: "error", path: `steps[${i}]` });
          }
        });
      }
      if (exp.modelOrganismId && !["parametie", "daphnie", "levure", "plantule"].includes(exp.modelOrganismId)) {
        issues.push({ code: "BAD_ORGANISM", message: "Organisme modèle inconnu.", severity: "error" });
      }
      return { valid: issues.every((i) => i.severity !== "error"), issues };
    },
    async run(input: WetLabEngineInput, context?: EngineContext): Promise<EngineResult<LabOutput>> {
      const started = Date.now();
      const meta = await startMetadata({
        engine: spec,
        method:
          "wetlab-model-v1 : stœchiométrie exacte, électroneutralité acido-basique par bissection, conductivité de Kohlrausch simplifiée, indicateurs par zone de virage, organisme modèle borné.",
        input,
        units: { volume: "mL", ph: "unité pH", conductivity: "mS/cm", temperature: "°C", osmolarity: "mOsm/L" },
        assumptions,
        limitations,
        now: context?.now,
      });
      if (context?.signal?.aborted) {
        return { ok: false, error: "Calcul annulé.", unsupported: false, metadata: finishMetadata(meta, "cancelled", started) };
      }
      const validation = this.validateInput(input);
      if (!validation.valid) {
        const message = validation.issues.map((i) => i.message).join(" ");
        return { ok: false, error: message, unsupported: false, metadata: finishMetadata(meta, "error", started) };
      }

      const warningsFr: string[] = [];
      const exp = input.experiment;
      const vessel = vesselOf(exp.vesselId);
      const contents = stepsToContents(exp.steps, warningsFr);
      const volumeMl = totalVolumeMl(contents);

      if (contents.length === 0) {
        warningsFr.push("Le récipient est vide : versez au moins une espèce pour démarrer l'expérience.");
      }
      if (volumeMl > vessel.capacityMl) {
        warningsFr.push(
          `Débordement : ${volumeMl.toFixed(1)} mL pour une contenance de ${vessel.capacityMl} mL (${vessel.labelFr}).`,
        );
      }

      const temperatureC = Number(exp.targetTemperatureC ?? 25);
      const stirring = (exp.tools ?? []).includes("agitateur");
      const heating = (exp.tools ?? []).includes("brulant");

      const outcome = runReactions({ contents, volumeMl, temperatureC, stirring, heating });
      warningsFr.push(...outcome.warningsFr);
      const solution = buildSolutionState(outcome, volumeMl);

      /* ---------------- Métriques affichées ---------------- */
      const metrics: LabMetric[] = [];
      metrics.push({
        labelFr: "pH du mélange",
        value: outcome.ph,
        unit: "pH",
        status: "computed",
        noteFr: "Électroneutralité exacte (bissection) : activité = concentration, 25 °C.",
      });
      metrics.push({
        labelFr: "Volume total",
        value: solution.volumeMl,
        unit: "mL",
        status: "computed",
        noteFr: "Somme des volumes versés (additivité supposée).",
      });
      metrics.push({
        labelFr: "Conductivité",
        value: outcome.conductivityMSmPerCm,
        unit: "mS/cm",
        status: "computed",
        noteFr: "Loi de Kohlrausch simplifiée : Σ(C_i · z_i · mobilité ionique relative).",
      });
      metrics.push({
        labelFr: "Température simulée",
        value: outcome.temperatureAfterC,
        unit: "°C",
        status: "computed",
        noteFr: "Thermochimie pédagogique : neutralisation ≈ −56 kJ/mol, capacité thermique de l'eau 4,18 J·g⁻¹·K⁻¹.",
      });
      metrics.push({
        labelFr: "Aspect",
        value: solution.colorLabelFr,
        unit: "",
        status: INDICATOR_BY_SPECIES.size > 0 ? "computed" : "illustrative",
        noteFr: "Couleur calculée par zone de virage de l'indicateur ou par mélange pondéré des espèces colorées.",
      });
      if (outcome.precipitates.length > 0) {
        metrics.push({
          labelFr: "Précipité",
          value: outcome.precipitates.map((p) => p.formula).join(" + "),
          unit: "",
          status: "computed",
          noteFr: outcome.precipitates.map((p) => `${p.labelFr} : ${fmt(p.mol * 1000, 3)} mmol`).join(" · "),
        });
      }
      if (outcome.bubbling) {
        metrics.push({
          labelFr: "Dégagement gazeux",
          value: "CO₂",
          unit: "",
          status: "computed",
          noteFr: "Effervescence modélisée à partir des moles de carbonate protonées.",
        });
      }
      const water = contents.find((c) => c.speciesId === WATER_ID);
      const aqueousWithoutWater =
        !water &&
        contents.length > 0 &&
        contents.every((c) => findSpecies(c.speciesId)?.state !== "aqueous" && c.speciesId !== WATER_ID);
      if (aqueousWithoutWater) {
        metrics.push({
          labelFr: "Solvant",
          value: "aucun solvant aqueux versé",
          unit: "",
          status: "computed",
          noteFr: "Les équilibres acido-basiques modélisés supposent une solution aqueuse.",
        });
      }

      /* ---------------- Instruments activés ---------------- */
      const tools = new Set(exp.tools ?? []);
      const instrumentValues: LabMetric[] = [];
      if (tools.has("phmetre")) {
        instrumentValues.push({ labelFr: "Lecture pH-mètre", value: outcome.ph.toFixed(2), unit: "pH", status: "computed" });
      }
      if (tools.has("conductimetre")) {
        instrumentValues.push({
          labelFr: "Lecture conductimètre",
          value: outcome.conductivityMSmPerCm,
          unit: "mS/cm",
          status: "computed",
        });
      }
      if (tools.has("thermometre")) {
        instrumentValues.push({
          labelFr: "Lecture thermomètre",
          value: outcome.temperatureAfterC,
          unit: "°C",
          status: "computed",
        });
      }
      metrics.push(...instrumentValues);

      /* ---------------- Courbe de titrage ---------------- */
      const titrationCurve = buildTitrationCurve(exp.steps, temperatureC);
      const equivalenceMl = detectEquivalence(titrationCurve);

      /* ---------------- Organisme modèle ---------------- */
      let organism: LabOutput["organism"] = null;
      if (exp.modelOrganismId) {
        const osmolarity = estimateOsmolarity(
          Object.entries(outcome.speciesMol).map(([id, mol]) => {
            const s = findSpecies(id);
            return { particles: s?.ions?.reduce((n, ion) => n + ion.count, 0) ?? 1, mmolPerL: (mol * 1000) / Math.max(volumeMl, 1e-6) };
          }),
        );
        const ethanolMol = outcome.speciesMol["ethanol"] ?? 0;
        organism = evaluateOrganism({
          organismId: exp.modelOrganismId,
          ph: outcome.ph,
          temperatureC: outcome.temperatureAfterC,
          osmolarityMOsm: osmolarity,
          ethanolFraction: Math.min(0.2, (ethanolMol * 46.068) / Math.max(1, volumeMl)),
        });
        void exp.sampleFraction;
      }

      /* ---------------- Atelier de synthèse ---------------- */
      const molecule = input.moleculeAtoms
        ? buildMolecule({
            atoms: input.moleculeAtoms,
            atomicWeights: deps.atomicWeights,
            knownSymbols: deps.knownSymbols,
          })
        : null;
      if (molecule && molecule.warningsFr.length > 0) warningsFr.push(...molecule.warningsFr);

      /* ---------------- Animations ---------------- */
      const animation = buildAnimation({
        solution,
        capacityMl: vessel.capacityMl,
        records: outcome.records,
      });

      /* ---------------- Synthèse rédigée ---------------- */
      const summaryParts: string[] = [];
      summaryParts.push(
        `${vessel.labelFr} : ${solution.volumeMl.toFixed(1)} mL, ${fmt(volumeMl / vessel.capacityMl, 2) * 100} % de la contenance.`,
      );
      summaryParts.push(`pH calculé ${outcome.ph.toFixed(2)} · conductivité ${outcome.conductivityMSmPerCm} mS/cm · ${solution.colorLabelFr}.`);
      if (outcome.records.length > 0) {
        summaryParts.push(
          `Réactions modélisées : ${outcome.records.map((r) => `${r.titleFr} (${r.convertedPercent} %)`).join(" ; ")}.`,
        );
      } else {
        summaryParts.push("Aucune réaction quantitative détectée entre les espèces versées.");
      }
      if (equivalenceMl !== null) summaryParts.push(`Équivalence repérée par le saut de pH vers ${equivalenceMl} mL.`);
      if (organism) summaryParts.push(`Organisme modèle (${organism.organismNameFr}) : ${organism.effectFr}.`);
      if (molecule && molecule.formula) summaryParts.push(`Composé assemblé : ${molecule.formula} (${molecule.compoundCode}).`);

      const value: LabOutput = {
        vesselId: vessel.id,
        solution,
        metrics,
        reactions: outcome.records,
        titrationCurve,
        equivalenceMl,
        warningsFr: [...new Set(warningsFr)],
        organism,
        animation,
        molecule,
        chargeBalance: outcome.chargeBalance,
        summaryFr: summaryParts.join(" "),
        safetyNoticeFr: SAFETY_NOTICE_FR,
      };

      return { ok: true, value, metadata: finishMetadata(meta, "completed", started) };
    },
  };
}

/** Export CSV du compte rendu (points de titrage + métriques). */
export function labToCsv(output: LabOutput): string {
  const rows: string[][] = [["type", "volume_mL", "ph", "conductivite_mS_cm", "couleur"]];
  for (const p of output.titrationCurve) {
    rows.push(["titrage", String(p.volumeMl), String(p.ph), String(p.conductivity), p.colorLabelFr]);
  }
  rows.push([]);
  rows.push(["metrique", "valeur", "unite"]);
  for (const m of output.metrics) rows.push([m.labelFr, String(m.value), m.unit]);
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

function csvCell(value: string): string {
  return /[",;\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
