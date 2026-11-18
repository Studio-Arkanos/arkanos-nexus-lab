import { serializeSdfV2000 } from "@nexus-lab/chemistry";
import type { CellModelId, CellModelSpec } from "./types";

export const CELL_MODELS: readonly CellModelSpec[] = [
  {
    id: "eukaryote-animal",
    title: "Cellule eucaryote animale (schéma général)",
    subtitle: "Organisation compartimentée sans paroi cellulosique ni chloroplastes.",
    scaleNote: "Diamètre typique indicatif : 10–30 µm (représentation schématique non à l'échelle).",
    disclosure: {
      phenomenon: "Organisation générale des principaux organites d'une cellule eucaryote animale.",
      abstractionLevel: "L0 — Schéma conceptuel statique (géométrie idéalisée, hors échelle réelle).",
      representedVariables: ["Compartiments majeurs", "Rôle biologique général", "Frontière membranaire"],
      ignoredVariables: ["Cytosquelette dynamique", "Trafic vésiculaire complet", "Hétérogénéité des types cellulaires spécialisés"],
      dataUsed: "Connaissances cellulaires de référence (biologie générale, niveau lycée / licence 1).",
      validityLimits: [
        "Illustration pédagogique : la forme, les proportions et les nombres d'organites ne correspondent à aucune cellule réelle spécifique.",
        "Ne représente pas les organites spécialisés (cils, myofibrilles, synapses).",
      ],
      illustrationVsPrediction: "Schéma purement illustratif : aucune simulation dynamique ni diagnostic.",
    },
    organelles: [
      { id: "membrane", name: "Membrane plasmique", role: "Bicouche phospholipidique sélective assurant la séparation milieu interne / externe et les échanges contrôlés.", abstractionNote: "Épaisseur exagérée pour la lisibilité (~7–10 nm en réalité).", x: 180, y: 24, color: "#35e0ff", shape: "wall" },
      { id: "nucleus", name: "Noyau & nucléole", role: "Contient l'ADN génomique linéaire ; site de la réplication et de la transcription en ARN.", abstractionNote: "Enveloppe nucléaire et pores schématisés.", x: 175, y: 120, color: "#9b7bff", shape: "circle" },
      { id: "er", name: "Réticulum endoplasmique", role: "Synthèse des lipides (REL) et maturation des protéines sécrétées/membranaires (RER).", abstractionNote: "Représenté comme un réseau unique simplifié.", x: 112, y: 120, color: "#58b7ff", shape: "oval" },
      { id: "golgi", name: "Appareil de Golgi", role: "Tri, glycosylation et adressage des protéines vers leurs destinations cellulaires.", abstractionNote: "Empilement schématique de saccules.", x: 245, y: 132, color: "#ffb454", shape: "capsule" },
      { id: "mitochondria", name: "Mitochondrie", role: "Production majeure d'ATP par phosphorylation oxydative (respiration cellulaire aérobie).", abstractionNote: "Double membrane et crêtes stylisées.", x: 115, y: 185, color: "#ff7a66", shape: "capsule" },
      { id: "ribosome", name: "Ribosomes cytosoliques", role: "Complexe ribonucléoprotéique assurant la traduction de l'ARNm en chaînes polypeptidiques.", abstractionNote: "Quelques points représentatifs (millions en réalité).", x: 248, y: 78, color: "#4de39c", shape: "circle" },
    ],
  },
  {
    id: "eukaryote-plant",
    title: "Cellule eucaryote végétale (schéma général)",
    subtitle: "Compartimentation eucaryote complétée par la paroi pectocellulosique, la grande vacuole et les chloroplastes.",
    scaleNote: "Diamètre typique indicatif : 20–100 µm (hors échelle réelle).",
    disclosure: {
      phenomenon: "Organisation générale d'une cellule végétale photosynthétique type.",
      abstractionLevel: "L0 — Schéma conceptuel statique.",
      representedVariables: ["Paroi cellulosique", "Vacuole centrale", "Chloroplastes", "Mitochondrie", "Noyau"],
      ignoredVariables: ["Plasmodesmes détaillés", "Cycle de vie des plastes", "Pression de turgescence numérique"],
      dataUsed: "Biologie cellulaire végétale de référence.",
      validityLimits: [
        "Toutes les cellules végétales n'ont pas de chloroplastes (ex. cellules racinaires).",
        "Illustration statique non proportionnelle.",
      ],
      illustrationVsPrediction: "Illustration structurale sans valeur prédictive.",
    },
    organelles: [
      { id: "wall", name: "Paroi pectocellulosique", role: "Enveloppe rigide externe maintenant la forme cellulaire et résistant à la pression de turgescence.", abstractionNote: "Cadre polygonal idéalisé.", x: 180, y: 20, color: "#4de39c", shape: "wall" },
      { id: "vacuole", name: "Vacuole centrale", role: "Réservoir d'eau, d'ions et de solutés participant au maintien de la turgescence et au pH cellulaire.", abstractionNote: "Occupe jusqu'à ~80 % du volume d'une cellule végétale mature.", x: 205, y: 125, color: "#35e0ff", shape: "oval" },
      { id: "nucleus-p", name: "Noyau", role: "Contient l'information génétique nucléaire ; souvent repoussé en périphérie par la vacuole.", abstractionNote: "Position périphérique schématique.", x: 102, y: 90, color: "#9b7bff", shape: "circle" },
      { id: "chloroplast", name: "Chloroplaste", role: "Siège de la photosynthèse : conversion de l'énergie lumineuse en glucides à partir de CO₂ et H₂O.", abstractionNote: "Thylakoïdes non détaillés individuellement.", x: 105, y: 175, color: "#2fd182", shape: "capsule" },
      { id: "mitochondria-p", name: "Mitochondrie", role: "Respiration cellulaire aérobie fournissant l'ATP en présence ou absence de lumière.", abstractionNote: "Représentation simplifiée.", x: 256, y: 182, color: "#ff7a66", shape: "capsule" },
    ],
  },
  {
    id: "prokaryote",
    title: "Cellule procaryote bactérienne (modèle abstrait)",
    subtitle: "Cellule dépourvue de noyau délimité par une enveloppe : ADN circulaire condensé dans le nucléoïde.",
    scaleNote: "Longueur typique indicative : 0,5–5 µm (modèle scolaire abstrait).",
    disclosure: {
      phenomenon: "Architecture générale d'une cellule procaryote modèle sans organite membranaire.",
      abstractionLevel: "L0 — Modèle éducatif abstrait et générique.",
      representedVariables: ["Enveloppe & paroi", "Nucléoïde (ADN circulaire)", "Ribosomes 70S", "Appendice flagellaire schématique"],
      ignoredVariables: ["Différences Gram+/Gram− détaillées", "Voies métaboliques spécifiques", "Facteurs de virulence exclus par conception"],
      dataUsed: "Biologie cellulaire générale (procaryotes modèles).",
      validityLimits: [
        "Représentation générique non spécifique à une espèce réelle.",
        "Ne contient aucune information de culture ou de manipulation.",
      ],
      illustrationVsPrediction: "Illustration structurale uniquement.",
    },
    organelles: [
      { id: "envelope", name: "Enveloppe cellulaire & paroi", role: "Barrière protectrice et membrane assurant transport, gradient de protons et synthèse d'ATP.", abstractionNote: "Paroi à peptidoglycane schématisée en une couche.", x: 180, y: 38, color: "#ffb454", shape: "wall" },
      { id: "nucleoid", name: "Nucléoïde", role: "Région cytoplasmique regroupant le chromosome circulaire unique, sans enveloppe nucléaire.", abstractionNote: "Boucle stylisée.", x: 175, y: 120, color: "#9b7bff", shape: "oval" },
      { id: "ribosome-b", name: "Ribosomes (70S)", role: "Traduction couplée à la transcription directement dans le cytoplasme.", abstractionNote: "Points schématiques.", x: 112, y: 118, color: "#4de39c", shape: "circle" },
      { id: "flagellum", name: "Flagelle schématique", role: "Appendice moteur rotatif permettant le déplacement en milieu liquide chez certaines bactéries.", abstractionNote: "Courbe sinusoïdale illustrative.", x: 300, y: 120, color: "#35e0ff", shape: "capsule" },
    ],
  },
];

export function findCellModelById(id: CellModelId): CellModelSpec {
  return CELL_MODELS.find((c) => c.id === id) ?? CELL_MODELS[0]!;
}

/**
 * Construit un squelette géométrique idéalisé (PDB) d'une courte double hélice B-ADN (10 paires de bases).
 *
 * Modèle géométrique L0/L3 purement pédagogique fondé sur les paramètres canoniques
 * de diffraction de fibre (pas hélicoïdal 3,4 Å par paire de bases, rotation 36°/pb,
 * rayon ~9,2 Å pour P et C1'). Ce N'EST PAS un dépôt cristallographique PDB expérimental.
 */
export function buildCanonicalBdnaPdb(pairs = 10): string {
  const nPairs = Math.max(4, Math.min(16, Math.round(pairs)));
  const lines: string[] = [
    "HEADER    IDEALIZED B-DNA MODEL (EDUCATIONAL)     15-NOV-26   NXBD",
    "TITLE     CANONICAL B-DNA HELIX SCHEMATIC (3.4 A RISE / 36 DEG TWIST)",
    "REMARK    1 NEXUS LAB EDUCATIONAL MODEL - NOT AN EXPERIMENTAL X-RAY CRYSTAL",
  ];
  let serial = 1;
  const rise = 3.4;
  const twistDeg = 36;
  const rP = 9.2;
  const rSugar = 6.8;
  const rBase = 2.6;
  const pad5 = (n: number) => String(n).padStart(5, " ");
  const pad4 = (n: number) => String(n).padStart(4, " ");
  const f83 = (n: number) => n.toFixed(3).padStart(8, " ");

  const pushAtom = (name: string, res: string, chain: string, resSeq: number, x: number, y: number, z: number, elem: string) => {
    const atomField = name.length < 4 ? ` ${name.padEnd(3, " ")}` : name.slice(0, 4);
    lines.push(
      `ATOM  ${pad5(serial++)} ${atomField} ${res.padStart(3, " ")} ${chain}${pad4(resSeq)}    ${f83(x)}${f83(y)}${f83(z)}  1.00 20.00          ${elem.padStart(2, " ")}`,
    );
  };

  const pairsSeq: Array<[string, string]> = [
    ["DA", "DT"],
    ["DC", "DG"],
    ["DG", "DC"],
    ["DT", "DA"],
  ];

  // Brin A (5'->3') et Brin B antiparallèle (décalage de phase ~144° typique du petit/grand sillon B-ADN)
  const grooveRad = (144 * Math.PI) / 180;
  for (let i = 0; i < nPairs; i++) {
    const [resA, resB] = pairsSeq[i % pairsSeq.length]!;
    const thetaA = ((i * twistDeg) * Math.PI) / 180;
    const thetaB = thetaA + grooveRad;
    const z = (i - (nPairs - 1) / 2) * rise;

    // Brin A
    pushAtom("P", resA, "A", i + 1, rP * Math.cos(thetaA), rP * Math.sin(thetaA), z - 0.8, "P");
    pushAtom("C1'", resA, "A", i + 1, rSugar * Math.cos(thetaA + 0.14), rSugar * Math.sin(thetaA + 0.14), z, "C");
    pushAtom("N1", resA, "A", i + 1, rBase * Math.cos(thetaA + 0.2), rBase * Math.sin(thetaA + 0.2), z, "N");

    // Brin B
    pushAtom("P", resB, "B", nPairs - i, rP * Math.cos(thetaB), rP * Math.sin(thetaB), z + 0.8, "P");
    pushAtom("C1'", resB, "B", nPairs - i, rSugar * Math.cos(thetaB - 0.14), rSugar * Math.sin(thetaB - 0.14), z, "C");
    pushAtom("N3", resB, "B", nPairs - i, rBase * Math.cos(thetaB - 0.2), rBase * Math.sin(thetaB - 0.2), z, "N");
  }
  lines.push("END");
  return lines.join("\n") + "\n";
}

/**
 * Génère le même modèle pédagogique B-ADN idéalisé (10 pb) au format SDF V2000
 * pour réutilisation directe par les visualiseurs 2D/3D (avec liaisons phosphodiester
 * schématiques et barreaux d'appariement).
 */
export function buildCanonicalBdnaSdf(pairs = 10): string {
  const nPairs = Math.max(4, Math.min(16, Math.round(pairs)));
  const rise = 3.4;
  const twistDeg = 36;
  const rP = 9.2;
  const rSugar = 6.8;
  const rBase = 2.6;
  const grooveRad = (144 * Math.PI) / 180;

  const atoms: Array<{ symbol: string; x: number; y: number; z: number }> = [];
  const bonds: Array<{ a: number; b: number; order: number }> = [];

  for (let i = 0; i < nPairs; i++) {
    const thetaA = ((i * twistDeg) * Math.PI) / 180;
    const thetaB = thetaA + grooveRad;
    const z = (i - (nPairs - 1) / 2) * rise;

    const pA = atoms.length + 1;
    atoms.push({ symbol: "P", x: rP * Math.cos(thetaA), y: rP * Math.sin(thetaA), z: z - 0.8 });
    const cA = atoms.length + 1;
    atoms.push({ symbol: "C", x: rSugar * Math.cos(thetaA + 0.14), y: rSugar * Math.sin(thetaA + 0.14), z });
    const nA = atoms.length + 1;
    atoms.push({ symbol: "N", x: rBase * Math.cos(thetaA + 0.2), y: rBase * Math.sin(thetaA + 0.2), z });

    const pB = atoms.length + 1;
    atoms.push({ symbol: "P", x: rP * Math.cos(thetaB), y: rP * Math.sin(thetaB), z: z + 0.8 });
    const cB = atoms.length + 1;
    atoms.push({ symbol: "C", x: rSugar * Math.cos(thetaB - 0.14), y: rSugar * Math.sin(thetaB - 0.14), z });
    const nB = atoms.length + 1;
    atoms.push({ symbol: "N", x: rBase * Math.cos(thetaB - 0.2), y: rBase * Math.sin(thetaB - 0.2), z });

    bonds.push({ a: pA, b: cA, order: 1 });
    bonds.push({ a: cA, b: nA, order: 1 });
    bonds.push({ a: pB, b: cB, order: 1 });
    bonds.push({ a: cB, b: nB, order: 1 });
    // Appariement schématique entre les deux bases complémentaires
    bonds.push({ a: nA, b: nB, order: 1 });

    if (i > 0) {
      const prevOffset = (i - 1) * 6;
      const prevCa = prevOffset + 2;
      const prevCb = prevOffset + 5;
      bonds.push({ a: prevCa, b: pA, order: 1 });
      bonds.push({ a: prevCb, b: pB, order: 1 });
    }
  }

  return serializeSdfV2000({
    title: "NEXUS-BDNA-IDEALIZED-L0",
    program: "  NEXUSLAB  3D",
    dimension: "3D",
    atoms,
    bonds,
  });
}

export interface ReferenceBiomoleculeLink {
  moleculeId: string;
  nameFr: string;
  role: string;
  category: string;
}

export const REFERENCE_BIOMOLECULES: readonly ReferenceBiomoleculeLink[] = [
  { moleculeId: "glucose", nameFr: "D-Glucose (C₆H₁₂O₆)", role: "Glucide énergétique central (glycolyse, respiration cellulaire).", category: "Glucide" },
  { moleculeId: "glycine", nameFr: "Glycine (C₂H₅NO₂)", role: "Plus simple des 20 acides aminés protéinogènes (non chiral).", category: "Acide aminé" },
  { moleculeId: "acide-ascorbique", nameFr: "Acide L-ascorbique (Vitamine C)", role: "Cofacteur enzymatique et antioxydant hydrosoluble.", category: "Cofacteur" },
  { moleculeId: "cholesterol", nameFr: "Cholestérol (C₂₇H₄₆O)", role: "Lipide membranaire régulateur de fluidité des membranes animales.", category: "Lipide" },
  { moleculeId: "uree", nameFr: "Urée (CH₄N₂O)", role: "Produit final du métabolisme azoté chez les mammifères.", category: "Métabolite" },
];
