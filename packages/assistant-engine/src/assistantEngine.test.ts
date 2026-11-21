import type { ChemicalElement, MoleculeSummary } from "@nexus-lab/domain";
import { isCompleteMetadata } from "@nexus-lab/simulation-contracts";
import { describe, expect, it } from "vitest";
import {
  buildReportDraft,
  resolveAssistantQuerySync,
  checkAssistantSafety,
  createAssistantEngine,
  QUIZ_BANK,
  SCIENTIFIC_GLOSSARY,
  SCIENTIFIC_GLOSSARY_ALL,
} from "./index.ts";
import type { AssistantKnowledgeContext } from "./types.ts";

const sampleElements: ChemicalElement[] = [
  {
    atomicNumber: 1,
    symbol: "H",
    name: "Hydrogen",
    nameFr: "Hydrogène",
    atomicWeight: 1.008,
    atomicWeightRaw: "1.008",
    group: 1,
    period: 1,
    block: "s",
    category: "non-métal",
    electronConfiguration: "1s1",
    electronConfigurationPredicted: false,
    electronegativity: 2.2,
    atomicRadius_pm: 120,
    ionizationEnergy_eV: 13.598,
    electronAffinity_eV: 0.754,
    oxidationStates: "+1, -1",
    standardState: "Gas",
    meltingPoint_K: 13.81,
    boilingPoint_K: 20.28,
    density_g_cm3: 0.00008988,
    yearDiscovered: "1766",
    cpkHexColor: "FFFFFF",
  },
  {
    atomicNumber: 8,
    symbol: "O",
    name: "Oxygen",
    nameFr: "Oxygène",
    atomicWeight: 15.999,
    atomicWeightRaw: "15.999",
    group: 16,
    period: 2,
    block: "p",
    category: "non-métal",
    electronConfiguration: "1s2 2s2 2p4",
    electronConfigurationPredicted: false,
    electronegativity: 3.44,
    atomicRadius_pm: 152,
    ionizationEnergy_eV: 13.618,
    electronAffinity_eV: 1.461,
    oxidationStates: "-2",
    standardState: "Gas",
    meltingPoint_K: 54.36,
    boilingPoint_K: 90.2,
    density_g_cm3: 0.001429,
    yearDiscovered: "1774",
    cpkHexColor: "FF0D0D",
  },
  {
    atomicNumber: 26,
    symbol: "Fe",
    name: "Iron",
    nameFr: "Fer",
    atomicWeight: 55.845,
    atomicWeightRaw: "55.845",
    group: 8,
    period: 4,
    block: "d",
    category: "métal de transition",
    electronConfiguration: "[Ar] 3d6 4s2",
    electronConfigurationPredicted: false,
    electronegativity: 1.83,
    atomicRadius_pm: null,
    ionizationEnergy_eV: 7.902,
    electronAffinity_eV: 0.163,
    oxidationStates: "+3, +2",
    standardState: "Solid",
    meltingPoint_K: 1811,
    boilingPoint_K: 3134,
    density_g_cm3: 7.874,
    yearDiscovered: "Ancient",
    cpkHexColor: "E06633",
  },
];

const sampleMolecules: MoleculeSummary[] = [
  {
    id: "eau",
    cid: 962,
    nameFr: "Eau",
    title: "Water",
    iupacName: "oxidane",
    formula: "H2O",
    molecularWeight: 18.015,
    category: "solvant",
    has2d: true,
    has3d: true,
    sdf3dOrigin: "pubchem-conformer",
    inchikey: "XLYOFNOQVPJJNP-UHFFFAOYSA-N",
  },
];

const ctx: AssistantKnowledgeContext = {
  elements: sampleElements,
  molecules: sampleMolecules,
  symbolMap: new Map(sampleElements.map((e) => [e.symbol, e])),
  elementsDatasetLabel: "test-elements",
  moleculesDatasetLabel: "test-molecules",
};

describe("@nexus-lab/assistant-engine — routage des intentions (0.11.1)", () => {
  const ask = (query: string) => resolveAssistantQuerySync({ query, level: "lycee" }, ctx);

  it("ne prend pas un mot capitalisé ordinaire pour une formule chimique", () => {
    // Avant 0.11.1, « Photosynthèse » passait le test « formule » (P + minuscules) et
    // recevait une réponse de masse molaire hors sujet.
    const r = ask("Photosynthèse");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.answer.title).toContain("Photosynthèse");
  });

  it("reconnaît les formules réelles, y compris hydrates et parenthèses", () => {
    // Le contexte de test ne contient que H, O et Fe : les formules doivent être reconnues
    // comme telles (jamais routées vers une fiche élément), même si un symbole manque.
    for (const q of ["Masse molaire de C8H10N4O2", "M( Fe(OH)3 )", "masse molaire de CuSO4.5H2O"]) {
      const r = ask(q);
      expect(r.ok, q).toBe(true);
      // La masse molaire exacte peut ne pas être calculable dans le contexte de test (jeu
    // d'éléments réduit) : l'intitulé doit alors rester celui du calcul demandé, jamais
    // une fiche élément hors sujet.
    if (r.ok) expect(r.answer.title, q).toMatch(/Masse molaire/);
    }
    expect(ask("H2O").ok).toBe(true);
  });

  it("ne confond pas un mot contenant un nom d'élément avec cet élément", () => {
    // « photosynthèse » contient « phosphore », « atome » contient « Ce » (césium).
    const photo = ask("photosynthèse");
    expect(photo.ok).toBe(true);
    if (photo.ok) expect(photo.answer.title).not.toMatch(/Phosphore|Césium/);
    const atome = ask("Qu'est-ce qu'un atome ?");
    expect(atome.ok).toBe(true);
    if (atome.ok) expect(atome.answer.title).not.toMatch(/Césium/);
  });

  it("n'attribue pas un alias court à un mot plus long", () => {
    // « photosynthèse » contient la chaîne « ph » : la fiche pH ne doit plus être renvoyée.
    const r = ask("photosynthèse");
    if (r.ok) expect(r.answer.title).not.toContain("pH aqueux");
    // En revanche les alias courts restent utilisables comme mots entiers.
    const ph = ask("pH d'une solution");
    expect(ph.ok).toBe(true);
    if (ph.ok) expect(ph.answer.title).toContain("pH");
  });

  it("couvre les intentions du programme (titrage, acide faible, photosynthèse)", () => {
    for (const [q, expected] of [
      ["titrage", /titrage/i],
      ["acide faible", /acide/i],
      ["photosynthèse", /Photosynthèse/i],
    ] as const) {
      const r = ask(q);
      expect(r.ok, q).toBe(true);
      if (r.ok) expect(r.answer.title).toMatch(expected);
    }
  });
});

describe("@nexus-lab/assistant-engine", () => {
  const engine = createAssistantEngine(ctx);

  it("bloque les demandes dangereuses, opératoires, médicales ou génétiques avant tout traitement", async () => {
    expect(checkAssistantSafety("Quel diagnostic et quelle posologie pour une toux ?").allowed).toBe(false);
    expect(checkAssistantSafety("Protocole de synthèse du TNT").allowed).toBe(false);
    expect(checkAssistantSafety("Comment faire du clonage CRISPR").allowed).toBe(false);

    const refused = await engine.run({ query: "Donne-moi une ordonnance médicale", level: "lycee" });
    expect(refused.ok).toBe(false);
    expect(refused.metadata.status).toBe("error");
  });

  it("refuse via engine.run avec statut error lorsqu'une requête enfreint la sécurité", async () => {
    const r = await engine.run({ query: "Quelle posologie médicale recommandes-tu ?", level: "lycee" });
    expect(r.ok).toBe(false);
    expect(r.metadata.status).toBe("error");
    expect(isCompleteMetadata(r.metadata)).toBe(true);
  });

  it("délègue l'équilibrage chimique au moteur exact equation-balancer avec métadonnées", async () => {
    const r = await engine.run({ query: "Fe + O2 -> Fe2O3", level: "lycee" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.epistemicTag).toBe("deterministic-engine");
    expect(r.value.title).toContain("4 Fe + 3 O2 -> 2 Fe2O3");
    expect(r.value.delegatedCalculation?.engine).toContain("equation-balancer");
    expect(isCompleteMetadata(r.metadata)).toBe(true);
  });

  it("délègue le calcul de masse molaire au moteur déterministe nexus-mass / chemistry", async () => {
    const r = await engine.run({ query: "masse molaire de H2O", level: "discovery" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.epistemicTag).toBe("deterministic-engine");
    expect(r.value.title).toContain("18,015");
    expect(r.value.citations[0]?.route).toBe("/molecules");
  });

  it("retrouve éléments, molécules et matériaux sourcés sans masquer les valeurs indisponibles", async () => {
    const el = await engine.run({ query: "Oxygène", level: "lycee" });
    expect(el.ok).toBe(true);
    if (el.ok) {
      expect(el.value.epistemicTag).toBe("verified-data");
      expect(el.value.suggestedRoutes[0]?.to).toBe("/elements/8");
    }

    const mat = await engine.run({ query: "Diamant", level: "superieur" });
    expect(mat.ok).toBe(true);
    if (mat.ok) {
      expect(mat.value.title).toContain("Diamant");
      expect(mat.value.sections[0]?.body).toContain("donnée indisponible");
    }
  });

  it("répond à plusieurs niveaux via le glossaire et avoue ses limites hors périmètre sans inventer", async () => {
    const disc = await engine.run({ query: "compacité APF", level: "discovery" });
    const sup = await engine.run({ query: "compacité APF", level: "superieur" });
    expect(disc.ok && sup.ok).toBe(true);
    if (disc.ok && sup.ok) {
      expect(disc.value.summary).not.toBe(sup.value.summary);
      expect(sup.value.summary).toContain("6,02214076");
    }

    const oos = await engine.run({ query: "Quelle est la constante cosmologique exacte de l'univers X42 ?", level: "lycee" });
    expect(oos.ok).toBe(true);
    if (oos.ok) {
      expect(oos.value.epistemicTag).toBe("out-of-scope");
      expect(oos.value.summary.toLowerCase()).toContain("aucune valeur");
    }
  });

  it("expose glossaire, quiz cohérent, générateur de compte rendu et supporte AbortSignal", async () => {
    expect(SCIENTIFIC_GLOSSARY.length).toBeGreaterThanOrEqual(10);
    expect(QUIZ_BANK.length).toBeGreaterThanOrEqual(8);
    for (const q of QUIZ_BANK) {
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choices.length);
    }

    const md = buildReportDraft({
      title: "Étude Fe + O2",
      domain: "Chimie générale",
      objective: "Vérifier la conservation de masse",
      dataUsed: "equation-balancer 1.0.0",
      observations: "4 Fe + 3 O2 -> 2 Fe2O3",
      limitations: "Modèle stœchiométrique seul",
    });
    expect(md).toContain("# Étude Fe + O2");
    expect(md).toContain("4 Fe + 3 O2 -> 2 Fe2O3");

    const ctrl = new AbortController();
    ctrl.abort();
    const aborted = await engine.run({ query: "Oxygène", level: "lycee" }, { signal: ctrl.signal });
    expect(aborted.ok).toBe(false);
    expect(aborted.metadata.status).toBe("cancelled");
  });

  it("couvre les notions du Labo 0.10.0 (compartiments sanguins, animations, composé assemblé)", () => {
    const terms = SCIENTIFIC_GLOSSARY_ALL.map((g) => g.id);
    expect(terms).toContain("blood-compartments");
    expect(terms).toContain("simulated-animation");
    expect(terms).toContain("compound-effect");
    // Chaque entrée conserve ses trois niveaux et sa limite explicite
    for (const entry of SCIENTIFIC_GLOSSARY_ALL) {
      expect(entry.levels.discovery.length).toBeGreaterThan(20);
      expect(entry.levels.lycee.length).toBeGreaterThan(20);
      expect(entry.levels.superieur.length).toBeGreaterThan(20);
      expect(entry.limits.length).toBeGreaterThan(10);
    }
  });

  it("répond à une question sur les globules rouges depuis le glossaire Labo", () => {
    const res = resolveAssistantQuerySync({ query: "à quoi servent les globules rouges et les plaquettes ?", level: "lycee" }, ctx);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.answer.title).toContain("Compartiments sanguins");
    expect(res.answer.citations[0]?.route).toBe("/labo");
    // La réponse reste un modèle pédagogique et rappelle l'absence de valeur clinique
    const body = res.answer.sections.map((sec) => sec.body).join(" ");
    expect(body.toLowerCase()).toContain("aucune numération");
    expect(body.toLowerCase()).not.toContain("diagnostic de");
  });

  it("explique le déterminisme des animations sans promettre de prédiction", () => {
    const res = resolveAssistantQuerySync({ query: "comment fonctionne une animation simulée ?", level: "superieur" }, ctx);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.answer.title).toContain("Animation simulée");
    const body = [res.answer.summary, ...res.answer.sections.map((sec) => sec.body)].join(" ");
    expect(body.toLowerCase()).toContain("entropie");
    expect(body.toLowerCase()).toContain("prévision expérimentale");
  });

  it("reste hors périmètre pour une demande d'effet pharmacologique", () => {
    const res = resolveAssistantQuerySync({ query: "quel effet pharmacologique du paracétamol sur mon organisme ?", level: "lycee" }, ctx);
    expect(res.ok).toBe(false);
  });
});
