import { serializeSdfV2000 } from "@nexus-lab/chemistry";
import type { CellModelId, CellModelSpec } from "./types";

export const CELL_MODELS: readonly CellModelSpec[] = [
  {
    id: "eukaryote-animal",
    title: "Cellule eucaryote animale (schéma général)",
    subtitle:
      "Organisation compartimentée sans paroi cellulosique ni chloroplastes : membrane, noyau, réticulum, Golgi, mitochondries, lysosomes et cytosquelette.",
    scaleNote: "Diamètre typique indicatif : 10–30 µm (représentation schématique non à l'échelle).",
    dimensionsNote: "Diamètre 10–30 µm (10 à 30 millièmes de millimètre) ; volume ~0,5 à 15 pL.",
    sizeComparisonFr: "Environ 1 000 fois plus petit qu'un grain de sel fin ; 10 000 côte à côte tiendraient dans un millimètre.",
    guidedTour: ["membrane", "nucleus", "er", "golgi", "mitochondria", "lysosome", "ribosome", "cytoskeleton"],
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
      {
        id: "membrane",
        name: "Membrane plasmique",
        role: "Bicouche phospholipidique asymétrique (feuillet externe enrichi en glycolipides) qui contrôle les échanges et porte les récepteurs de surface.",
        abstractionNote: "Épaisseur très exagérée : ~4–5 nm de bicouche + glycocalyx, jamais visible à cette échelle.",
        x: 180, y: 24, color: "#35e0ff", shape: "wall", order: 1, sector: "membrane",
        realSizeNote: "Épaisseur ≈ 7–10 nm, soit ~3 000 fois moins que le diamètre cellulaire.",
        functions: [
          "Barrière sélective (perméabilité lipidique + transporteurs)",
          "Réception de signaux (récepteurs, antigènes HLA)",
          "Adhérence et reconnaissance cellule-cellule",
        ],
        partners: ["er", "golgi", "cytoskeleton"],
      },
      {
        id: "nucleus",
        name: "Noyau & nucléole",
        role: "Compartiment de l'ADN génomique linéaire : réplication, transcription, maturation initiale des ARN ; le nucléole assemble les sous-unités ribosomiques.",
        abstractionNote: "Enveloppe nucléaire, pores et hétérochromatine stylisés ; le nucléole est une tache unique.",
        x: 175, y: 120, color: "#9b7bff", shape: "circle", order: 2, sector: "noyau",
        realSizeNote: "Diamètre ≈ 5–10 µm, soit environ un tiers du diamètre cellulaire.",
        functions: [
          "Réplication de l'ADN avant division",
          "Transcription en ARN messager, ribosomique et de transfert",
          "Assemblage partiel des ribosomes (nucléole)",
        ],
        partners: ["er", "ribosome", "membrane"],
      },
      {
        id: "er",
        name: "Réticulum endoplasmique",
        role: "Réseau membranaire continu avec l'enveloppe nucléaire : RER (synthèse des protéines sécrétées et membranaires), REL (lipides, détoxification, stockage du calcium).",
        abstractionNote: "Représenté comme deux réseaux simplifiés ; les ribosomes du RER ne sont pas dessinés un par un.",
        x: 112, y: 120, color: "#58b7ff", shape: "reticulum", order: 3, sector: "cytosol",
        realSizeNote: "Le réseau peut occuper plus de 10 % du volume cellulaire.",
        functions: [
          "Traduction des protéines destinées à la sécrétion",
          "Synthèse des phospholipides et du cholestérol",
          "Contrôle qualité du repliement protéique",
        ],
        partners: ["nucleus", "golgi", "ribosome"],
      },
      {
        id: "golgi",
        name: "Appareil de Golgi",
        role: "Empilement de saccules polarisées (face cis vers le RE, face trans vers la membrane) : glycosylation, tri et adressage vésiculaire.",
        abstractionNote: "Quatre saccules seulement ; le nombre réel varie selon le type cellulaire.",
        x: 245, y: 132, color: "#ffb454", shape: "stack", order: 4, sector: "cytosol",
        realSizeNote: "Empilement de ~1–2 µm de large.",
        functions: [
          "Maturation des N- et O-glycoprotéines",
          "Tri des protéines vers lysosomes, membrane ou sécrétion",
          "Synthèse de certains polysaccharides",
        ],
        partners: ["er", "lysosome", "membrane"],
      },
      {
        id: "mitochondria",
        name: "Mitochondrie",
        role: "Double membrane avec crêtes : phosphorylation oxydative, cycle de Krebs, β-oxydation ; possède son propre ADN circulaire.",
        abstractionNote: "Crêtes stylisées, matrice non détaillée ; le nombre réel varie de quelques dizaines à plusieurs milliers.",
        x: 115, y: 185, color: "#ff7a66", shape: "capsule", order: 5, sector: "endosymbiote",
        realSizeNote: "Longueur ≈ 0,5–2 µm ; issue d'une endosymbiose bactérienne ancienne.",
        functions: [
          "Production d'ATP via la chaîne respiratoire",
          "Cycle de Krebs et β-oxydation des acides gras",
          "Régulation de l'apoptose (perméabilité membranaire)",
        ],
        partners: ["cytoskeleton", "er"],
      },
      {
        id: "ribosome",
        name: "Ribosomes cytosoliques",
        role: "Complexes ribonucléoprotéiques 80S (60S + 40S) assurant la traduction des ARNm en chaînes polypeptidiques.",
        abstractionNote: "Quelques points seulement : une cellule en contient des millions.",
        x: 248, y: 78, color: "#4de39c", shape: "star", order: 6, sector: "cytosol",
        realSizeNote: "Diamètre ≈ 25–30 nm, invisible en microscopie optique.",
        functions: ["Traduction de l'ARNm en protéines", "Couplage avec le RER pour les protéines sécrétées"],
        partners: ["er", "nucleus"],
      },
      {
        id: "lysosome",
        name: "Lysosome",
        role: "Vésicule acide (pH ≈ 4,5–5) contenant des hydrolases : digestion intracellulaire et recyclage des constituants.",
        abstractionNote: "Une seule vésicule représentée ; le nombre et la taille varient fortement.",
        x: 262, y: 190, color: "#ff5d6c", shape: "circle", order: 7, sector: "cytosol",
        realSizeNote: "Diamètre ≈ 0,1–1,2 µm.",
        functions: ["Dégradation des macromolécules", "Autophagie et recyclage cellulaire"],
        partners: ["golgi"],
      },
      {
        id: "cytoskeleton",
        name: "Cytosquelette",
        role: "Réseau dynamique de microtubules (25 nm), filaments d'actine (7 nm) et filaments intermédiaires : forme, transport et division.",
        abstractionNote: "Quelques fibres seulement ; le réseau réel est dense et constamment remanié.",
        x: 180, y: 205, color: "#9fb3d1", shape: "chain", order: 8, sector: "cytosol",
        realSizeNote: "Fibres de 7 à 25 nm de diamètre, sur des dizaines de micromètres de long.",
        functions: ["Maintien de la forme et polarité cellulaire", "Transport vésiculaire et mitose"],
        partners: ["membrane", "mitochondria"],
      },
    ],
  },
  {
    id: "eukaryote-plant",
    title: "Cellule eucaryote végétale (schéma général)",
    subtitle: "Compartimentation eucaryote complétée par la paroi pectocellulosique, la grande vacuole et les chloroplastes.",
    scaleNote: "Diamètre typique indicatif : 20–100 µm (hors échelle réelle).",
    dimensionsNote: "Diamètre 20–100 µm ; la vacuole centrale peut représenter 80 % du volume.",
    sizeComparisonFr: "Deux à trois fois plus grande qu'une cellule animale type ; visible au faible grossissement optique.",
    guidedTour: ["wall", "membrane-p", "vacuole", "chloroplast", "nucleus-p", "mitochondria-p", "er-p", "golgi-p", "ribosome-p"],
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
      {
        id: "wall",
        name: "Paroi pectocellulosique",
        role: "Enveloppe rigide de cellulose, hémicelluloses et pectines, collée à la lamelle moyenne : résiste à la pression de turgescence (0,3–1 MPa).",
        abstractionNote: "Cadre polygonal idéalisé, alors que la paroi réelle est un assemblage de microfibrilles.",
        x: 180, y: 20, color: "#4de39c", shape: "wall", order: 1, sector: "paroi",
        realSizeNote: "Épaisseur ≈ 0,1–1 µm ; les plasmodesmes la traversent.",
        functions: ["Soutien mécanique et forme cellulaire", "Barrière contre les pathogènes (avec les pectines)", "Échanges contrôlés via les plasmodesmes"],
        partners: ["membrane-p", "vacuole"],
      },
      {
        id: "membrane-p",
        name: "Membrane plasmique",
        role: "Bicouche lipidique avec protéines de transport, séparée de la paroi par un espace périplasmique très fin.",
        abstractionNote: "Confondue visuellement avec la paroi dans le schéma d'ensemble.",
        x: 180, y: 30, color: "#7fd4ff", shape: "oval", order: 2, sector: "membrane",
        realSizeNote: "≈ 7–10 nm d'épaisseur.",
        functions: ["Transport sélectif (aquaporines, pompes)", "Réception hormonale"],
        partners: ["wall", "vacuole"],
      },
      {
        id: "vacuole",
        name: "Vacuole centrale",
        role: "Réservoir d'eau, d'ions, de pigments et de métabolites secondaires ; responsable de la turgescence et du pH vacuolaire acide.",
        abstractionNote: "Une seule grande vacuole, alors qu'une cellule jeune en possède plusieurs petites.",
        x: 205, y: 125, color: "#35e0ff", shape: "oval", order: 3, sector: "cytosol",
        realSizeNote: "Jusqu'à ~80 % du volume cellulaire ; diamètre de plusieurs dizaines de µm.",
        functions: ["Turgescence et croissance par élongation", "Stockage d'ions, de sucres et de pigments", "Dégradation (rôle lysosomal)"],
        partners: ["wall", "membrane-p", "chloroplast"],
      },
      {
        id: "nucleus-p",
        name: "Noyau",
        role: "Information génétique nucléaire ; enveloppe percée de pores, souvent repoussée en périphérie par la vacuole.",
        abstractionNote: "Position périphérique schématique ; la chromatine n'est pas dessinée.",
        x: 102, y: 90, color: "#9b7bff", shape: "circle", order: 4, sector: "noyau",
        realSizeNote: "Diamètre ≈ 5–10 µm.",
        functions: ["Transcription et réplication de l'ADN", "Régulation de l'expression génique"],
        partners: ["er-p", "ribosome-p"],
      },
      {
        id: "chloroplast",
        name: "Chloroplaste",
        role: "Plaste photosynthétique à double membrane : thylakoïdes (phase claire) et stroma (cycle de Calvin) ; possède son propre ADN.",
        abstractionNote: "Thylakoïdes non dessinés ; les chloroplastes sont souvent plus de 50 par cellule.",
        x: 105, y: 175, color: "#2fd182", shape: "capsule", order: 5, sector: "endosymbiote",
        realSizeNote: "≈ 3–10 µm de long ; jusqu'à 100 chloroplastes par cellule photosynthétique.",
        functions: ["Photosynthèse oxygénique (CO₂ + H₂O → glucides + O₂)", "Synthèse d'acides gras et de certains acides aminés"],
        partners: ["mitochondria-p", "vacuole"],
      },
      {
        id: "mitochondria-p",
        name: "Mitochondrie",
        role: "Respiration aérobie et cycle de Krebs, présents même chez la cellule végétale (fonctionnement de jour comme de nuit).",
        abstractionNote: "Représentation simplifiée, sans crêtes détaillées.",
        x: 256, y: 182, color: "#ff7a66", shape: "capsule", order: 6, sector: "endosymbiote",
        realSizeNote: "≈ 0,5–2 µm.",
        functions: ["Production d'ATP", "Régulation de la mort cellulaire programmée"],
        partners: ["chloroplast"],
      },
      {
        id: "er-p",
        name: "Réticulum endoplasmique",
        role: "Réseau de membranes et de vésicules (phytoplasmodes), continu avec l'enveloppe nucléaire ; synthèse lipidique et protéique.",
        abstractionNote: "Un seul réseau stylisé.",
        x: 240, y: 95, color: "#58b7ff", shape: "reticulum", order: 7, sector: "cytosol",
        realSizeNote: "Occupe une part notable du cytoplasme.",
        functions: ["Synthèse des protéines membranaires", "Échanges via les plasmodesmes"],
        partners: ["nucleus-p", "golgi-p"],
      },
      {
        id: "golgi-p",
        name: "Appareil de Golgi (dictyosomes)",
        role: "Chez la plante, il existe de nombreux dictyosomes dispersés : glycosylation des protéines et synthèse des polysaccharides pariétaux.",
        abstractionNote: "Un seul empilement représenté.",
        x: 150, y: 205, color: "#ffb454", shape: "stack", order: 8, sector: "cytosol",
        realSizeNote: "Empilements de ~1 µm.",
        functions: ["Glycosylation", "Synthèse des hémicelluloses et pectines pariétales"],
        partners: ["er-p", "wall"],
      },
      {
        id: "ribosome-p",
        name: "Ribosomes",
        role: "Traduction cytosolique et au contact du RE ; structure 80S comme chez l'animal.",
        abstractionNote: "Quelques points symboliques.",
        x: 210, y: 62, color: "#4de39c", shape: "star", order: 9, sector: "cytosol",
        realSizeNote: "≈ 25–30 nm.",
        functions: ["Traduction des ARNm"],
        partners: ["nucleus-p"],
      },
    ],
  },
  {
    id: "prokaryote",
    title: "Cellule procaryote bactérienne (modèle abstrait)",
    subtitle: "Cellule dépourvue de noyau délimité par une enveloppe : ADN circulaire condensé dans le nucléoïde.",
    scaleNote: "Longueur typique indicative : 0,5–5 µm (modèle scolaire abstrait).",
    dimensionsNote: "Longueur 0,5–5 µm ; chromosome circulaire unique, ribosomes 70S, pas d'organite membranaire.",
    sizeComparisonFr: "Cent fois plus petite qu'une cellule végétale ; à la limite du pouvoir séparateur du microscope optique.",
    guidedTour: ["envelope", "nucleoid", "ribosome-b", "plasmid", "flagellum", "fimbriae"],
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
      {
        id: "envelope",
        name: "Enveloppe & paroi",
        role: "Membrane plasmique + paroi de peptidoglycane (épaisseur variable) : maintien de la forme, gradient de protons et synthèse d'ATP membranaire.",
        abstractionNote: "Une seule couche de peptidoglycane stylisée ; la distinction Gram+/Gram− n'est pas représentée.",
        x: 180, y: 38, color: "#ffb454", shape: "wall", order: 1, sector: "membrane",
        realSizeNote: "Paroi de 10 à 80 nm d'épaisseur selon l'espèce modèle.",
        functions: ["Maintien de la forme et de la pression interne", "Source du gradient de protons (ATP synthase)", "Échanges et perméabilité sélective"],
        partners: ["nucleoid", "ribosome-b"],
      },
      {
        id: "nucleoid",
        name: "Nucléoïde",
        role: "Région cytoplasmique où le chromosome circulaire unique est condensé, sans enveloppe nucléaire : transcription et traduction sont couplées spatialement.",
        abstractionNote: "Boucle stylisée ne représentant qu'une petite fraction du génome.",
        x: 175, y: 120, color: "#9b7bff", shape: "chain", order: 2, sector: "noyau",
        realSizeNote: "Génome circulaire de 0,5 à 10 Mpb selon l'espèce modèle.",
        functions: ["Support de l'information génétique", "Transcription couplée à la traduction"],
        partners: ["ribosome-b", "envelope"],
      },
      {
        id: "ribosome-b",
        name: "Ribosomes 70S",
        role: "Ribosomes 50S + 30S, cibles classiques de certains antibiotiques (hors périmètre : aucune indication n'est donnée ici).",
        abstractionNote: "Points schématiques, très minoritaires par rapport au nombre réel.",
        x: 112, y: 118, color: "#4de39c", shape: "star", order: 3, sector: "cytosol",
        realSizeNote: "≈ 20 nm ; plusieurs dizaines de milliers par cellule.",
        functions: ["Traduction des protéines"],
        partners: ["nucleoid"],
      },
      {
        id: "plasmid",
        name: "Plasmides (mention schématique)",
        role: "Petits ADN circulaires extra-chromosomiques parfois présents ; leur étude détaillée et toute manipulation sont exclues du module.",
        abstractionNote: "Aucune séquence, aucun gène de résistance, aucun protocole n'est fourni.",
        x: 232, y: 150, color: "#c8b8ff", shape: "circle", order: 4, sector: "cytosol",
        realSizeNote: "Quelques kpb ; présents ou absents selon l'espèce modèle.",
        functions: ["Information génétique accessoire (notion générale uniquement)"],
        partners: ["nucleoid"],
      },
      {
        id: "flagellum",
        name: "Flagelle schématique",
        role: "Appendice rotatif (moteur membranaire) permettant la nage chez certaines bactéries modèles.",
        abstractionNote: "Courbe sinusoïdale illustrative ; le moteur moléculaire n'est pas détaillé.",
        x: 300, y: 120, color: "#35e0ff", shape: "elongated", order: 5, sector: "membrane",
        realSizeNote: "Longueur ≈ 5–10 µm pour un diamètre de ~20 nm.",
        functions: ["Motilité en milieu liquide", "Chimiotactisme (notion générale)"],
        partners: ["envelope"],
      },
      {
        id: "fimbriae",
        name: "Pili / fimbriae (schéma)",
        role: "Structures d'adhérence et, pour certains pili, d'échange de matériel génétique entre bactéries — mécanisme seulement nommé, jamais décrit.",
        abstractionNote: "Traits courts autour de l'enveloppe.",
        x: 78, y: 160, color: "#8fb0cc", shape: "elongated", order: 6, sector: "membrane",
        realSizeNote: "Quelques centaines de nanomètres à quelques micromètres.",
        functions: ["Adhérence aux surfaces (notion générale)"],
        partners: ["envelope"],
      },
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
