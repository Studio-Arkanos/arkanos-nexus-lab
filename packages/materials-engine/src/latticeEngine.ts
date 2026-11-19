/**
 * Solveur géométrique et cristallographique déterministe (`crystal-lattice-solver`, niveau L2).
 *
 * Calcule uniquement des grandeurs géométriques exactes de mailles de Bravais idéales
 * (volume, coordinence, facteur de compacité de sphères dures, masse volumique théorique)
 * et génère la représentation 3D SDF V2000 correspondante.
 *
 * Règle stricte du cahier des charges (§5.6) :
 * - Ne jamais extrapoler de propriété macroscopique (module d'Young, conductivité, dureté)
 *   à partir d'une maille élémentaire seule.
 */
import { serializeSdfV2000 } from "@nexus-lab/chemistry";
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationIssue,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";
import type { CrystalLatticeInput, CrystalLatticeResult, CrystalSystemKey, LatticeAtomProjection } from "./types";

export const CRYSTAL_LATTICE_SOLVER_ID = "crystal-lattice-solver";
export const CRYSTAL_LATTICE_SOLVER_VERSION = "1.0.0";

/** Constante d'Avogadro exacte (SI / CODATA 2022, mol⁻¹). */
export const AVOGADRO_CONSTANT = 6.02214076e23;

const SYSTEM_META: Record<
  CrystalSystemKey,
  {
    label: string;
    spaceGroup: string;
    zFormulaUnits: number;
    atomsPerCell: number;
    coordination: number;
  }
> = {
  sc: { label: "Cubique simple (CS)", spaceGroup: "Pm-3m (n° 221)", zFormulaUnits: 1, atomsPerCell: 1, coordination: 6 },
  bcc: { label: "Cubique centré (CC)", spaceGroup: "Im-3m (n° 229)", zFormulaUnits: 2, atomsPerCell: 2, coordination: 8 },
  fcc: { label: "Cubique à faces centrées (CFC)", spaceGroup: "Fm-3m (n° 225)", zFormulaUnits: 4, atomsPerCell: 4, coordination: 12 },
  diamond: { label: "Cubique diamant", spaceGroup: "Fd-3m (n° 227)", zFormulaUnits: 8, atomsPerCell: 8, coordination: 4 },
  hcp: { label: "Hexagonal compact (HC)", spaceGroup: "P6₃/mmc (n° 194)", zFormulaUnits: 6, atomsPerCell: 6, coordination: 12 },
  rocksalt: { label: "Halite / NaCl (CFC ionique)", spaceGroup: "Fm-3m (n° 225)", zFormulaUnits: 4, atomsPerCell: 8, coordination: 6 },
};

const VALID_SYMBOL_RE = /^[A-Z][a-z]?$/;

export function validateCrystalLatticeInput(raw: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (!raw || typeof raw !== "object") {
    return { valid: false, issues: [{ code: "INVALID_INPUT", message: "Entrée attendue sous forme d'objet.", severity: "error" }] };
  }
  const inp = raw as Partial<CrystalLatticeInput>;
  if (!inp.system || !(inp.system in SYSTEM_META)) {
    issues.push({ code: "INVALID_SYSTEM", message: "Système cristallin non pris en charge (sc, bcc, fcc, diamond, hcp, rocksalt).", path: "system", severity: "error" });
  }
  if (typeof inp.a_A !== "number" || !Number.isFinite(inp.a_A) || inp.a_A <= 0.5 || inp.a_A > 30) {
    issues.push({ code: "INVALID_LATTICE_A", message: "Paramètre de maille a doit être compris entre 0,5 et 30 Å.", path: "a_A", severity: "error" });
  }
  if (inp.system === "hcp" && inp.c_A !== undefined && (typeof inp.c_A !== "number" || !Number.isFinite(inp.c_A) || inp.c_A <= 0.5 || inp.c_A > 50)) {
    issues.push({ code: "INVALID_LATTICE_C", message: "Paramètre c doit être compris entre 0,5 et 50 Å.", path: "c_A", severity: "error" });
  }
  if (typeof inp.primarySymbol !== "string" || !VALID_SYMBOL_RE.test(inp.primarySymbol)) {
    issues.push({ code: "INVALID_SYMBOL", message: "Symbole chimique principal invalide.", path: "primarySymbol", severity: "error" });
  }
  if (typeof inp.molarMassPrimary_g_mol !== "number" || !Number.isFinite(inp.molarMassPrimary_g_mol) || inp.molarMassPrimary_g_mol <= 0) {
    issues.push({ code: "INVALID_MOLAR_MASS", message: "Masse molaire principale strictement positive requise.", path: "molarMassPrimary_g_mol", severity: "error" });
  }
  if (inp.system === "rocksalt") {
    if (typeof inp.secondarySymbol !== "string" || !VALID_SYMBOL_RE.test(inp.secondarySymbol)) {
      issues.push({ code: "MISSING_SECONDARY", message: "Un second symbole chimique est requis pour la structure halite.", path: "secondarySymbol", severity: "error" });
    }
    if (typeof inp.molarMassSecondary_g_mol !== "number" || !Number.isFinite(inp.molarMassSecondary_g_mol) || inp.molarMassSecondary_g_mol <= 0) {
      issues.push({ code: "INVALID_SECONDARY_MASS", message: "Masse molaire du second ion strictement positive requise.", path: "molarMassSecondary_g_mol", severity: "error" });
    }
  }
  return { valid: issues.every((i) => i.severity !== "error"), issues };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function dist(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function connectByDistance(atoms: LatticeAtomProjection[], targetDist: number, tol = 0.08): Array<{ a: number; b: number; order: number }> {
  const bonds: Array<{ a: number; b: number; order: number }> = [];
  for (let i = 0; i < atoms.length; i++) {
    for (let j = i + 1; j < atoms.length; j++) {
      const d = dist(atoms[i]!, atoms[j]!);
      if (Math.abs(d - targetDist) <= tol) {
        bonds.push({ a: atoms[i]!.index, b: atoms[j]!.index, order: 1 });
      }
    }
  }
  return bonds;
}

function buildLatticeGeometry(input: CrystalLatticeInput, cUsed: number, nnDist: number): { atoms: LatticeAtomProjection[]; bonds: Array<{ a: number; b: number }> } {
  const a = input.a_A;
  const p = input.primarySymbol;
  const s = input.secondarySymbol ?? p;
  const rawAtoms: Array<{ symbol: string; x: number; y: number; z: number }> = [];
  let bonds: Array<{ a: number; b: number }> = [];

  const pushUnique = (symbol: string, x: number, y: number, z: number) => {
    const cx = round4(x);
    const cy = round4(y);
    const cz = round4(z);
    if (!rawAtoms.some((at) => Math.abs(at.x - cx) < 1e-3 && Math.abs(at.y - cy) < 1e-3 && Math.abs(at.z - cz) < 1e-3)) {
      rawAtoms.push({ symbol, x: cx, y: cy, z: cz });
    }
  };

  if (input.system === "sc" || input.system === "bcc" || input.system === "fcc" || input.system === "diamond") {
    // 8 sommets du cube conventionnel [0, a]^3 centré autour de (0, 0, 0)
    const half = a / 2;
    for (const ix of [-0.5, 0.5]) {
      for (const iy of [-0.5, 0.5]) {
        for (const iz of [-0.5, 0.5]) {
          pushUnique(p, ix * a, iy * a, iz * a);
        }
      }
    }
    if (input.system === "bcc") {
      pushUnique(p, 0, 0, 0);
    } else if (input.system === "fcc" || input.system === "diamond") {
      // 6 centres de faces
      pushUnique(p, 0, 0, -half);
      pushUnique(p, 0, 0, half);
      pushUnique(p, 0, -half, 0);
      pushUnique(p, 0, half, 0);
      pushUnique(p, -half, 0, 0);
      pushUnique(p, half, 0, 0);
      if (input.system === "diamond") {
        // 4 sites tétraédriques intérieurs
        for (const [fx, fy, fz] of [
          [-0.25, -0.25, -0.25],
          [-0.25, 0.25, 0.25],
          [0.25, -0.25, 0.25],
          [0.25, 0.25, -0.25],
        ] as const) {
          pushUnique(p, fx * a, fy * a, fz * a);
        }
      }
    }
  } else if (input.system === "hcp") {
    // Prisme hexagonal complet centré autour de z=0 (17 atomes : base z=-c/2, couche B z=0, haut z=+c/2)
    const hexPts = (zCoord: number) => {
      pushUnique(p, 0, 0, zCoord);
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3;
        pushUnique(p, a * Math.cos(ang), a * Math.sin(ang), zCoord);
      }
    };
    hexPts(-cUsed / 2);
    hexPts(cUsed / 2);
    // 3 atomes centraux de la couche B à z = 0
    for (const k of [0, 2, 4]) {
      const ang = (k * Math.PI) / 3 + Math.PI / 6;
      const rB = a / Math.sqrt(3);
      pushUnique(p, rB * Math.cos(ang), rB * Math.sin(ang), 0);
    }
  } else if (input.system === "rocksalt") {
    // Bloc 3x3x3 de sites alternés (27 nœuds = 14 + 13 ions) sur demi-paramètre a/2
    const step = a / 2;
    for (let ix = -1; ix <= 1; ix++) {
      for (let iy = -1; iy <= 1; iy++) {
        for (let iz = -1; iz <= 1; iz++) {
          const sym = (Math.abs(ix + iy + iz) % 2 === 0) ? p : s;
          pushUnique(sym, ix * step, iy * step, iz * step);
        }
      }
    }
  }

  const atoms: LatticeAtomProjection[] = rawAtoms.map((at, idx) => ({
    index: idx + 1,
    symbol: at.symbol,
    x: at.x,
    y: at.y,
    z: at.z,
  }));

  if (input.system === "sc") {
    bonds = connectByDistance(atoms, a, 0.12).map(({ a: i, b: j }) => ({ a: i, b: j }));
  } else if (input.system === "rocksalt") {
    bonds = connectByDistance(atoms, a / 2, 0.12).map(({ a: i, b: j }) => ({ a: i, b: j }));
  } else if (input.system === "bcc" || input.system === "fcc" || input.system === "diamond") {
    // Plus proches voisins + arêtes du cube pour matérialiser la maille
    const nnBonds = connectByDistance(atoms, nnDist, 0.12);
    const edgeBonds = connectByDistance(atoms, a, 0.12).filter(
      (eb) => !nnBonds.some((nb) => nb.a === eb.a && nb.b === eb.b),
    );
    bonds = [...nnBonds, ...edgeBonds].map(({ a: i, b: j }) => ({ a: i, b: j }));
  } else {
    // HCP : plus proches voisins à distance a ou c/a
    const nnA = connectByDistance(atoms, a, 0.12);
    const nnInter = connectByDistance(atoms, nnDist, 0.12).filter(
      (eb) => !nnA.some((nb) => nb.a === eb.a && nb.b === eb.b),
    );
    bonds = [...nnA, ...nnInter].map(({ a: i, b: j }) => ({ a: i, b: j }));
  }

  return { atoms, bonds };
}

export function solveCrystalLatticeSync(input: CrystalLatticeInput): CrystalLatticeResult {
  const meta = SYSTEM_META[input.system];
  const a = input.a_A;
  const idealRatio = Math.sqrt(8 / 3);
  const cUsed = input.system === "hcp" ? (input.c_A ?? a * idealRatio) : a;

  let cellVolume_A3 = a * a * a;
  let nearestNeighbor_A = a;
  let hardSphereRadius_A = a / 2;
  let atomicPackingFactor = Math.PI / 6;

  switch (input.system) {
    case "sc":
      cellVolume_A3 = a ** 3;
      nearestNeighbor_A = a;
      hardSphereRadius_A = a / 2;
      atomicPackingFactor = Math.PI / 6;
      break;
    case "bcc":
      cellVolume_A3 = a ** 3;
      nearestNeighbor_A = (Math.sqrt(3) * a) / 2;
      hardSphereRadius_A = nearestNeighbor_A / 2;
      atomicPackingFactor = (Math.sqrt(3) * Math.PI) / 8;
      break;
    case "fcc":
      cellVolume_A3 = a ** 3;
      nearestNeighbor_A = a / Math.SQRT2;
      hardSphereRadius_A = nearestNeighbor_A / 2;
      atomicPackingFactor = (Math.SQRT2 * Math.PI) / 6;
      break;
    case "diamond":
      cellVolume_A3 = a ** 3;
      nearestNeighbor_A = (Math.sqrt(3) * a) / 4;
      hardSphereRadius_A = nearestNeighbor_A / 2;
      atomicPackingFactor = (Math.sqrt(3) * Math.PI) / 16;
      break;
    case "hcp": {
      // Maille prisme hexagonal complet (Z = 6 atomes, base = 3 * sqrt(3)/2 * a^2)
      cellVolume_A3 = ((3 * Math.sqrt(3)) / 2) * a * a * cUsed;
      const dOutOfPlane = Math.hypot(a / Math.sqrt(3), cUsed / 2);
      nearestNeighbor_A = Math.min(a, dOutOfPlane);
      hardSphereRadius_A = nearestNeighbor_A / 2;
      // Volume des 6 sphères dures / volume du prisme hexagonal
      atomicPackingFactor = (6 * (4 / 3) * Math.PI * hardSphereRadius_A ** 3) / cellVolume_A3;
      break;
    }
    case "rocksalt":
      cellVolume_A3 = a ** 3;
      nearestNeighbor_A = a / 2;
      hardSphereRadius_A = a / 4;
      // Compacité géométrique de référence d'un cristal ionique à 8 sphères de rayon idéal moyen ou sous-réseau anionique CFC :
      // pour r+ / r- = 0,4142 (octaédrique exact), APF idéal = pi * (1 + (sqrt(2)-1)^3) / (3 * (sqrt(2))^0...)
      // Plus transparent et vérifiable : empilement anionique idéal ou ratio ionique fourni ; si rayons fournis, calcul exact de leurs volumes !
      if (input.ionicRadii_A?.[input.primarySymbol] && input.secondarySymbol && input.ionicRadii_A[input.secondarySymbol]) {
        const r1 = input.ionicRadii_A[input.primarySymbol]!;
        const r2 = input.ionicRadii_A[input.secondarySymbol]!;
        const vSpheres = 4 * (4 / 3) * Math.PI * (r1 ** 3 + r2 ** 3);
        atomicPackingFactor = Math.min(1, vSpheres / cellVolume_A3);
      } else {
        // Cas limite idéal r+/r- = sqrt(2)-1 avec r- = (a/2)/(1 + sqrt(2)-1) = a/(2*sqrt(2))
        const rMinus = a / (2 * Math.SQRT2);
        const rPlus = (Math.SQRT2 - 1) * rMinus;
        atomicPackingFactor = (4 * (4 / 3) * Math.PI * (rMinus ** 3 + rPlus ** 3)) / cellVolume_A3;
      }
      break;
  }

  const cellVolume_cm3 = cellVolume_A3 * 1e-24;
  const formulaMolarMass_g_mol =
    input.system === "rocksalt"
      ? input.molarMassPrimary_g_mol + (input.molarMassSecondary_g_mol ?? 0)
      : input.molarMassPrimary_g_mol;

  const theoreticalDensity_g_cm3 = (meta.zFormulaUnits * formulaMolarMass_g_mol) / (AVOGADRO_CONSTANT * cellVolume_cm3);

  const geom = buildLatticeGeometry(input, cUsed, nearestNeighbor_A);
  const sdf3d = serializeSdfV2000({
    title: `${input.primarySymbol}${input.system === "rocksalt" ? input.secondarySymbol ?? "" : ""} (${meta.label})`,
    dimension: "3D",
    atoms: geom.atoms.map((at) => ({ symbol: at.symbol, x: at.x, y: at.y, z: at.z })),
    bonds: geom.bonds.map((b) => ({ a: b.a, b: b.b, order: 1 })),
  });

  return {
    system: input.system,
    systemLabel: meta.label,
    spaceGroup: meta.spaceGroup,
    a_A: round4(a),
    c_A: round4(cUsed),
    cellVolume_A3: round3(cellVolume_A3),
    cellVolume_cm3,
    formulaUnitsZ: meta.zFormulaUnits,
    atomsPerCell: meta.atomsPerCell,
    coordinationNumber: meta.coordination,
    nearestNeighbor_A: round4(nearestNeighbor_A),
    hardSphereRadius_A: round4(hardSphereRadius_A),
    atomicPackingFactor: round4(atomicPackingFactor),
    theoreticalDensity_g_cm3: round3(theoreticalDensity_g_cm3),
    formulaMolarMass_g_mol: round3(formulaMolarMass_g_mol),
    sdf3d,
    atoms: geom.atoms,
    bonds: geom.bonds,
    fixedRadii: input.ionicRadii_A,
  };
}

export function createCrystalLatticeEngine(): ScientificEngine<CrystalLatticeInput, CrystalLatticeResult> {
  return {
    id: CRYSTAL_LATTICE_SOLVER_ID,
    version: CRYSTAL_LATTICE_SOLVER_VERSION,
    name: "Modélisateur de mailles cristallines",
    modelLevel: "L2",
    capabilities: ["crystal-lattice", "theoretical-density", "packing-factor", "sdf-3d-unit-cell"],
    async isAvailable() {
      return true;
    },
    validateInput: validateCrystalLatticeInput,
    async run(input: CrystalLatticeInput, context?: EngineContext): Promise<EngineResult<CrystalLatticeResult>> {
      const started = Date.now();
      const now = context?.now;
      const warnings: string[] = [];
      if (input.system === "hcp" && input.c_A === undefined) {
        warnings.push("Paramètre c non fourni pour HC : rapport idéal c/a = √(8/3) ≈ 1,633 utilisé comme hypothèse géométrique.");
      }
      if (input.system === "rocksalt") {
        warnings.push("Cristal ionique : les traits de liaison dans la représentation 3D relient les plus proches voisins et ne sont pas des liaisons covalentes.");
      }

      const meta = await startMetadata({
        engine: { id: CRYSTAL_LATTICE_SOLVER_ID, version: CRYSTAL_LATTICE_SOLVER_VERSION, modelLevel: "L2" },
        method: "crystallographic-bravais-cell-and-sdf-v2000",
        input,
        units: {
          a_A: "Å",
          c_A: "Å",
          cellVolume_A3: "Å³",
          nearestNeighbor_A: "Å",
          hardSphereRadius_A: "Å",
          theoreticalDensity_g_cm3: "g/cm³",
          formulaMolarMass_g_mol: "g/mol",
        },
        assumptions: [
          "Cristal parfait infini, sans lacunes, dislocations ni impuretés.",
          "Modèle géométrique de sphères dures rigides (ou rayons ioniques Shannon fournis pour halite).",
          "Constante d'Avogadro exacte CODATA 2022 (6,02214076×10²³ mol⁻¹).",
        ],
        limitations: [
          "Aucune propriété mécanique, électrique ou thermique macroscopique (module d'Young, conductivité, dureté) n'est extrapolée depuis cette maille.",
          "La masse volumique théorique peut différer légèrement de la densité mesurée d'un échantillon polycristallin réel (porosité, température).",
        ],
        warnings,
        now,
      });

      if (context?.signal?.aborted) {
        return {
          ok: false,
          error: "Calcul cristallographique annulé.",
          unsupported: false,
          metadata: finishMetadata(meta, "cancelled", started),
        };
      }

      const check = validateCrystalLatticeInput(input);
      if (!check.valid) {
        const msg = check.issues.map((i) => i.message).join(" ");
        return {
          ok: false,
          error: msg,
          unsupported: false,
          metadata: finishMetadata(meta, "error", started),
        };
      }

      const value = solveCrystalLatticeSync(input);
      return {
        ok: true,
        value,
        metadata: finishMetadata(meta, "completed", started),
      };
    },
  };
}
