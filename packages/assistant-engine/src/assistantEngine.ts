import { CELL_MODELS } from "@nexus-lab/biolab-engine";
import { molarMass } from "@nexus-lab/chemistry";
import { CURATED_MATERIALS } from "@nexus-lab/materials-engine";
import { balanceChemicalEquation, CURATED_REACTIONS } from "@nexus-lab/reaction-engine";
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";
import { LAB_GLOSSARY, SCIENTIFIC_GLOSSARY, SCIENTIFIC_GLOSSARY_ALL } from "./glossary.ts";

/** Base de recherche : glossaire historique puis entrées Labo / BioLab (0.10.0). */
const GLOSSARY_ENTRIES = [...SCIENTIFIC_GLOSSARY, ...LAB_GLOSSARY];
import { checkAssistantSafety } from "./safety.ts";
import type {
  AssistantAnswer,
  AssistantKnowledgeContext,
  AssistantQueryInput,
  PedagogicalLevel,
} from "./types.ts";

export const ASSISTANT_ENGINE_ID = "nexus-assistant";
export const ASSISTANT_ENGINE_VERSION = "1.0.0";

function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/**
 * Reconnaît une formule chimique (H2O, C8H10N4O2, Ca(OH)2, CuSO4·5H2O…) sans la confondre
 * avec un mot ordinaire capitalisé. Avant 0.11.1, « Photosynthèse » ou « Titrage » étaient
 * acceptés comme formules : la requête recevait une réponse de masse molaire hors sujet
 * (ex. « pH aqueux » au lieu du modèle photosynthétique) au lieu d'être routée correctement.
 */
function looksLikeFormula(token: string): boolean {
  if (token.length < 2 || token.length > 40) return false;
  if (!/^[A-Z]/.test(token)) return false;
  // Élément(s) initial(aux) + chiffres/parenthèses, éventuellement plusieurs blocs (Ca(OH)2, Fe2O3).
  const chemical = /^[A-Z][a-z]?(?:\d+(?:\.\d+)?)?(?:\([A-Za-z0-9]+\)\d*|[A-Z][a-z]?(?:\d+(?:\.\d+)?)?)*$/;
  if (!chemical.test(token)) return false;
  // Un simple mot capitalisé (« Oxygène », « Diamant », « Titrage ») n'est pas une formule :
  // il faut au moins un chiffre, une parenthèse ou plusieurs symboles élémentaires.
  return /\d|\(/.test(token) || /^[A-Z][a-z]?[A-Z]/.test(token);
}

function extractFormulaCandidate(raw: string): string | null {
  const m =
    raw.match(/\bmasse\s+molaire\s+(?:de\s+|du\s+|d'|M\()?\s*([A-Z][A-Za-z0-9()^+\-]{0,40})/i) ??
    // « M(Ca(OH)2) » : les parenthèses internes font partie de la formule (groupes Ca(OH)2).
    raw.match(/\bM\(\s*([A-Z][A-Za-z0-9()^+\-]{1,40}(?:\([A-Za-z0-9]+\)\d*){0,4})\s*\)/) ??
    raw.match(/\bcomposition\s+(?:massique\s+)?(?:de\s+|du\s+|d')?\s*([A-Z][A-Za-z0-9()]{1,40})/i);
  const fromPattern = m?.[1]?.replace(/[?.!,;:)]+$/, "");
  // Une intention explicite (« masse molaire de … », « composition de … ») prime : on ne
  // vérifie pas la forme, la validation finale reste celle du moteur de masse molaire.
  if (fromPattern) return fromPattern;
  const trimmed = raw.trim();
  if (looksLikeFormula(trimmed)) return trimmed;
  return null;
}

function formatNum(v: number | null, unit?: string): string {
  if (v === null) return "donnée indisponible";
  const formatted = Math.abs(v) > 0 && Math.abs(v) < 0.001 ? v.toExponential(2) : v.toLocaleString("fr-FR", { maximumFractionDigits: 4 });
  return unit ? `${formatted} ${unit}` : formatted;
}

export function resolveAssistantQuerySync(
  input: AssistantQueryInput,
  ctx: AssistantKnowledgeContext,
  equationMetaRef?: { runBalancer?: boolean },
): { ok: true; answer: AssistantAnswer } | { ok: false; error: string; unsupported?: boolean } {
  const safety = checkAssistantSafety(input.query);
  if (!safety.allowed) {
    return { ok: false, error: safety.reason ?? "Requête non autorisée." };
  }

  const raw = input.query.trim();
  const qFold = fold(raw);
  const level: PedagogicalLevel = input.level;
  const symbolMap = new Map(ctx.symbolMap);

  // 1. Délégation déterministe : équation chimique détectée (->, →, <->, =)
  if (/(->|→|<->|=)/.test(raw) && /[A-Za-z]/.test(raw)) {
    const cleanEq = raw
      .replace(/^[^A-Za-z0-9(]*(?:equilibrer|equilibre|balance)\s+/i, "")
      .trim();
    const balanced = balanceChemicalEquation(cleanEq, symbolMap);
    if (!balanced.ok) {
      return {
        ok: true,
        answer: {
          title: "Équation non équilibrable",
          summary: balanced.error,
          epistemicTag: "deterministic-engine",
          level,
          sections: [
            { heading: "Diagnostic du moteur equation-balancer", body: balanced.error, kind: "warning" },
            {
              heading: "Conseil de syntaxe",
              body: "Utilisez des formules valides séparées par + et une flèche (->, →, =). Pour les ions, notez la charge après « ^ » ou espace (ex. MnO4^- + Fe^2+ + H+ -> Mn^2+ + Fe^3+ + H2O).",
              kind: "steps",
            },
          ],
          citations: [{ label: "Moteur equation-balancer 1.0.0", source: "Arithmétique rationnelle BigInt (L1)", status: "calculé", route: "/simulations" }],
          suggestedRoutes: [{ label: "Ouvrir l'équilibreur complet", to: "/simulations" }],
          followUps: ["Fe + O2 -> Fe2O3", "MnO4^- + Fe^2+ + H+ -> Mn^2+ + Fe^3+ + H2O"],
        },
      };
    }

    const eqRes = balanced.value;
    const conservationSummary = eqRes.conservation
      .map((c) => `${c.target} : ${c.reactantsTotal} = ${c.productsTotal}`)
      .join(" · ");

    return {
      ok: true,
      answer: {
        title: `Équation équilibrée : ${eqRes.balancedEquation}`,
        summary: `Équilibrage exact calculé en arithmétique rationnelle BigInt par equation-balancer 1.0.0 (aucune estimation flottante).`,
        epistemicTag: "deterministic-engine",
        level,
        sections: [
          {
            heading: "Conservation atomes & charges",
            body: conservationSummary,
            kind: "fact",
          },
          {
            heading: "Étapes de résolution",
            body: eqRes.steps.join("\n"),
            kind: "steps",
          },
          {
            heading: "Limite fondamentale",
            body: eqRes.safetyNotice,
            kind: "warning",
          },
        ],
        citations: [
          {
            label: "Moteur equation-balancer 1.0.0",
            source: equationMetaRef?.runBalancer ? "Web Worker / BigInt RREF" : "Arithmétique rationnelle BigInt (L1)",
            status: "calculé",
            route: "/simulations",
          },
        ],
        delegatedCalculation: {
          engine: "equation-balancer 1.0.0 (L1)",
          label: eqRes.inputEquation,
          summary: eqRes.balancedEquation,
        },
        suggestedRoutes: [{ label: "Tester dans Simulations (/simulations)", to: "/simulations" }],
        followUps: ["Quelle est la différence entre équilibrage et faisabilité ?", "Calculer une masse molaire"],
      },
    };
  }

  // 2. Délégation déterministe : calcul de masse molaire / composition massique
  const formulaCand = extractFormulaCandidate(raw);
  if (formulaCand) {
    const massRes = molarMass(formulaCand, symbolMap);
    if (massRes.ok) {
      const m = massRes.value;
      const contribText = m.contributions
        .map((c) => `${c.symbol} ×${c.count} (${c.atomicWeight} g/mol) → ${c.massPercent.toLocaleString("fr-FR")} %`)
        .join(" ; ");
      return {
        ok: true,
        answer: {
          title: `Masse molaire de ${formulaCand} : ${m.value.toLocaleString("fr-FR")} ${m.unit}`,
          summary: `Calcul déterministe exécuté par le modèle ${m.modelVersion} / ${m.compositionModelVersion} à partir des masses atomiques PubChem/IUPAC.`,
          epistemicTag: "deterministic-engine",
          level,
          sections: [
            { heading: "Décomposition élémentaire", body: contribText, kind: "fact" },
            {
              heading: "Hypothèses et limites",
              body: "Masse molaire conventionnelle moyenne (abonnements isotopiques terrestres). Une charge électrique éventuelle est négligée. Pour la masse exacte monoisotopique ou la stéréochimie, utilisez Molecule Studio (rdkit-js L2).",
              kind: "limit",
            },
          ],
          citations: [
            {
              label: `Jeu des 118 éléments (${ctx.elementsDatasetLabel})`,
              source: "PubChem / IUPAC CIAAW",
              status: "base de données + calculé",
              route: "/molecules",
            },
          ],
          delegatedCalculation: {
            engine: "nexus-mass 1.1.0 (L1)",
            label: formulaCand,
            summary: `${m.value} ${m.unit}`,
          },
          suggestedRoutes: [
            { label: "Ouvrir le calculateur & bibliothèque", to: "/molecules" },
            { label: "Analyser en L2 dans Molecule Studio", to: "/molecules/atelier" },
          ],
          followUps: ["Différence entre masse molaire et masse exacte", "Ouvrir Molecule Studio"],
        },
      };
    }
  }

  // 3. Recherche élément dans les 118 éléments
  const zMatch = raw.match(/\bZ\s*=\s*(\d{1,3})\b/i) ?? raw.match(/\bnum[eé]ro\s+atomique\s+(\d{1,3})\b/i);
  const byZ = zMatch?.[1] ? ctx.elements.find((e) => e.atomicNumber === Number(zMatch[1])) : undefined;
  const byExactSymbol = /^[A-Z][a-z]?$/.test(raw) ? ctx.symbolMap.get(raw) : undefined;
  // « inclut » ne suffit pas : « photosynthèse » contient « phosphore » et recevait une fiche
  // élément hors sujet. Le nom doit être un mot entier de la requête (pluriel toléré).
  const qTokens = qFold.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  const asWord = (nameFold: string): boolean =>
    nameFold.length >= 3 &&
    qTokens.some(
      (w) =>
        w === nameFold ||
        // Tolérance pluriel/accord uniquement sur des formes longues : « atome » ne doit pas
        // désigner le césium (préfixe « ce ») ni « pH » désigner le phosphore (préfixe « ph »).
        (nameFold.length >= 5 && w.length >= 5 && (w.startsWith(nameFold) || nameFold.startsWith(w))),
    );
  const byElementName = ctx.elements.find((e) => {
    const nf = fold(e.nameFr);
    const ne = fold(e.name);
    const sym = e.symbol.toLowerCase();
    return qFold === sym || asWord(nf) || (ne.length >= 4 && asWord(ne));
  });
  const el = byZ ?? byExactSymbol ?? byElementName;
  if (el) {
    return {
      ok: true,
      answer: {
        title: `${el.nameFr} (${el.symbol}, Z = ${el.atomicNumber})`,
        summary: `Fiche élément issue du jeu embarqué ${ctx.elementsDatasetLabel}. Toutes les grandeurs manquantes restent marquées indisponibles.`,
        epistemicTag: "verified-data",
        level,
        sections: [
          {
            heading: "Données atomiques & physiques sourcées",
            body: [
              `Symbole : ${el.symbol} · Z = ${el.atomicNumber} · Période ${el.period}, bloc ${el.block}${el.group ? `, groupe ${el.group}` : ""}`,
              `Masse atomique : ${formatNum(el.atomicWeight, "g/mol")}`,
              `Configuration électronique : ${el.electronConfiguration ?? "donnée indisponible"}${el.electronConfigurationPredicted ? " (prédite)" : ""}`,
              `Électronégativité (Pauling) : ${formatNum(el.electronegativity)} · État standard : ${el.standardState ?? "donnée indisponible"}`,
              `Fusion : ${formatNum(el.meltingPoint_K, "K")} · Ébullition : ${formatNum(el.boilingPoint_K, "K")} · Densité : ${formatNum(el.density_g_cm3, "g/cm³")}`,
            ].join("\n"),
            kind: "fact",
          },
          {
            heading: "Précaution pédagogique",
            body: "Le diagramme en couches de Bohr affiché sur la fiche est purement illustratif (L0) ; l'électronégativité ou certains points de changement d'état peuvent être absents pour les gaz nobles ou éléments synthétiques.",
            kind: "limit",
          },
        ],
        citations: [
          {
            label: `${el.nameFr} (Z=${el.atomicNumber})`,
            source: `PubChem Periodictable (${ctx.elementsDatasetLabel})`,
            status: "base de données",
            route: `/elements/${el.atomicNumber}`,
          },
        ],
        suggestedRoutes: [
          { label: `Ouvrir la fiche ${el.nameFr}`, to: `/elements/${el.atomicNumber}` },
          { label: "Comparer des éléments", to: "/elements" },
        ],
        followUps: ["Qu'est-ce que le modèle de Bohr pédagogique ?", "Comparer avec un autre élément"],
      },
    };
  }

  // 4. Recherche molécule dans les 30 fiches
  const mol = ctx.molecules.find((m) => {
    const mf = fold(m.nameFr);
    const idf = fold(m.id.replace(/-/g, " "));
    const form = m.formula ? fold(m.formula) : "";
    return (
      (mf.length >= 3 && qFold.includes(mf)) ||
      qFold.includes(idf) ||
      (form.length >= 3 && qFold === form)
    );
  });
  if (mol) {
    return {
      ok: true,
      answer: {
        title: `${mol.nameFr} (${mol.formula ?? "formule N/A"})`,
        summary: `Composé issu de la bibliothèque embarquée (${ctx.moleculesDatasetLabel}, PubChem CID ${mol.cid}).`,
        epistemicTag: "verified-data",
        level,
        sections: [
          {
            heading: "Identité et propriétés embarquées",
            body: [
              `Nom IUPAC : ${mol.iupacName ?? "donnée indisponible"}`,
              `Formule : ${mol.formula ?? "donnée indisponible"} · Masse molaire : ${formatNum(mol.molecularWeight, "g/mol")}`,
              `Catégorie : ${mol.category} · 2D : ${mol.has2d ? "oui" : "non"} · 3D : ${mol.has3d ? `oui (${mol.sdf3dOrigin ?? "source"})` : "non"}`,
            ].join("\n"),
            kind: "fact",
          },
          {
            heading: "Exploitation dans NEXUS LAB",
            body: "Vous pouvez calculer sa composition massique (L1), examiner ses descripteurs RDKit (TPSA, CLogP, centres chiraux R/S) et manipuler sa structure dans Molecule Studio.",
            kind: "model",
          },
        ],
        citations: [
          {
            label: `${mol.nameFr} (CID ${mol.cid})`,
            source: `PubChem PUG REST (${ctx.moleculesDatasetLabel})`,
            status: "base de données",
            route: `/molecules/${mol.id}`,
          },
        ],
        suggestedRoutes: [
          { label: `Fiche complète ${mol.nameFr}`, to: `/molecules/${mol.id}` },
          { label: "Ouvrir Molecule Studio", to: "/molecules/atelier" },
        ],
        followUps: [`Masse molaire de ${mol.formula ?? mol.nameFr}`, "Comment fonctionne la stéréochimie CIP ?"],
      },
    };
  }

  // 5. Recherche matériau dans CURATED_MATERIALS (12)
  const mat = CURATED_MATERIALS.find((m) => {
    const mn = fold(m.nameFr);
    const mid = fold(m.id.replace(/-/g, " "));
    const mf = fold(m.formulaDisplay);
    return (
      (mn.length >= 3 && qFold.includes(mn)) ||
      qFold.includes(mid) ||
      (mf.length >= 3 && qFold.includes(mf)) ||
      qFold === mf
    );
  });
  if (mat) {
    const p = mat.properties;
    return {
      ok: true,
      answer: {
        title: `${mat.nameFr} (${mat.formulaDisplay}) — Materials Lab`,
        summary: mat.summary,
        epistemicTag: "verified-data",
        level,
        sections: [
          {
            heading: "Propriétés sourcées avec conditions",
            body: [
              `Structure : ${mat.crystalDescription}`,
              `Masse volumique : ${formatNum(p.density_g_cm3.value, p.density_g_cm3.unit)} (${p.density_g_cm3.conditions ?? "référence"})`,
              `Module d'Young : ${formatNum(p.youngsModulus_GPa.value, p.youngsModulus_GPa.unit)}`,
              `${p.meltingOrTransition_K.transitionLabel} : ${formatNum(p.meltingOrTransition_K.value, p.meltingOrTransition_K.unit)}`,
              `Conductivité thermique : ${formatNum(p.thermalConductivity_W_mK.value, p.thermalConductivity_W_mK.unit)}`,
              `Dureté : ${p.hardness.value ?? "donnée indisponible"}`,
            ].join("\n"),
            kind: "fact",
          },
          {
            heading: "Limites & intégrité cristallographique",
            body: mat.safetyAndLimits.join(" "),
            kind: "limit",
          },
        ],
        citations: mat.sources.map((s) => ({
          label: s.title ?? s.id,
          source: s.provider,
          status: "base de données",
          route: "/materiaux",
        })),
        suggestedRoutes: [{ label: "Explorer dans Materials Lab (/materiaux)", to: "/materiaux" }],
        followUps: ["Compacité (APF) et règle de non-extrapolation", "Comparer des matériaux"],
      },
    };
  }

  // 6. Recherche réactions curées (14) ou BioLab cellules
  const rxnMatch = CURATED_REACTIONS.find((r) => qFold.includes(fold(r.titleFr)) || qFold.includes(fold(r.id.replace(/-/g, " "))));
  if (rxnMatch) {
    return {
      ok: true,
      answer: {
        title: rxnMatch.titleFr,
        summary: rxnMatch.descriptionFr,
        epistemicTag: "pedagogical-model",
        level,
        sections: [
          { heading: "Équation bilan", body: rxnMatch.balancedEquation, kind: "fact" },
          { heading: "Intérêt pédagogique", body: rxnMatch.pedagogicalNote, kind: "model" },
          { heading: "Limites", body: rxnMatch.limitsNote, kind: "limit" },
        ],
        citations: [{ label: rxnMatch.titleFr, source: rxnMatch.sourceLabel, status: "modèle pédagogique", route: "/simulations" }],
        suggestedRoutes: [{ label: "Tester dans Simulations", to: "/simulations" }],
        followUps: [`Équilibrer ${rxnMatch.unbalancedEquation}`],
      },
    };
  }

  if (/(cellule|eucaryote|procaryote|b-adn|double helice|organite)/i.test(qFold)) {
    const cell =
      /vegetal/.test(qFold)
        ? CELL_MODELS[1]
        : /procaryote|bacterie/.test(qFold)
          ? CELL_MODELS[2]
          : CELL_MODELS[0];
    if (cell && !/adn|helice/.test(qFold)) {
      return {
        ok: true,
        answer: {
          title: cell.title,
          summary: `${cell.subtitle} (${cell.scaleNote})`,
          epistemicTag: "pedagogical-model",
          level,
          sections: [
            {
              heading: "Compartiments schématisés",
              body: cell.organelles.map((o) => `• ${o.name} : ${o.role}`).join("\n"),
              kind: "model",
            },
            {
              heading: "Fiche de transparence (L0)",
              body: cell.disclosure.validityLimits.join(" "),
              kind: "limit",
            },
          ],
          citations: [{ label: cell.title, source: cell.disclosure.dataUsed, status: "illustratif (L0)", route: "/biolab" }],
          suggestedRoutes: [{ label: "Ouvrir l'Atlas BioLab (/biolab)", to: "/biolab" }],
          followUps: ["Cinétique enzymatique de Michaelis-Menten", "Code génétique standard"],
        },
      };
    }
  }

  // 7. Recherche dans le glossaire scientifique multi-niveaux
  const IGNORED_WORDS = new Set([
    "quel",
    "quelle",
    "quels",
    "quelles",
    "comment",
    "pourquoi",
    "dans",
    "avec",
    "sans",
    "pour",
    "entre",
    "est",
    "sont",
    "exact",
    "exacte",
    "modele",
    "niveau",
    "valeur",
    "valeurs",
  ]);
  const queryWords = qFold
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !IGNORED_WORDS.has(w));
  let bestEntry = null as (typeof SCIENTIFIC_GLOSSARY_ALL)[number] | null;
  let bestScore = 0;

  for (const entry of GLOSSARY_ENTRIES) {
    let score = 0;
    const termFold = fold(entry.term);
    if (termFold.includes(qFold) || qFold.includes(termFold)) score += 12;
    for (const alias of entry.aliases) {
      const af = fold(alias);
      if (!af) continue;
      const aliasTokens = af.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
      // Un alias se reconnaît comme mot de la requête (« pH », « APF », « h3o+ ») ou comme
      // expression multi-mots (« double helice »). Avant 0.11.1 la recherche se faisait en
      // sous-chaîne : « photosynthèse » contient « ph » et recevait la fiche pH, « titrage »
      // ne correspondait à rien alors que les deux modules existent.
      const asWord = aliasTokens.length > 0 && aliasTokens.every((t) => queryWords.includes(t));
      const asPhrase = aliasTokens.length > 1 && qFold.includes(af);
      if (asWord || asPhrase) score += 6;
      for (const w of queryWords) {
        if (aliasTokens.some((t) => t === w || (t.length >= 5 && w.length >= 5 && t.startsWith(w)))) {
          score += 3;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry && bestScore >= 4) {
    const levelText = bestEntry.levels[level];
    return {
      ok: true,
      answer: {
        title: bestEntry.term,
        summary: levelText,
        epistemicTag: "pedagogical-model",
        level,
        sections: [
          ...(bestEntry.symbolOrFormula || bestEntry.unit
            ? [
                {
                  heading: "Formule & unités",
                  body: `${bestEntry.symbolOrFormula ? `Expression : ${bestEntry.symbolOrFormula}` : ""}${
                    bestEntry.unit ? `${bestEntry.symbolOrFormula ? " · " : ""}Unités : ${bestEntry.unit}` : ""
                  }`,
                  kind: "fact" as const,
                },
              ]
            : []),
          { heading: "Limites & précautions", body: bestEntry.limits, kind: "limit" },
        ],
        citations: [
          {
            label: bestEntry.term,
            source: bestEntry.source,
            status: "modèle pédagogique / documentation",
            route: bestEntry.route,
          },
        ],
        suggestedRoutes: bestEntry.route ? [{ label: "Ouvrir le module associé", to: bestEntry.route }] : [],
        followUps: ["Consulter tout le glossaire", "Passer au niveau Supérieur"],
      },
    };
  }

  // 8. Repli honnête : hors périmètre vérifié (jamais d'invention)
  return {
    ok: true,
    answer: {
      title: "Information non vérifiable dans le périmètre local de NEXUS LAB",
      summary:
        "Je ne dispose pas d'une source vérifiée ou d'un moteur déterministe couvrant directement cette demande dans les données embarquées (0.8.0). Conformément à la charte d'intégrité scientifique, aucune valeur n'est inventée.",
      epistemicTag: "out-of-scope",
      level,
      sections: [
        {
          heading: "Ce que je peux vérifier hors ligne avec certitude",
          body: [
            "• Rechercher n'importe lequel des 118 éléments (nom, symbole ou Z=…) et ses données PubChem ;",
            "• Consulter les 30 molécules et les 12 matériaux sourcés avec leurs conditions de mesure ;",
            "• Calculer une masse molaire / composition massique (ex. « masse molaire C8H10N4O2 ») via nexus-mass 1.1.0 ;",
            "• Équilibrer une équation chimique ionique ou moléculaire (ex. « Fe + O2 -> Fe2O3 ») via equation-balancer 1.0.0 ;",
            "• Expliquer à 3 niveaux les concepts du glossaire (CIP, Bohr, pH, APF, Michaelis-Menten, osmose, code génétique, niveaux L0–L4).",
          ].join("\n"),
          kind: "steps",
        },
        {
          heading: "Données externes supplémentaires",
          body: "Si vous recherchez une molécule absente des 30 fiches embarquées, vous pouvez effectuer une recherche manuelle sur PubChem dans Molecule Studio (connexion requise) ; aucune valeur manquante ne sera complétée artificiellement.",
          kind: "limit",
        },
      ],
      citations: [],
      suggestedRoutes: [
        { label: "Ouvrir Molecule Studio", to: "/molecules/atelier" },
        { label: "Ouvrir la Bibliothèque & Sources", to: "/bibliotheque" },
      ],
      followUps: ["Oxygène", "Masse molaire C8H10N4O2", "MnO4^- + Fe^2+ + H+ -> Mn^2+ + Fe^3+ + H2O", "Diamant"],
    },
  };
}

export function createAssistantEngine(
  knowledge: AssistantKnowledgeContext,
): ScientificEngine<AssistantQueryInput, AssistantAnswer> {
  const spec = {
    id: ASSISTANT_ENGINE_ID,
    version: ASSISTANT_ENGINE_VERSION,
    modelLevel: "L1" as const,
  };
  const assumptions = [
    "Réponses strictement ancrées sur les jeux de données embarqués sourcés (118 éléments, 30 molécules, 12 matériaux, 14 réactions, 3 cellules) et les moteurs déterministes (nexus-mass, equation-balancer).",
    "Aucune donnée scientifique inventée : les champs absents ou questions hors périmètre déclenchent une réponse explicite « non vérifiable / donnée indisponible ».",
  ];
  const limitations = [
    "Ne remplace jamais un moteur de calcul avancé (RDKit L2, Virtual Lab L3, Solveur cristallin L2, BioLab L3).",
    "Ne fournit aucun protocole opératoire, posologie, diagnostic médical ni conseil clinique.",
    "Le connecteur IA rédactionnel externe (le cas échéant dans l'interface) est désactivé par défaut et purement facultatif.",
  ];

  return {
    id: spec.id,
    version: spec.version,
    name: "NEXUS AI — Assistant scientifique pédagogique",
    modelLevel: spec.modelLevel,
    capabilities: [
      "pedagogical-qa-3-levels",
      "deterministic-engine-delegation",
      "internal-source-citations",
      "safety-guard",
      "offline-first-glossary",
    ],
    async isAvailable() {
      return knowledge.elements.length > 0;
    },
    validateInput(input: unknown): ValidationResult {
      if (!input || typeof input !== "object" || typeof (input as AssistantQueryInput).query !== "string") {
        return {
          valid: false,
          issues: [{ code: "BAD_INPUT", message: "Entrée attendue : { query: string, level: 'discovery'|'lycee'|'superieur' }.", severity: "error" }],
        };
      }
      const safety = checkAssistantSafety((input as AssistantQueryInput).query);
      if (!safety.allowed) {
        return {
          valid: false,
          issues: [{ code: "SAFETY_GUARD", message: safety.reason ?? "Requête refusée.", severity: "error" }],
        };
      }
      return { valid: true, issues: [] };
    },
    async run(input: AssistantQueryInput, context?: EngineContext): Promise<EngineResult<AssistantAnswer>> {
      const started = Date.now();
      const level: PedagogicalLevel =
        input?.level === "discovery" || input?.level === "lycee" || input?.level === "superieur"
          ? input.level
          : "lycee";
      const safeQuery = typeof input?.query === "string" ? input.query.trim() : "";

      const meta = await startMetadata({
        engine: spec,
        method: "nexus-assistant-v1 : routage déterministe, citations embarquées et délégation aux moteurs L1",
        input: { query: safeQuery, level },
        units: { molarMass: "g/mol", density: "g/cm3" },
        assumptions,
        limitations,
        warnings: [],
        now: context?.now,
      });

      if (context?.signal?.aborted) {
        return { ok: false, error: "Requête annulée.", unsupported: false, metadata: finishMetadata(meta, "cancelled", started) };
      }

      const resolved = resolveAssistantQuerySync({ query: safeQuery, level }, knowledge);
      if (!resolved.ok) {
        return {
          ok: false,
          error: resolved.error,
          unsupported: Boolean(resolved.unsupported),
          metadata: finishMetadata(meta, resolved.unsupported ? "unsupported" : "error", started),
        };
      }

      const finalMeta = finishMetadata(meta, "completed", started);
      if (resolved.answer.delegatedCalculation) {
        resolved.answer.delegatedCalculation.metadata = finalMeta;
      }

      return { ok: true, value: resolved.answer, metadata: finalMeta };
    },
  };
}
