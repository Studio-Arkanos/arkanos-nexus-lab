import {
  formatHillFormula,
  molarMassFromCounts,
  parseSdf,
  type MolarMassResult,
  type SdfMolecule,
} from "@nexus-lab/chemistry";
import type { ChemicalElement } from "@nexus-lab/domain";
import type {
  MoleculeFormat,
  RdkitAnalysisOutput,
  RdkitAnalyzeInput,
  RdkitBondStereo,
  RdkitChiralCenter,
  RdkitCoreResult,
  RdkitDescriptors,
  RdkitModuleLike,
  RdkitMolLike,
  RdkitStereoAnalysis,
} from "./rdkitTypes";
import { MAX_ATOMS } from "./moleculeValidator";

export const MAX_MOLECULE_TEXT_BYTES = 2 * 1024 * 1024;

export function detectFormat(text: string): MoleculeFormat | null {
  const t = text.trimStart();
  if (!t) return null;
  if (/V2000|V3000/.test(text) || /^\$\$\$\$/m.test(text)) {
    return /\bV3000\b/.test(text) || !text.trimStart().startsWith("InChI=") ? "sdf" : "sdf";
  }
  if (/^InChI=/.test(t)) return "inchi";
  if (/^(ATOM|HETATM|HEADER|COMPND)\b/m.test(t)) return "pdb";
  if (/@<TRIPOS>/.test(t)) return "mol2";
  if (/^<\?xml|<molecule/.test(t)) return "cml";
  if (/^\d+\s*\n/.test(t) && t.split("\n").length > 2) return "xyz";
  if (!/\s/.test(t.trim())) return "smiles";
  return null;
}

/** Traduit les diagnostics RDKit les plus fréquents en messages français clairs tout en gardant le détail. */
export function translateRdkitDiagnostics(rawLog: string, format: MoleculeFormat): string[] {
  const lines = rawLog
    .split(/\r?\n/)
    .map((l) => l.replace(/^\[\d{2}:\d{2}:\d{2}\]\s*/, "").trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [`Entrée ${format.toUpperCase()} invalide ou illisible par RDKit.`];
  }

  return lines.map((line) => {
    const val = line.match(/Explicit valence for atom # (\d+)\s+([A-Za-z]+),\s*(\d+),\s*is greater than permitted/i);
    if (val) {
      const atomNum = Number(val[1]) + 1;
      return `Valence dépassée sur l'atome #${atomNum} (${val[2]}) : ${val[3]} liaisons dépassent la valence autorisée (${line}).`;
    }
    if (/unclosed ring/i.test(line)) {
      return `Cycle non refermé dans la chaîne SMILES (${line}).`;
    }
    if (/extra close parentheses|extra open parentheses|parenthes/i.test(line)) {
      return `Parenthèses non appariées dans la syntaxe SMILES (${line}).`;
    }
    if (/SMILES Parse Error/i.test(line)) {
      return `Erreur de syntaxe SMILES (${line}).`;
    }
    if (/kekulize/i.test(line)) {
      return `Système aromatique impossible à kékuliser : vérifiez les ordres de liaison ou hydrogènes implicites (${line}).`;
    }
    return line;
  });
}

function hasUsable2dCoords(mol: SdfMolecule): boolean {
  if (mol.atoms.length <= 1) return true;
  return mol.atoms.some((a) => Math.abs(a.x) > 1e-4 || Math.abs(a.y) > 1e-4);
}

function parseStereoTagsJson(raw: string, totalCenters: number, unspecifiedCenters: number): RdkitStereoAnalysis {
  const chiralCenters: RdkitChiralCenter[] = [];
  const bondStereo: RdkitBondStereo[] = [];
  try {
    const parsed = JSON.parse(raw) as {
      CIP_atoms?: Array<[number, string]>;
      CIP_bonds?: Array<[number, number, string]>;
    };
    if (Array.isArray(parsed.CIP_atoms)) {
      for (const entry of parsed.CIP_atoms) {
        if (Array.isArray(entry) && typeof entry[0] === "number" && typeof entry[1] === "string") {
          chiralCenters.push({ atomIndex: entry[0], configuration: entry[1] });
        }
      }
    }
    if (Array.isArray(parsed.CIP_bonds)) {
      for (const entry of parsed.CIP_bonds) {
        if (Array.isArray(entry) && typeof entry[0] === "number" && typeof entry[1] === "number" && typeof entry[2] === "string") {
          bondStereo.push({ atomA: entry[0], atomB: entry[1], configuration: entry[2] });
        }
      }
    }
  } catch {
    // JSON absent ou partiel
  }
  return {
    chiralCenters,
    bondStereo,
    totalStereoCenters: totalCenters,
    unspecifiedStereoCenters: unspecifiedCenters,
  };
}

function numField(obj: Record<string, unknown>, key: string): number {
  const v = obj[key];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function parseDescriptorsJson(raw: string): RdkitDescriptors | null {
  try {
    const d = JSON.parse(raw) as Record<string, unknown>;
    return {
      exactmw: numField(d, "exactmw"),
      amw: numField(d, "amw"),
      tpsa: numField(d, "tpsa"),
      clogp: numField(d, "CrippenClogP"),
      hbd: numField(d, "NumHBD"),
      hba: numField(d, "NumHBA"),
      rotatableBonds: numField(d, "NumRotatableBonds"),
      heavyAtoms: numField(d, "NumHeavyAtoms"),
      atoms: numField(d, "NumAtoms"),
      rings: numField(d, "NumRings"),
      aromaticRings: numField(d, "NumAromaticRings"),
      fractionCsp3: numField(d, "FractionCSP3"),
    };
  } catch {
    return null;
  }
}

function themeRdkitSvgDark(svg: string): string {
  return svg
    .replace(/fill:#FFFFFF/gi, "fill:#0A101F")
    .replace(/#000000/gi, "#DFF1FF")
    .replace(/#FF0000/gi, "#FF5D7A")
    .replace(/#0000FF/gi, "#4F8FFF")
    .replace(/#00CC00/gi, "#5DFFA0")
    .replace(/#33CCCC/gi, "#9CFF9C")
    .replace(/#CCCC00/gi, "#FFE66D")
    .replace(/#FF8000/gi, "#FFB454")
    .replace(/#7F0000/gi, "#D08A5A")
    .replace(/#A000A0/gi, "#C88CFF");
}

function buildElementStubMap(atomicWeights?: Record<string, number | null>): Map<string, ChemicalElement> | null {
  if (!atomicWeights) return null;
  const map = new Map<string, ChemicalElement>();
  let idx = 1;
  for (const [symbol, atomicWeight] of Object.entries(atomicWeights)) {
    map.set(symbol, {
      atomicNumber: idx++,
      symbol,
      name: symbol,
      nameFr: symbol,
      atomicWeight,
      atomicWeightRaw: atomicWeight !== null ? String(atomicWeight) : null,
      group: null,
      period: 1,
      block: "s",
      category: null,
      electronConfiguration: null,
      electronConfigurationPredicted: false,
      electronegativity: null,
      atomicRadius_pm: null,
      ionizationEnergy_eV: null,
      electronAffinity_eV: null,
      oxidationStates: null,
      standardState: null,
      meltingPoint_K: null,
      boilingPoint_K: null,
      density_g_cm3: null,
      yearDiscovered: null,
      cpkHexColor: null,
    });
  }
  return map;
}

/**
 * Exécute l'analyse chimio-informatique complète avec une instance RDKit chargée.
 * Tous les pointeurs WASM (`Mol`, `Log`) sont libérés dans un bloc `finally`.
 */
export function analyzeWithRdkit(rdkit: RdkitModuleLike, input: RdkitAnalyzeInput): RdkitCoreResult {
  const raw = input.text ?? "";
  if (!raw.trim()) {
    return { ok: false, error: "Entrée moléculaire vide.", unsupported: false };
  }
  if (raw.length > MAX_MOLECULE_TEXT_BYTES) {
    return { ok: false, error: "Fichier ou texte trop volumineux (2 Mio maximum).", unsupported: false };
  }

  const fmt = input.format ?? detectFormat(raw);
  if (!fmt) {
    return { ok: false, error: "Format moléculaire non reconnu (attendu : SMILES ou MOL/SDF V2000/V3000).", unsupported: false };
  }
  if (fmt === "inchi") {
    return {
      ok: false,
      unsupported: true,
      error:
        "Entrée InChI non prise en charge par RDKit MinimalLib dans cette version (seuls SMILES et MOL/SDF V2000/V3000 sont lus en entrée ; InChI et InChIKey sont générés en sortie).",
    };
  }
  if (fmt !== "smiles" && fmt !== "mol" && fmt !== "sdf") {
    return {
      ok: false,
      unsupported: true,
      error: `Format ${fmt.toUpperCase()} non pris en charge par RDKit MinimalLib (SMILES et MOL/SDF uniquement).`,
    };
  }

  // Pour SDF multi-enregistrements, ne lire que le premier bloc jusqu'à $$$$
  const firstRecord = fmt === "smiles" ? raw.trim() : raw.split(/^\$\$\$\$/m)[0] ?? raw;

  let errLog = null;
  let mol: RdkitMolLike | null = null;
  let molH: RdkitMolLike | null = null;

  try {
    errLog = rdkit.set_log_capture("rdApp.error");
    errLog?.clear_buffer();
    mol = rdkit.get_mol(firstRecord, JSON.stringify({ removeHs: false }));
    const rawLog = errLog?.get_buffer() ?? "";

    if (!mol || !mol.is_valid()) {
      const diagnostics = translateRdkitDiagnostics(rawLog, fmt);
      return {
        ok: false,
        unsupported: false,
        error: diagnostics.join(" "),
        rawLog,
      };
    }

    const descriptors = parseDescriptorsJson(mol.get_descriptors());
    if (descriptors && descriptors.atoms > MAX_ATOMS) {
      return {
        ok: false,
        unsupported: true,
        error: `Structure trop grande (${descriptors.atoms} atomes > ${MAX_ATOMS} maximum).`,
      };
    }

    // Génération des coordonnées 2D si demandée, si format SMILES/V3000, ou si coordonnées absentes
    let initialBlock = mol.get_v2Kmolblock();
    const parsedInitial = parseSdf(initialBlock);
    const shouldGenerate2d =
      Boolean(input.regenerateCoords) ||
      fmt === "smiles" ||
      /V3000/.test(firstRecord) ||
      !parsedInitial.ok ||
      !hasUsable2dCoords(parsedInitial.value);

    if (shouldGenerate2d) {
      rdkit.prefer_coordgen?.(true);
      mol.set_new_coords(true);
      initialBlock = mol.get_v2Kmolblock();
    }

    const parsedV2000 = parseSdf(initialBlock);
    const parsedStructure = parsedV2000.ok ? parsedV2000.value : null;

    // Comptage exact des atomes (avec hydrogènes implicites) + formule de Hill via add_hs()
    let elementCounts: Record<string, number> = parsedStructure?.elementCounts ?? {};
    let formalCharge = parsedStructure?.formalCharge ?? 0;
    let totalAtomsWithH = parsedStructure?.atoms.length ?? 0;

    try {
      const hBlock = mol.add_hs();
      molH = rdkit.get_mol(hBlock, JSON.stringify({ removeHs: false }));
      const hV2k = molH ? molH.get_v2Kmolblock() : hBlock;
      const parsedH = parseSdf(hV2k);
      if (parsedH.ok) {
        elementCounts = parsedH.value.elementCounts;
        formalCharge = parsedH.value.formalCharge;
        totalAtomsWithH = parsedH.value.atoms.length;
      }
    } catch {
      // Conserve le comptage initial si add_hs échoue sur un cas limite
    }

    const formula = Object.keys(elementCounts).length > 0 ? formatHillFormula(elementCounts, formalCharge) : null;

    let canonicalSmiles: string | null = null;
    try {
      canonicalSmiles = mol.get_smiles() || null;
    } catch {
      canonicalSmiles = null;
    }

    let inchi: string | null = null;
    let inchikey: string | null = null;
    try {
      const rawInchi = mol.get_inchi();
      if (rawInchi && rawInchi.startsWith("InChI=")) {
        inchi = rawInchi;
        inchikey = rdkit.get_inchikey_for_inchi(rawInchi) || null;
      }
    } catch {
      inchi = null;
      inchikey = null;
    }

    const stereo = parseStereoTagsJson(
      mol.get_stereo_tags(),
      descriptors?.heavyAtoms !== undefined ? numCentersFromRaw(mol.get_descriptors(), "NumAtomStereoCenters") : 0,
      descriptors?.heavyAtoms !== undefined ? numCentersFromRaw(mol.get_descriptors(), "NumUnspecifiedAtomStereoCenters") : 0,
    );

    const elemMap = buildElementStubMap(input.atomicWeights);
    let molarMass: MolarMassResult | null = null;
    if (elemMap && Object.keys(elementCounts).length > 0) {
      const mm = molarMassFromCounts(elementCounts, elemMap);
      if (mm.ok) molarMass = mm.value;
    }

    const svgWidth = input.svgWidth ?? 420;
    const svgHeight = input.svgHeight ?? 300;
    let svg: string | null = null;
    try {
      const rawSvg = mol.get_svg(svgWidth, svgHeight);
      svg = input.svgTheme === "dark" ? themeRdkitSvgDark(rawSvg) : rawSvg;
    } catch {
      svg = null;
    }

    const warningsRaw = rawLog.trim();

    const out: RdkitAnalysisOutput = {
      valid: true,
      diagnostics: warningsRaw ? translateRdkitDiagnostics(warningsRaw, fmt) : [],
      rawLog: warningsRaw,
      inputFormat: fmt,
      canonicalSmiles,
      inchi,
      inchikey,
      formula,
      formalCharge,
      atomCount: descriptors?.atoms ?? totalAtomsWithH,
      heavyAtomCount: descriptors?.heavyAtoms ?? parsedStructure?.atoms.filter((a) => a.symbol !== "H").length ?? 0,
      bondCount: parsedStructure?.bonds.length ?? 0,
      molblockV2000: initialBlock,
      parsedStructure,
      elementCounts,
      exactMass: descriptors ? descriptors.exactmw : null,
      rdkitAvgMolWt: descriptors ? descriptors.amw : null,
      molarMass,
      stereo,
      descriptors,
      svg,
      rdkitVersion: rdkit.version(),
    };

    return { ok: true, value: out };
  } finally {
    molH?.delete();
    mol?.delete();
    errLog?.delete();
  }
}

function numCentersFromRaw(rawJson: string, key: string): number {
  try {
    const obj = JSON.parse(rawJson) as Record<string, unknown>;
    const v = obj[key];
    return typeof v === "number" && Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}
