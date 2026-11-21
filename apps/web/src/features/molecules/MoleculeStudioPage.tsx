import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { elementColor, parseSdf, type SdfMolecule } from "@nexus-lab/chemistry";
import type { CachedCompoundEntry, RemoteCompoundRecord } from "@nexus-lab/data-sources";
import {
  detectFormat,
  RDKIT_ENGINE_ID,
  type MoleculeFormat,
  type RdkitAnalysisOutput,
} from "@nexus-lab/molecular-engine";
import type { CalculationStatus, EngineResult } from "@nexus-lab/simulation-contracts";
import { CalculationMeta } from "@/components/CalculationMeta";
import { Icon } from "@/components/Icon";
import {
  Badge,
  CopyButton,
  downloadText,
  Formula,
  Notice,
  Panel,
  Prop,
  StatusBadge,
  useToast,
} from "@/components/ui";
import { fmtDate, fmtNumber, useDict } from "@/i18n";
import { engineRegistry, STRUCTURE_ENGINE_ID } from "@/scientific/engines/registry";
import type { RdkitEngineInput } from "@nexus-lab/molecular-engine";
import type { StructuralValidation, StructureEngineInput } from "@nexus-lab/molecular-engine";
import { moleculeRepository } from "@/scientific/moleculeRepository";
import { pubchemProvider } from "@/scientific/pubchemClient";
import { useOnline } from "@/services/network";
import type { Project } from "@/storage/db";
import { projectStore } from "@/storage/projects";
import {
  editorGraphToMolV2000,
  MoleculeEditor,
  sdfMoleculeToEditorGraph,
  type EditorAtom,
  type EditorBond,
  type EditorGraph,
} from "./MoleculeEditor";
import "./molecules.css";

type StudioTab = "editor" | "import" | "pubchem";
type ImportFormatOption = "auto" | "smiles" | "mol" | "inchi";

const STARTERS: ReadonlyArray<{
  id: string;
  label: string;
  graph: EditorGraph;
  smiles?: string;
}> = [
  {
    id: "ethanol",
    label: "Éthanol",
    smiles: "CCO",
    graph: {
      title: "Ethanol",
      atoms: [
        { id: 1, symbol: "C", x: -1.299, y: -0.375, charge: 0 },
        { id: 2, symbol: "C", x: 0.0, y: 0.375, charge: 0 },
        { id: 3, symbol: "O", x: 1.299, y: -0.375, charge: 0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 2, b: 3, order: 1 },
      ],
    },
  },
  {
    id: "benzene",
    label: "Benzène",
    smiles: "c1ccccc1",
    graph: {
      title: "Benzene",
      atoms: Array.from({ length: 6 }, (_, i) => {
        const ang = (i * Math.PI) / 3;
        return { id: i + 1, symbol: "C", x: Number((1.4 * Math.cos(ang)).toFixed(4)), y: Number((1.4 * Math.sin(ang)).toFixed(4)), charge: 0 };
      }),
      bonds: [
        { a: 1, b: 2, order: 2 },
        { a: 2, b: 3, order: 1 },
        { a: 3, b: 4, order: 2 },
        { a: 4, b: 5, order: 1 },
        { a: 5, b: 6, order: 2 },
        { a: 6, b: 1, order: 1 },
      ],
    },
  },
  {
    id: "acetic-acid",
    label: "Acide acétique",
    smiles: "CC(=O)O",
    graph: {
      title: "Acide acetique",
      atoms: [
        { id: 1, symbol: "C", x: -1.299, y: -0.375, charge: 0 },
        { id: 2, symbol: "C", x: 0.0, y: 0.375, charge: 0 },
        { id: 3, symbol: "O", x: 0.0, y: 1.875, charge: 0 },
        { id: 4, symbol: "O", x: 1.299, y: -0.375, charge: 0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 2, b: 3, order: 2 },
        { a: 2, b: 4, order: 1 },
      ],
    },
  },
  {
    id: "lactic-acid",
    label: "Acide (S)-lactique",
    smiles: "C[C@H](O)C(=O)O",
    graph: {
      title: "Acide (S)-lactique",
      atoms: [
        { id: 1, symbol: "C", x: -1.299, y: -0.75, charge: 0 },
        { id: 2, symbol: "C", x: 0, y: 0, charge: 0 },
        { id: 3, symbol: "O", x: 0, y: 1.5, charge: 0 },
        { id: 4, symbol: "C", x: 1.299, y: -0.75, charge: 0 },
        { id: 5, symbol: "O", x: 1.299, y: -2.25, charge: 0 },
        { id: 6, symbol: "O", x: 2.598, y: 0, charge: 0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 2, b: 3, order: 1 },
        { a: 2, b: 4, order: 1 },
        { a: 4, b: 5, order: 2 },
        { a: 4, b: 6, order: 1 },
      ],
    },
  },
  {
    id: "water",
    label: "Eau",
    smiles: "O",
    graph: {
      title: "Eau",
      atoms: [
        { id: 1, symbol: "O", x: 0, y: 0.35, charge: 0 },
        { id: 2, symbol: "H", x: -0.95, y: -0.25, charge: 0 },
        { id: 3, symbol: "H", x: 0.95, y: -0.25, charge: 0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 1, b: 3, order: 1 },
      ],
    },
  },
];

function foldCarbonHydrogens(mol: SdfMolecule): EditorGraph {
  const neighbors = new Map<number, number[]>();
  for (const b of mol.bonds) {
    neighbors.set(b.a, [...(neighbors.get(b.a) ?? []), b.b]);
    neighbors.set(b.b, [...(neighbors.get(b.b) ?? []), b.a]);
  }
  const byIdx = new Map(mol.atoms.map((a) => [a.index, a]));
  const hidden = new Set<number>();
  for (const a of mol.atoms) {
    if (a.symbol !== "H" || a.charge !== 0) continue;
    const nb = neighbors.get(a.index) ?? [];
    if (nb.length === 1 && byIdx.get(nb[0]!)?.symbol === "C") hidden.add(a.index);
  }
  const filtered: SdfMolecule = {
    ...mol,
    atoms: mol.atoms.filter((a) => !hidden.has(a.index)),
    bonds: mol.bonds.filter((b) => !hidden.has(b.a) && !hidden.has(b.b)),
  };
  return sdfMoleculeToEditorGraph(filtered);
}

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

/**
 * Délai au-delà duquel une analyse est déclarée abandonnée. Le moteur RDKit en Web Worker possède
 * son propre délai (20 s) ; ce garde-fou couvre les cas où la promesse ne se règle jamais
 * (worker tué par le navigateur, WebAssembly bloqué, onglet mis en veille par le système).
 */
const CALC_WATCHDOG_MS = 30_000;

export default function MoleculeStudioPage() {
  const d = useDict();
  const s = d.molecules.studio;
  const toast = useToast();
  const online = useOnline();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState<StudioTab>("editor");
  const [graph, setGraph] = useState<EditorGraph>(() => STARTERS[0]!.graph);
  const [past, setPast] = useState<EditorGraph[]>([]);
  const [future, setFuture] = useState<EditorGraph[]>([]);
  const [recenterTick, setRecenterTick] = useState(0);

  // Suivi d'une source SMILES stéréo exacte quand l'utilisateur charge un modèle/import sans modification manuelle
  const [overrideInput, setOverrideInput] = useState<{ text: string; format: MoleculeFormat } | null>(null);

  const [structResult, setStructResult] = useState<EngineResult<StructuralValidation> | null>(null);
  const [rdkitResult, setRdkitResult] = useState<EngineResult<RdkitAnalysisOutput> | null>(null);
  const [calcState, setCalcState] = useState<"idle" | CalculationStatus>("idle");
  const abortRef = useRef<AbortController | null>(null);

  // Onglet Import
  const [importText, setImportText] = useState("");
  const [importFormat, setImportFormat] = useState<ImportFormatOption>("auto");
  const [importRegen2d, setImportRegen2d] = useState(true);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Onglet PubChem
  const [pubchemQuery, setPubchemQuery] = useState("");
  const [pubchemBusy, setPubchemBusy] = useState(false);
  const [pubchemLookup, setPubchemLookup] = useState<{
    record: RemoteCompoundRecord;
    fromCache: boolean;
    cachedAt: string;
  } | null>(null);
  const [pubchemError, setPubchemError] = useState<string | null>(null);
  const [cachedEntries, setCachedEntries] = useState<CachedCompoundEntry[]>([]);

  // Sauvegarde vers un projet local
  const [saveOpen, setSaveOpen] = useState(false);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [newProjTitle, setNewProjTitle] = useState("");
  const [savingProj, setSavingProj] = useState(false);

  const commitGraph = useCallback((next: EditorGraph, clearOverride = true) => {
    setGraph((prev) => {
      setPast((p) => [...p.slice(-49), prev]);
      setFuture([]);
      return next;
    });
    if (clearOverride) setOverrideInput(null);
  }, []);

  const resetWithGraph = useCallback((next: EditorGraph, override: { text: string; format: MoleculeFormat } | null = null) => {
    setGraph(next);
    setPast([]);
    setFuture([]);
    setOverrideInput(override);
    setRecenterTick((n) => n + 1);
  }, []);

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const prev = p[p.length - 1]!;
      setFuture((f) => [graph, ...f]);
      setGraph(prev);
      setOverrideInput(null);
      return p.slice(0, -1);
    });
  }, [graph]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0]!;
      setPast((p) => [...p, graph]);
      setGraph(next);
      setOverrideInput(null);
      return f.slice(1);
    });
  }, [graph]);

  // Chargement initial si `?molecule=<slug>` dans l'URL
  const molSlug = searchParams.get("molecule");
  useEffect(() => {
    if (!molSlug) return;
    let cancelled = false;
    void moleculeRepository.record(molSlug).then((r) => {
      if (cancelled) return;
      if (!r.ok) {
        toast.push(d.molecules.notFound, "error");
        return;
      }
      const rec = r.value;
      if (rec.structures.sdf2d) {
        const parsed = parseSdf(rec.structures.sdf2d);
        if (parsed.ok) {
          const g = foldCarbonHydrogens(parsed.value);
          resetWithGraph({ ...g, title: rec.nameFr }, rec.smiles ? { text: rec.smiles, format: "smiles" } : null);
          return;
        }
      }
      if (rec.smiles) {
        setImportText(rec.smiles);
        setImportFormat("smiles");
        setTab("import");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [d.molecules.notFound, molSlug, resetWithGraph, toast]);

  // Provenance du Labo de chimie : `?atoms=C2H6O` (notation de Hill) ouvre l'atelier sur la
  // composition assemblée. Aucune connectivité n'est inventée : un simple gabarit de chaîne est
  // proposé, à ajuster par l'utilisateur.
  const atomsParam = searchParams.get("atoms");
  useEffect(() => {
    if (!atomsParam) return;
    const counts: Record<string, number> = {};
    for (const m of atomsParam.matchAll(/([A-Z][a-z]?)(\d*)/g)) {
      const symbol = m[1];
      if (!symbol) continue;
      counts[symbol] = (counts[symbol] ?? 0) + (m[2] ? Number(m[2]) : 1);
    }
    const heavy = Object.entries(counts).filter(([sym]) => sym !== "H");
    if (heavy.length === 0) return;
    const atoms: EditorAtom[] = [];
    const bonds: EditorBond[] = [];
    let id = 1;
    heavy.forEach(([sym, n], idx) => {
      for (let k = 0; k < Math.min(n, 24); k++) {
        atoms.push({ id, symbol: sym, x: (idx + k * 1.1) * 1.25 - heavy.length, y: (((id % 2) - 0.5) * 1.1), charge: 0 });
        if (id > 1) bonds.push({ a: id - 1, b: id, order: 1 });
        id++;
      }
    });
    resetWithGraph({ title: `Composé ${atomsParam}`, atoms, bonds });
    toast.push(`Composition ${atomsParam} importée du Labo de chimie.`, "info");
  }, [atomsParam, resetWithGraph, toast]);

  // Charge la liste du cache PubChem
  const refreshCache = useCallback(async () => {
    const list = await pubchemProvider.listCached();
    setCachedEntries(list);
  }, []);

  useEffect(() => {
    void refreshCache();
  }, [refreshCache]);

  const molblockCurrent = useMemo(() => (graph.atoms.length > 0 ? editorGraphToMolV2000(graph) : ""), [graph]);

  // Validation continue (L1 synchrone + L2 RDKit en Web Worker avec debounce & annulation)
  useEffect(() => {
    abortRef.current?.abort();

    if (graph.atoms.length === 0) {
      setStructResult(null);
      setRdkitResult(null);
      setCalcState("idle");
      return;
    }

    const structEngine = engineRegistry.get<StructureEngineInput, StructuralValidation>(STRUCTURE_ENGINE_ID);
    const rdkitEngine = engineRegistry.get<RdkitEngineInput, RdkitAnalysisOutput>(RDKIT_ENGINE_ID);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setCalcState("pending");

    // Chien de garde : un moteur qui ne rend jamais la main (Web Worker tué par le navigateur,
    // WebAssembly bloqué, calcul arrêté par le système) laissait l'atelier affiché « en cours »
    // indéfiniment, sans aucun moyen de savoir que plus rien ne viendrait. Au-delà du délai, le
    // calcul est abandonné, l'état passe en erreur et le dernier résultat connu est conservé :
    // aucune valeur n'est inventée.
    const watchdog = window.setTimeout(() => {
      if (ctrl.signal.aborted) return;
      ctrl.abort();
      setCalcState("error");
      toast.push(
        "Calcul abandonné : le moteur n'a pas répondu dans le délai imparti. L'atelier reste utilisable.",
        "error",
      );
    }, CALC_WATCHDOG_MS);

    const timer = window.setTimeout(() => {
      if (ctrl.signal.aborted) return;
      setCalcState("running");

      if (structEngine) {
        void structEngine.run({ text: molblockCurrent, format: "mol" }, { signal: ctrl.signal }).then((res) => {
          if (!ctrl.signal.aborted) setStructResult(res);
        });
      }

      if (rdkitEngine) {
        const payload: RdkitEngineInput = overrideInput
          ? { text: overrideInput.text, format: overrideInput.format, svgTheme: "dark", svgWidth: 420, svgHeight: 280 }
          : { text: molblockCurrent, format: "mol", svgTheme: "dark", svgWidth: 420, svgHeight: 280 };

        void rdkitEngine.run(payload, { signal: ctrl.signal }).then((res) => {
          if (ctrl.signal.aborted) return;
          setRdkitResult(res);
          setCalcState(res.metadata.status);
        });
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(watchdog);
      ctrl.abort();
    };
  }, [graph.atoms.length, molblockCurrent, overrideInput]);

  const cancelCurrentCalculation = () => {
    abortRef.current?.abort();
    setCalcState("cancelled");
  };

  const clean2dWithRdkit = async () => {
    if (graph.atoms.length === 0) return;
    const rdkitEngine = engineRegistry.get<RdkitEngineInput, RdkitAnalysisOutput>(RDKIT_ENGINE_ID);
    if (!rdkitEngine) return;
    setCalcState("running");
    const payload: RdkitEngineInput = overrideInput
      ? { text: overrideInput.text, format: overrideInput.format, regenerateCoords: true, svgTheme: "dark" }
      : { text: molblockCurrent, format: "mol", regenerateCoords: true, svgTheme: "dark" };
    const res = await rdkitEngine.run(payload);
    setRdkitResult(res);
    setCalcState(res.metadata.status);
    if (res.ok && res.value.parsedStructure) {
      const next = foldCarbonHydrogens(res.value.parsedStructure);
      commitGraph({ ...next, title: graph.title }, false);
      setRecenterTick((n) => n + 1);
      toast.push("Géométrie 2D alignée par RDKit (CoordGen).", "ok");
    } else if (!res.ok) {
      toast.push(res.error, res.unsupported ? "info" : "error");
    }
  };

  const runImport = async (rawText: string, chosenFormat: ImportFormatOption) => {
    setImportFeedback(null);
    const trimmed = rawText.trim();
    if (!trimmed) {
      setImportFeedback("Collez ou chargez une structure SMILES ou MOL/SDF.");
      return;
    }
    if (trimmed.length > MAX_IMPORT_BYTES) {
      setImportFeedback("Fichier trop volumineux (2 Mio maximum).");
      return;
    }

    const fmt: MoleculeFormat | undefined = chosenFormat === "auto" ? detectFormat(trimmed) ?? undefined : chosenFormat;
    if (fmt === "inchi") {
      setImportFeedback(
        "Entrée InChI non prise en charge par RDKit MinimalLib (utilisez SMILES ou MOL/SDF en entrée ; InChI/InChIKey sont générés en sortie).",
      );
      return;
    }

    const rdkitEngine = engineRegistry.get<RdkitEngineInput, RdkitAnalysisOutput>(RDKIT_ENGINE_ID);
    if (rdkitEngine && (await rdkitEngine.isAvailable())) {
      setCalcState("running");
      const res = await rdkitEngine.run({
        text: trimmed,
        format: fmt,
        regenerateCoords: importRegen2d,
        svgTheme: "dark",
        svgWidth: 420,
        svgHeight: 280,
      });
      setRdkitResult(res);
      setCalcState(res.metadata.status);
      if (!res.ok) {
        setImportFeedback(res.error);
        return;
      }
      if (!res.value.parsedStructure) {
        setImportFeedback("Structure analysée, mais aucune coordonnée 2D exploitable.");
        return;
      }
      const next = foldCarbonHydrogens(res.value.parsedStructure);
      resetWithGraph(
        { ...next, title: res.value.parsedStructure.title || res.value.formula || "Import" },
        fmt === "smiles" ? { text: trimmed, format: "smiles" } : null,
      );
      setTab("editor");
      toast.push("Structure importée et validée par RDKit.js.", "ok");
      return;
    }

    // Repli synchrone MOL V2000 si WebAssembly indisponible
    const parsed = parseSdf(trimmed);
    if (!parsed.ok) {
      setImportFeedback(parsed.error);
      return;
    }
    resetWithGraph(foldCarbonHydrogens(parsed.value));
    setTab("editor");
    toast.push("Structure MOL V2000 chargée (sans RDKit WASM).", "info");
  };

  const onImportFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setImportFeedback("Fichier trop volumineux (2 Mio maximum).");
      return;
    }
    const content = await file.text();
    setImportText(content);
    const ext = file.name.toLowerCase();
    if (ext.endsWith(".smi") || ext.endsWith(".smiles")) setImportFormat("smiles");
    else if (ext.endsWith(".mol") || ext.endsWith(".sdf")) setImportFormat("mol");
    else setImportFormat("auto");
  };

  const handlePubchemSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setPubchemError(null);
    setPubchemBusy(true);
    const res = await pubchemProvider.lookup(pubchemQuery, { isOnline: () => online });
    setPubchemBusy(false);
    if (!res.ok) {
      setPubchemLookup(null);
      setPubchemError(res.message);
      return;
    }
    setPubchemLookup({ record: res.record, fromCache: res.fromCache, cachedAt: res.cachedAt });
    void refreshCache();
  };

  const loadPubchemRecord = async (rec: RemoteCompoundRecord) => {
    const label = rec.title || rec.formula || `CID ${rec.cid}`;
    if (rec.sdf2d) {
      const parsed = parseSdf(rec.sdf2d);
      if (parsed.ok) {
        const next = foldCarbonHydrogens(parsed.value);
        resetWithGraph({ ...next, title: label }, rec.smiles ? { text: rec.smiles, format: "smiles" } : null);
        setTab("editor");
        toast.push(`${label} chargé dans l'atelier.`, "ok");
        return;
      }
    }
    if (rec.smiles) {
      await runImport(rec.smiles, "smiles");
      return;
    }
    toast.push("Ce composé PubChem ne comporte ni SDF 2D ni SMILES exploitable.", "error");
  };

  const analysis = rdkitResult && rdkitResult.ok ? rdkitResult.value : null;
  const baseSlug = (graph.title || analysis?.formula || "molecule")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "") || "molecule";

  const exportMol = () => {
    const content = analysis?.molblockV2000 || molblockCurrent;
    if (!content) return;
    downloadText(`${baseSlug}.mol`, content, "chemical/x-mdl-molfile");
    toast.push(`${d.actions.export} : MOL V2000`, "ok");
  };

  const buildCurrentSvg = (): string | null => {
    if (analysis?.svg) return analysis.svg;
    if (graph.atoms.length === 0) return null;
    // Repli SVG sobre si RDKit n'est pas disponible
    const xs = graph.atoms.map((a) => a.x);
    const ys = graph.atoms.map((a) => -a.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);
    const w = 420;
    const h = 280;
    const scale = Math.min((w - 64) / spanX, (h - 64) / spanY, 56);
    const ox = (w - spanX * scale) / 2 - minX * scale;
    const oy = (h - spanY * scale) / 2 - minY * scale;
    const map = new Map(graph.atoms.map((a) => [a.id, a]));
    const lines = graph.bonds
      .map((b) => {
        const a1 = map.get(b.a);
        const a2 = map.get(b.b);
        if (!a1 || !a2) return "";
        return `<line x1="${(a1.x * scale + ox).toFixed(1)}" y1="${(-a1.y * scale + oy).toFixed(1)}" x2="${(a2.x * scale + ox).toFixed(1)}" y2="${(-a2.y * scale + oy).toFixed(1)}" stroke="#DFF1FF" stroke-width="2" />`;
      })
      .join("");
    const labels = graph.atoms
      .map(
        (a) =>
          `<text x="${(a.x * scale + ox).toFixed(1)}" y="${(-a.y * scale + oy + 5).toFixed(1)}" fill="${elementColor(a.symbol)}" font-family="monospace" font-size="14" font-weight="700" text-anchor="middle">${a.symbol}</text>`,
      )
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#0A101F"/>${lines}${labels}</svg>`;
  };

  const exportSvg = () => {
    const svg = buildCurrentSvg();
    if (!svg) return;
    downloadText(`${baseSlug}.svg`, svg, "image/svg+xml;charset=utf-8");
    toast.push(`${d.actions.export} : SVG`, "ok");
  };

  const exportPng = () => {
    const svg = buildCurrentSvg();
    if (!svg) return;
    try {
      const img = new Image();
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = 840;
        c.height = 600;
        const ctx = c.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          return;
        }
        ctx.fillStyle = "#0A101F";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, 560);
        ctx.fillStyle = "rgba(223,241,255,0.78)";
        ctx.font = "16px Rajdhani, sans-serif";
        const caption = `${graph.title || analysis?.formula || "Molecule"} — NEXUS LAB · ${analysis ? `RDKit.js ${analysis.rdkitVersion}` : "2D"}`;
        ctx.fillText(caption, 18, 584);
        URL.revokeObjectURL(url);
        // Le lien doit être attaché au document : un <a> détaché ne déclenche pas le
        // téléchargement sur Safari/iOS (et n'est pas couvert par les feuilles de style).
        const a = document.createElement("a");
        a.href = c.toDataURL("image/png");
        a.download = `nexus-lab-${baseSlug}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.push(`${d.actions.export} : PNG`, "ok");
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        toast.push(d.status.error, "error");
      };
      img.src = url;
    } catch {
      toast.push(d.status.error, "error");
    }
  };

  const openSaveDialog = async () => {
    setSaveOpen(true);
    const list = await projectStore.list();
    setProjects(list);
  };

  const appendStructureToProject = async (project: Project) => {
    setSavingProj(true);
    const lines = [
      `--- Molecule Studio (${new Date().toISOString()}) ---`,
      `Nom : ${graph.title || analysis?.formula || "Molécule sans titre"}`,
      analysis?.formula ? `Formule brute : ${analysis.formula}` : null,
      analysis?.canonicalSmiles ? `SMILES canonique : ${analysis.canonicalSmiles}` : null,
      analysis?.inchikey ? `InChIKey : ${analysis.inchikey}` : null,
      analysis?.molarMass ? `Masse molaire conventionnelle : ${analysis.molarMass.value} g/mol` : null,
      analysis?.exactMass !== null && analysis?.exactMass !== undefined ? `Masse exacte (RDKit L2) : ${analysis.exactMass.toFixed(6)} u` : null,
      analysis?.molarMass
        ? `Composition massique : ${analysis.molarMass.contributions.map((c) => `${c.symbol} ${c.massPercent}%`).join(", ")}`
        : null,
      "",
      analysis?.molblockV2000 || molblockCurrent,
    ]
      .filter((x): x is string => x !== null)
      .join("\n");

    const updatedNotes = project.notes ? `${project.notes.trimEnd()}\n\n${lines}` : lines;
    const r = await projectStore.update(project.id, { notes: updatedNotes.slice(0, 50000) });
    setSavingProj(false);
    if (r.ok) {
      toast.push(`${s.savedToProject} « ${project.title} »`, "ok");
      setSaveOpen(false);
    } else {
      toast.push(r.error === "QUOTA" ? d.projects.quotaError : r.error, "error");
    }
  };

  const createProjectAndSave = async () => {
    if (!newProjTitle.trim()) return;
    setSavingProj(true);
    const c = await projectStore.create({ title: newProjTitle });
    if (!c.ok) {
      setSavingProj(false);
      toast.push(c.error === "QUOTA" ? d.projects.quotaError : c.error, "error");
      return;
    }
    setNewProjTitle("");
    await appendStructureToProject(c.value);
  };

  return (
    <div className="page">
      <nav className="row between" style={{ marginBottom: 10 }}>
        <Link to="/molecules" className="btn btn--ghost btn--sm">
          <Icon name="chevron-left" size={16} /> {d.molecules.title}
        </Link>
        <div className="row" style={{ gap: 8 }}>
          <Badge tone={calcState === "completed" ? "ok" : calcState === "error" ? "mg" : calcState === "running" || calcState === "pending" ? "cy" : "am"}>
            {s.workerStatus[calcState]}
          </Badge>
          {(calcState === "pending" || calcState === "running") && (
            <button type="button" className="btn btn--sm btn--danger" onClick={cancelCurrentCalculation}>
              <Icon name="x" size={14} /> {s.cancelRun}
            </button>
          )}
        </div>
      </nav>

      <header className="page__head">
        <div>
          <div className="kicker">Module 02 — Molecule Studio</div>
          <h1>{s.title}</h1>
          <p>{s.subtitle}</p>
        </div>
        <div className="row">
          <button type="button" className="btn btn--primary" onClick={() => void openSaveDialog()} disabled={graph.atoms.length === 0}>
            <Icon name="folder" size={16} /> {s.saveProject}
          </button>
        </div>
      </header>

      <div className="studio-layout">
        <div className="stack">
          <Panel
            notch
            action={
              <div className="seg" role="tablist" aria-label={s.title}>
                {(
                  [
                    ["editor", s.tabEditor],
                    ["import", s.tabImport],
                    ["pubchem", s.tabPubchem],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={tab === k}
                    className={`seg__btn ${tab === k ? "seg__btn--on" : ""}`}
                    onClick={() => setTab(k)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
            title={s.templates}
          >
            {tab === "editor" && (
              <div className="stack">
                <div className="chips">
                  {STARTERS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className="chip"
                      onClick={() => resetWithGraph(st.graph, st.smiles ? { text: st.smiles, format: "smiles" } : null)}
                    >
                      {st.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="chip"
                    onClick={() => resetWithGraph({ title: "Nouvelle molécule", atoms: [], bonds: [] })}
                  >
                    {s.emptyTemplate}
                  </button>
                </div>

                <MoleculeEditor
                  graph={graph}
                  onChange={(next) => commitGraph(next)}
                  onUndo={undo}
                  onRedo={redo}
                  canUndo={past.length > 0}
                  canRedo={future.length > 0}
                  onClean2d={() => void clean2dWithRdkit()}
                  cleaning2d={calcState === "running"}
                  recenterSignal={recenterTick}
                />
              </div>
            )}

            {tab === "import" && (
              <div className="stack">
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="imp-format">{s.importFormat}</label>
                    <select
                      id="imp-format"
                      className="select"
                      value={importFormat}
                      onChange={(e) => setImportFormat(e.target.value as ImportFormatOption)}
                    >
                      <option value="auto">{s.formatAuto}</option>
                      <option value="smiles">{s.formatSmiles}</option>
                      <option value="mol">{s.formatMol}</option>
                      <option value="inchi">{s.formatInchi}</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="imp-file">{s.importFile}</label>
                    <input
                      id="imp-file"
                      type="file"
                      className="input"
                      accept=".mol,.sdf,.smi,.smiles,.txt"
                      onChange={(e) => void onImportFileChange(e.target.files?.[0])}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="imp-text">SMILES ou bloc MOL/SDF</label>
                  <textarea
                    id="imp-text"
                    className="textarea mono"
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder={s.importPlaceholder}
                    style={{ minHeight: 160 }}
                    spellCheck={false}
                  />
                </div>

                <label className="row" style={{ gap: 8 }}>
                  <input type="checkbox" checked={importRegen2d} onChange={(e) => setImportRegen2d(e.target.checked)} />
                  <span className="small">{s.regenerate2d}</span>
                </label>

                <div className="row">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => void runImport(importText, importFormat)}
                    disabled={!importText.trim()}
                  >
                    <Icon name="upload" size={16} /> {s.importApply}
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={() => setImportText("")} disabled={!importText}>
                    {d.actions.clear}
                  </button>
                </div>

                {importFeedback && <Notice kind="warn">{importFeedback}</Notice>}
              </div>
            )}

            {tab === "pubchem" && (
              <div className="stack">
                <div className="row between">
                  <p className="mut small" style={{ margin: 0 }}>
                    {s.pubchemLead}
                  </p>
                  <Badge tone={online ? "ok" : "am"}>{online ? d.status.online : d.status.offline}</Badge>
                </div>

                <form className="row" onSubmit={(e) => void handlePubchemSearch(e)}>
                  <label className="sr-only" htmlFor="pc-query">
                    {s.pubchemSearch}
                  </label>
                  <input
                    id="pc-query"
                    className="input"
                    style={{ flex: 1 }}
                    value={pubchemQuery}
                    onChange={(e) => setPubchemQuery(e.target.value)}
                    placeholder={s.pubchemPlaceholder}
                    maxLength={160}
                  />
                  <button type="submit" className="btn btn--primary" disabled={pubchemBusy || !pubchemQuery.trim()}>
                    <Icon name="search" size={16} /> {pubchemBusy ? d.status.loading : s.pubchemSearch}
                  </button>
                </form>

                {pubchemError && <Notice kind={online ? "warn" : "info"}>{pubchemError}</Notice>}

                {pubchemLookup && (
                  <Panel className="stack" title={pubchemLookup.record.title ?? `CID ${pubchemLookup.record.cid}`}>
                    <div className="row">
                      <StatusBadge status="database" />
                      <Badge tone="cy">CID {pubchemLookup.record.cid}</Badge>
                      <span className="mut small">
                        {pubchemLookup.fromCache ? s.pubchemFromCache : s.pubchemFromNetwork} · {fmtDate(pubchemLookup.cachedAt)}
                      </span>
                    </div>
                    <div className="props">
                      <Prop label={d.molecules.formula} value={pubchemLookup.record.formula ? <Formula value={pubchemLookup.record.formula} /> : null} status="database" />
                      <Prop label={d.molecules.molecularWeight} value={pubchemLookup.record.molecularWeight} unit="g/mol" status="database" />
                      <Prop label={d.molecules.exactMass} value={pubchemLookup.record.exactMass} unit="u" status="database" />
                      <Prop label={d.molecules.smiles} value={pubchemLookup.record.smiles} status="database" />
                    </div>
                    <div className="row">
                      <button type="button" className="btn btn--primary btn--sm" onClick={() => void loadPubchemRecord(pubchemLookup.record)}>
                        <Icon name="molecule" size={15} /> {s.pubchemLoad}
                      </button>
                      <a
                        className="btn btn--sm"
                        href={`https://pubchem.ncbi.nlm.nih.gov/compound/${pubchemLookup.record.cid}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {d.molecules.pubchemLink} <Icon name="external" size={14} />
                      </a>
                    </div>
                  </Panel>
                )}

                <div>
                  <div className="kicker">{s.pubchemCachedList}</div>
                  {cachedEntries.length === 0 ? (
                    <p className="mut small" style={{ margin: "4px 0 0" }}>
                      {s.pubchemEmptyCache}
                    </p>
                  ) : (
                    <ul className="item-list" style={{ marginTop: 6 }}>
                      {cachedEntries.slice(0, 12).map((entry) => (
                        <li key={entry.cacheKey} className="item-row">
                          <Badge tone="cy">CID {entry.cid}</Badge>
                          <div style={{ flex: 1 }}>
                            <strong>{entry.record.title ?? entry.queryNormalized}</strong>
                            <span className="mut small" style={{ marginLeft: 8 }}>
                              {entry.record.formula ?? ""} · {fmtDate(entry.cachedAt)}
                            </span>
                          </div>
                          <button type="button" className="btn btn--sm" onClick={() => void loadPubchemRecord(entry.record)}>
                            {s.pubchemLoad}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </Panel>

          <Panel title="Structure & Exports">
            <div className="row">
              <button type="button" className="btn btn--sm" onClick={exportMol} disabled={graph.atoms.length === 0}>
                <Icon name="download" size={15} /> {s.exportMol}
              </button>
              <button type="button" className="btn btn--sm" onClick={exportSvg} disabled={graph.atoms.length === 0}>
                <Icon name="download" size={15} /> {s.exportSvg}
              </button>
              <button type="button" className="btn btn--sm" onClick={exportPng} disabled={graph.atoms.length === 0}>
                <Icon name="camera" size={15} /> {s.exportPng}
              </button>
            </div>
            <p className="mut small" style={{ margin: "8px 0 0" }}>
              {d.provenance.notValidation}
            </p>
          </Panel>
        </div>

        <div className="stack">
          <Panel title={s.analysisTitle} action={<StatusBadge status="computed" />}>
            {graph.atoms.length === 0 ? (
              <Notice kind="info">Ajoutez au moins un atome dans l'éditeur ou importez une molécule.</Notice>
            ) : (
              <div className="stack">
                {structResult && structResult.ok && !structResult.value.valid && (
                  <Notice kind="error">
                    <strong>Contrôle structurel (L1) :</strong>{" "}
                    {structResult.value.issues.map((i) => i.message).join(" ")}
                  </Notice>
                )}

                {rdkitResult && !rdkitResult.ok && calcState !== "cancelled" && (
                  <Notice kind={rdkitResult.unsupported ? "warn" : "error"}>
                    <strong>RDKit.js (L2) :</strong> {rdkitResult.error}
                  </Notice>
                )}

                {analysis && (
                  <>
                    {analysis.svg && (
                      <div className="studio-svg-preview">
                        <img
                          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(analysis.svg)}`}
                          alt={`Rendu chimique 2D RDKit — ${analysis.formula ?? ""}`}
                          style={{ width: "100%", height: "auto", display: "block", borderRadius: 8 }}
                        />
                      </div>
                    )}

                    <div className="props">
                      <Prop label={d.molecules.formula} value={analysis.formula ? <Formula value={analysis.formula} /> : null} status="computed" />
                      <Prop
                        label={s.molarMassLabel}
                        value={analysis.molarMass ? fmtNumber(analysis.molarMass.value, 3) : analysis.rdkitAvgMolWt ? fmtNumber(analysis.rdkitAvgMolWt, 3) : null}
                        unit="g/mol"
                        status="computed"
                      />
                      <Prop
                        label={s.exactMassLabel}
                        value={analysis.exactMass !== null ? fmtNumber(analysis.exactMass, 5) : null}
                        unit="u"
                        status="computed"
                        note="Masse de l'isotope le plus abondant de chaque élément (RDKit CalcExactMolWt)."
                      />
                      <Prop label={s.atomCountLabel} value={analysis.atomCount} status="computed" />
                      <Prop label={s.heavyCountLabel} value={analysis.heavyAtomCount} status="computed" />
                      <Prop label={s.formalChargeLabel} value={analysis.formalCharge} status="computed" />
                    </div>

                    {analysis.molarMass && analysis.molarMass.contributions.length > 0 && (
                      <div>
                        <div className="kicker" style={{ marginBottom: 6 }}>
                          {d.molecules.massComposition} (%)
                        </div>
                        <div className="scroll-x">
                          <table className="table">
                            <thead>
                              <tr>
                                <th scope="col">Élément</th>
                                <th scope="col">n</th>
                                <th scope="col">% massique</th>
                                <th scope="col" style={{ minWidth: 90 }}>Part</th>
                              </tr>
                            </thead>
                            <tbody>
                              {[...analysis.molarMass.contributions]
                                .sort((a, b) => b.massFraction - a.massFraction)
                                .map((c) => (
                                  <tr key={c.symbol} className="mono">
                                    <td style={{ color: elementColor(c.symbol), fontWeight: 700 }}>{c.symbol}</td>
                                    <td>{c.count}</td>
                                    <td>{fmtNumber(c.massPercent, 2)} %</td>
                                    <td>
                                      <div className="comp-bar-wrap">
                                        <div className="comp-bar">
                                          <div
                                            className="comp-bar__fill"
                                            style={{
                                              width: `${Math.min(100, Math.max(2, c.massPercent))}%`,
                                              background: elementColor(c.symbol),
                                            }}
                                          />
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {analysis.stereo && (
                      <div>
                        <div className="kicker" style={{ marginBottom: 4 }}>
                          {d.molecules.stereo}
                        </div>
                        <div className="props">
                          <Prop
                            label={s.chiralCentersLabel}
                            value={
                              analysis.stereo.chiralCenters.length > 0
                                ? analysis.stereo.chiralCenters.map((c) => `Atome #${c.atomIndex + 1} ${c.configuration}`).join(" · ")
                                : "Aucun"
                            }
                            status="computed"
                            mono={false}
                          />
                          <Prop
                            label={s.bondStereoLabel}
                            value={
                              analysis.stereo.bondStereo.length > 0
                                ? analysis.stereo.bondStereo.map((b) => `Liaison ${b.atomA + 1}-${b.atomB + 1} ${b.configuration}`).join(" · ")
                                : "Aucune"
                            }
                            status="computed"
                            mono={false}
                          />
                          <Prop
                            label={s.unspecifiedStereoLabel}
                            value={analysis.stereo.unspecifiedStereoCenters}
                            status="computed"
                          />
                        </div>
                      </div>
                    )}

                    {analysis.descriptors && (
                      <div>
                        <div className="kicker" style={{ marginBottom: 4 }}>
                          {s.descriptorsTitle}
                        </div>
                        <div className="props">
                          <Prop label={d.molecules.tpsa} value={fmtNumber(analysis.descriptors.tpsa, 2)} unit="Å²" status="computed" />
                          <Prop label={s.clogpLabel} value={fmtNumber(analysis.descriptors.clogp, 3)} status="computed" />
                          <Prop label={d.molecules.hbd} value={analysis.descriptors.hbd} status="computed" />
                          <Prop label={d.molecules.hba} value={analysis.descriptors.hba} status="computed" />
                          <Prop label={d.molecules.rotatable} value={analysis.descriptors.rotatableBonds} status="computed" />
                          <Prop label={s.ringsLabel} value={`${analysis.descriptors.rings} (${analysis.descriptors.aromaticRings})`} status="computed" />
                          <Prop label={s.fractionCsp3Label} value={fmtNumber(analysis.descriptors.fractionCsp3, 3)} status="computed" />
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="kicker">{d.molecules.identifiers}</div>
                      {(
                        [
                          ["smiles", analysis.canonicalSmiles],
                          ["inchi", analysis.inchi],
                          ["inchikey", analysis.inchikey],
                        ] as const
                      ).map(([k, v]) => (
                        <div className="ident" key={k}>
                          <span className="ident__label">{d.molecules[k]}</span>
                          <span className={`ident__value ${v ? "" : "prop__value--na"}`}>{v ?? d.status.noData}</span>
                          {v ? <CopyButton text={v} label={d.molecules[k]} /> : <span />}
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {rdkitResult && <CalculationMeta meta={rdkitResult.metadata} />}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {saveOpen && (
        <div className="dialog-backdrop" onClick={() => setSaveOpen(false)}>
          <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="studio-save-title" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ marginBottom: 10 }}>
              <h3 id="studio-save-title">{s.saveProject}</h3>
              <button type="button" className="btn btn--ghost btn--icon" onClick={() => setSaveOpen(false)} aria-label={d.actions.close}>
                <Icon name="x" size={18} />
              </button>
            </div>
            <p className="mut small">
              Ajoute la fiche (formule, SMILES, InChIKey, masses, composition et bloc MOL V2000) dans les notes du projet choisi.
            </p>
            {projects === null ? (
              <p className="mut">{d.status.loading}</p>
            ) : projects.length === 0 ? (
              <p className="mut">{d.projects.noProjects}</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px", maxHeight: 220, overflowY: "auto" }}>
                {projects.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="btn"
                      style={{ width: "100%", justifyContent: "space-between", marginBottom: 6 }}
                      disabled={savingProj}
                      onClick={() => void appendStructureToProject(p)}
                    >
                      <span>{p.title}</span>
                      <span className="mut small">{fmtDate(p.updatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                void createProjectAndSave();
              }}
            >
              <label className="sr-only" htmlFor="studio-new-proj">
                {d.projects.name}
              </label>
              <input
                id="studio-new-proj"
                className="input"
                style={{ flex: 1 }}
                value={newProjTitle}
                onChange={(e) => setNewProjTitle(e.target.value)}
                placeholder={d.projects.create}
                maxLength={200}
              />
              <button type="submit" className="btn btn--primary" disabled={savingProj || !newProjTitle.trim()}>
                <Icon name="plus" size={16} /> {d.actions.create}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
