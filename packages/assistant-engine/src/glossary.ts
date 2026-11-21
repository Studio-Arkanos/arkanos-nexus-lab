import type { GlossaryEntry, QuizQuestion, ReportDraftInput } from "./types.ts";

export const SCIENTIFIC_GLOSSARY: readonly GlossaryEntry[] = [
  {
    id: "molar-mass",
    term: "Masse molaire et composition massique",
    aliases: ["masse molaire", "composition massique", "g/mol", "mole", "iupac", "nexus-mass"],
    category: "molecules",
    symbolOrFormula: "M = Σ nᵢ · Aᵢ",
    unit: "g/mol (%)",
    levels: {
      discovery:
        "La masse molaire indique la masse d'une mole de particules (environ 6,022 × 10²³ entités). On la calcule en additionnant les masses atomiques de chaque atome de la formule.",
      lycee:
        "M = Σ nᵢ·Aᵢ exprimée en g·mol⁻¹. La fraction massique d'un élément i vaut wᵢ = (nᵢ·Aᵢ) / M. NEXUS LAB utilise les masses atomiques conventionnelles IUPAC fournies par PubChem (L1, 3 décimales).",
      superieur:
        "Masse molaire moyenne pondérée par les abondances isotopiques terrestres naturelles (CIAAW/IUPAC), distincte de la masse exacte monoisotopique (calculée en L2 par RDKit avec l'isotope le plus abondant). Les éléments superlourds sans abondance naturelle reçoivent un avertissement explicite.",
    },
    limits:
      "Le calculateur L1 ignore la charge électrique globale (négligeable à la précision 10⁻³ g/mol) et refuse toute estimation lorsqu'une masse atomique standard manque.",
    source: "IUPAC CIAAW / PubChem — moteur nexus-mass 1.1.0 (L1)",
    route: "/molecules",
  },
  {
    id: "exact-mass",
    term: "Masse exacte monoisotopique",
    aliases: ["masse exacte", "monoisotopique", "spectrometrie", "rdkit", "tpsA", "clogp"],
    category: "molecules",
    symbolOrFormula: "CalcExactMolWt",
    unit: "Da (u)",
    levels: {
      discovery:
        "Contrairement à la masse molaire moyenne, la masse exacte mesure la masse précise de la molécule composée uniquement des variantes (isotopes) les plus courantes de chaque atome.",
      lycee:
        "Utile en spectrométrie de masse haute résolution. Exemple : pour l'éthanol C₂H₆O, la masse exacte (46,0419 Da) diffère légèrement de la masse molaire moyenne (46,069 g/mol).",
      superieur:
        "Calculée au niveau L2 via RDKit MinimalLib (`CalcExactMolWt`) sur l'isotope majoritaire (¹²C = 12,0000 Da exact par définition, ¹H = 1,007825 Da, ¹⁶O = 15,994915 Da).",
    },
    limits: "Ne modélise pas les enveloppes isotopiques complètes ni la fragmentation en spectrométrie MS/MS.",
    source: "RDKit MinimalLib @rdkit/rdkit 2026.9.2 — Molecule Studio (L2)",
    route: "/molecules/atelier",
  },
  {
    id: "stereochemistry-cip",
    term: "Stéréochimie CIP — Centres (R)/(S) et doubles liaisons (E)/(Z)",
    aliases: ["stereochimie", "chiral", "chiralite", "cip", "r/s", "e/z", "enantiomere", "lactique"],
    category: "molecules",
    levels: {
      discovery:
        "Certaines molécules existent en deux formes « miroir » non superposables, comme la main gauche et la main droite : on parle de chiralité. Les lettres (R) et (S) permettent de les nommer sans ambiguïté.",
      lycee:
        "Les règles de Cahn-Ingold-Prelog (CIP) classent les 4 substituants d'un carbone asymétrique par numéro atomique décroissant pour attribuer (R) ou (S), et les substituants d'une double liaison C=C pour attribuer (E) ou (Z).",
      superieur:
        "Déterminée topologiquement à partir des descripteurs de parité tétraédrique SMILES/MOL V2000–V3000 via l'algorithme CIP de RDKit (L2). Nécessite des liaisons coin/hachures ou des stéréodescripteurs explicites.",
    },
    limits: "Si les liaisons 2D ou SMILES ne précisent pas d'orientation stéréochimique, aucun centre n'est deviné.",
    source: "Cahn-Ingold-Prelog (IUPAC) / RDKit MinimalLib (L2)",
    route: "/molecules/atelier",
  },
  {
    id: "electron-shells",
    term: "Configuration électronique et modèle de Bohr pédagogique",
    aliases: ["bohr", "couche electronique", "configuration", "orbitale", "electronegativite", "valence"],
    category: "atomes",
    symbolOrFormula: "1s² 2s² 2p⁶ …",
    levels: {
      discovery:
        "Autour du noyau de l'atome, les électrons sont organisés par niveaux d'énergie appelés couches. Le schéma en cercles concentriques de Bohr aide à compter les électrons sur la couche externe.",
      lycee:
        "Les électrons de valence (dernière couche) gouvernent l'essentiel des liaisons chimiques et expliquent l'organisation en colonnes (groupes) du tableau périodique.",
      superieur:
        "La représentation plane en couches (K, L, M…) est strictement illustrative (niveau L0). En mécanique quantique, les électrons occupent des orbitales s, p, d, f décrites par les 4 nombres quantiques.",
    },
    limits:
      "Le modèle plan de Bohr ne représente ni la forme réelle des orbitales atomiques, ni les interférences quantiques, ni les effets relativistes des éléments lourds.",
    source: "PubChem Periodictable + déduction algorithmique L0 (`electrons.ts`)",
    route: "/elements",
  },
  {
    id: "equation-balancing",
    term: "Équilibrage stœchiométrique vs faisabilité chimique",
    aliases: ["equilibrer", "equation", "stoechiometrie", "bigint", "conservation", "thermodynamique", "faisabilite"],
    category: "reactions",
    symbolOrFormula: "A·x = 0 (Q exact)",
    levels: {
      discovery:
        "Équilibrer une équation chimique consiste à vérifier qu'on retrouve exactement le même nombre de chaque atome avant et après la flèche : rien ne se perd, rien ne se crée.",
      lycee:
        "En solution ionique, on vérifie en plus que la charge électrique totale est conservée des deux côtés. L'avancement ξ permet ensuite de relier les quantités de matière théoriques.",
      superieur:
        "Le moteur `equation-balancer` résout le noyau homogène Ax = 0 par élimination de Gauss-Jordan rationnelle exacte en entiers arbitraires `BigInt`, garantissant l'absence d'erreur d'arrondi flottant et rejetant les systèmes sous-déterminés (nullité ≠ 1).",
    },
    limits:
      "Avertissement fondamental : équilibrer une équation est purement mathématique ; cela ne prouve ni que la réaction est thermodynamiquement favorable (ΔG° < 0) ni qu'elle est cinétiquement observable.",
    source: "Moteur equation-balancer 1.0.0 (L1) — Web Worker",
    route: "/simulations",
  },
  {
    id: "ph-model",
    term: "pH aqueux en modèle pédagogique à 25 °C",
    aliases: ["ph", "acide", "base", "h3o+", "dilution", "henderson"],
    category: "reactions",
    symbolOrFormula: "pH ≈ −log₁₀([H₃O⁺] / c°)",
    unit: "sans unité (0–14 à 25 °C)",
    levels: {
      discovery:
        "Le pH mesure le caractère acide (pH < 7), neutre (pH = 7 à 25 °C) ou basique (pH > 7) d'une solution aqueuse.",
      lycee:
        "Pour un acide fort dilué monoprotique idéal, [H₃O⁺] ≈ c (tant que c ≫ 10⁻⁷ mol/L) ; en incluant l'autoprotolyse de l'eau (Ke = 10⁻¹⁴ à 25 °C), pH reste borné vers 7 aux très hautes dilutions.",
      superieur:
        "L'approximation pH = −log₁₀(c) assimile activité a(H₃O⁺) et concentration molaire : elle diverge dès que la force ionique augmente ou hors de 25 °C (variation de Ke).",
    },
    limits: "Modèle idéal sans correction de Debye-Hückel ni dépendance en température.",
    source: "Moteur virtual-lab 1.0.0 (L3)",
    route: "/simulations",
  },
  {
    id: "crystal-apf",
    term: "Maille cristalline, compacité (APF) et règle de non-extrapolation",
    aliases: ["cristal", "maille", "compacite", "apf", "bravais", "cfc", "fcc", "bcc", "hcp", "diamant", "rocksalt", "densite"],
    category: "materiaux",
    symbolOrFormula: "APF = V_atomes / V_maille ; ρ = (Z·M)/(N_A·V_maille)",
    unit: "sans unité (APF) ; g/cm³ (ρ)",
    levels: {
      discovery:
        "Dans un cristal, les atomes s'empilent régulièrement comme des billes dans une boîte appelée maille. La compacité indique la part d'espace occupée par les billes.",
      lycee:
        "Une structure cubique à faces centrées (CFC : cuivre, aluminium, or) atteint la compacité maximale de sphères dures identiques (~74,05 %). En connaissant la maille a et la masse molaire M, on calcule la densité théorique.",
      superieur:
        "Calcul exact (L2) en sphères dures pour CS (0,5236), CC (0,6802), CFC/HC idéal (0,7405), Diamant (0,3401) et Halite avec constante d'Avogadro SI 2019 (6,02214076×10²³ mol⁻¹).",
    },
    limits:
      "Règle absolue de NEXUS LAB : une maille idéale seule ne permet jamais de calculer le module d'Young, la dureté Vickers, la ténacité ni la conductivité d'un matériau réel (qui dépendent des joints de grains, dislocations et défauts).",
    source: "CODATA 2022 / COD — crystal-lattice-solver 1.0.0 (L2)",
    route: "/materiaux",
  },
  {
    id: "michaelis-menten",
    term: "Cinétique enzymatique de Michaelis-Menten",
    aliases: ["enzyme", "michaelis", "menten", "km", "vmax", "inhibition", "substrat", "biolab"],
    category: "biolab",
    symbolOrFormula: "v = Vmax · [S] / (Km_app + [S])",
    unit: "µmol·min⁻¹ (v), mmol·L⁻¹ ([S], Km)",
    levels: {
      discovery:
        "Une enzyme accélère une réaction biochimique, mais sa vitesse finit par plafonner quand toutes les enzymes sont déjà occupées par le substrat : c'est la saturation.",
      lycee:
        "À [S] = Km (en l'absence d'inhibiteur), la vitesse atteint exactement Vmax / 2. Un inhibiteur compétitif augmente le Km apparent sans changer le plafond Vmax.",
      superieur:
        "Dérivée sous l'hypothèse d'état quasi-stationnaire ([S] ≫ [E]total), sans déplétion de substrat ni coopérativité allostérique (modèle de Hill).",
    },
    limits: "Modèle mathématique abstrait (L3) sans enzyme ni pathologie spécifique et sans usage pharmacologique.",
    source: "BioLab — biolab-simulator 1.0.0 (L3)",
    route: "/biolab",
  },
  {
    id: "membrane-osmosis",
    term: "Osmose membranaire et loi de van 't Hoff",
    aliases: ["osmose", "pression osmotique", "van t hoff", "membrane", "turgescence", "osmolarite"],
    category: "biolab",
    symbolOrFormula: "Π = i · c · R · T",
    unit: "kPa (Π), osmol·L⁻¹",
    levels: {
      discovery:
        "L'eau traverse une membrane semi-perméable du milieu le moins concentré en solutés vers le milieu le plus concentré, jusqu'à équilibrer les concentrations ou la pression.",
      lycee:
        "En milieu hypotonique une cellule gonfle, en milieu isotonique son volume reste stable, en milieu hypertonique elle se rétracte.",
      superieur:
        "Pression osmotique idéale de van 't Hoff Π = Δc_osm · R · T (avec R = 8,314462618 J·mol⁻¹·K⁻¹), valide uniquement aux solutions diluées avec membrane parfaitement imperméable au soluté (σ = 1).",
    },
    limits: "Modèle idéal (L3) excluant les coefficients osmotiques réels, canaux ioniques actifs et tout conseil médical/perfusion.",
    source: "BioLab — biolab-simulator 1.0.0 (L3)",
    route: "/biolab",
  },
  {
    id: "central-dogma",
    term: "Transcription et traduction génétique (code génétique standard)",
    aliases: ["adn", "arn", "arnm", "codon", "transcription", "traduction", "proteine", "code genetique", "ribosome"],
    category: "biolab",
    symbolOrFormula: "ADN 5'→3' → ARNm (T→U) → Peptide",
    levels: {
      discovery:
        "Le texte de l'ADN est d'abord copié en ARN messager (où T devient U), puis lu par groupes de 3 lettres (codons) pour assembler une chaîne d'acides aminés.",
      lycee:
        "Le code génétique standard associe 64 codons à 20 acides aminés et 3 codons STOP (UAA, UAG, UGA). Le codon AUG initie généralement la traduction avec la méthionine.",
      superieur:
        "Table standard NCBI (`transl_table=1`) appliquée de manière déterministe sur une séquence brin codant `A/T/G/C` bornée (≤ 90 nt) sans introns, épissage alternatif ni repliement 3D.",
    },
    limits: "Aucune procédure de laboratoire, aucun clonage ni ingénierie génétique ; borné strictement aux exercices scolaires.",
    source: "NCBI transl_table=1 — BioLab biolab-simulator 1.0.0 (L3)",
    route: "/biolab",
  },
  {
    id: "photosynthesis-model",
    term: "Photosynthèse : rendement limité par la lumière ou le CO₂",
    aliases: ["photosynthese", "chlorophylle", "chloroplaste", "facteur limitant", "eclairement", "co2"],
    category: "biolab",
    symbolOrFormula: "produit de deux saturations michaéliennes × facteur thermique",
    unit: "rendement relatif 0–1",
    levels: {
      discovery:
        "Une plante verte fabrique de la matière organique en utilisant la lumière et le dioxyde de carbone de l'air. Si l'un des deux manque, la fabrication ralentit : c'est le facteur limitant.",
      lycee:
        "Le modèle combine deux lois de saturation (lumière, CO₂) et un optimum thermique : doubler la lumière ne sert à rien si le CO₂ est déjà limitant, et inversement.",
      superieur:
        "Le moteur BioLab (`photogenesis-v1` du modèle `photosynthesis`) multiplie deux saturations michaéliennes indépendantes puis applique une cloche thermique (optimum 25 °C) ; le facteur limitant est nommé explicitement dans les métriques et le schéma calculé.",
    },
    limits: "Modèle cinétique borné et abstrait : aucune production agricole, aucun rendement énergétique réel, aucune consigne de culture.",
    source: "Moteur biolab-simulator 1.1.0 (L3) — scénario photosynthesis",
    route: "/biolab",
  },
  {
    id: "titration",
    term: "Titrage acido-basique et équivalence",
    aliases: ["titrage", "burette", "equivalence", "point equivalent", "dosage"],
    category: "reactions",
    symbolOrFormula: "n(acide) = n(base) à l'équivalence (monoacide / monobase)",
    unit: "mL versés, unité pH",
    levels: {
      discovery:
        "On verse une solution d'un côté du bécher dans l'autre, jusqu'au moment où tout s'est neutralisé : ce moment s'appelle l'équivalence.",
      lycee:
        "À l'équivalence, les quantités de matière d'acide et de base sont dans les proportions des coefficients stœchiométriques. Pour un acide fort par une base forte, le saut de pH est brutal et vaut environ 7 au point d'équivalence.",
      superieur:
        "Le moteur `wetlab-simulator` calcule la courbe par électroneutralité exacte (bissection sur [H₃O⁺]) et repère l'équivalence par la dérivée maximale de la courbe (pente de pH la plus forte).",
    },
    limits: "Modèle idéal : activité = concentration, volumes additifs, 25 °C, sans CO₂ atmosphérique ni réaction secondaire.",
    source: "Moteur wetlab-simulator 1.1.0 (L1) — onglet Paillasse & titrages",
    route: "/labo",
  },
  {
    id: "atom-shells",
    term: "Atome qui se stabilise : stabilité électronique d'un ion",
    aliases: ["atome qui se stabilise", "stabilisation de l'atome", "stabilite electronique", "octet"],
    category: "atomes",
    symbolOrFormula: "configuration du gaz noble le plus proche",
    unit: "électrons",
    levels: {
      discovery:
        "Un atome devient plus stable lorsqu'il a le même nombre d'électrons que le gaz noble le plus proche : il en perd ou il en gagne quelques-uns.",
      lycee:
        "Les alcalins perdent un électron (Na → Na⁺), les halogènes en gagnent un (Cl + e⁻ → Cl⁻) ; la charge de l'ion se lit sur la colonne du tableau périodique.",
      superieur:
        "La règle de l'octet est une heuristique historique : elle prédit la valence principale des éléments des blocs s et p, mais reste inexacte pour les métaux de transition et les cas de hypervalence, qui relèvent des orbitales moléculaires.",
    },
    limits: "Heuristique pédagogique : aucune énergie de réaction, aucun calcul de structure électronique réelle.",
    source: "Jeu embarqué des 118 éléments — NEXUS LAB",
    route: "/elements",
  },
  {
    id: "ph-titration-coverage",
    term: "Acidité et basicité : acide fort, acide faible, tampon",
    aliases: ["acide fort", "acide faible", "tampon", "pka", "basicite", "alcalinite"],
    category: "reactions",
    symbolOrFormula: "pH = pKa + log₁₀(A⁻/AH)",
    unit: "unité pH",
    levels: {
      discovery:
        "Un acide fort se dissocie entièrement dans l'eau ; un acide faible ne se dissocie qu'en partie, ce qui rend son pH moins bas et crée un effet tampon.",
      lycee:
        "Pour un acide faible, le pH se calcule par Henderson-Hasselbalch ; à demi-neutralisation, pH = pKa. Un tampon résiste aux petits ajouts d'acide ou de base.",
      superieur:
        "Le moteur résout l'électroneutralité exacte sans approximation d'Henderson-Hasselbalch, ce qui donne le comportement correct près de l'équivalence et aux très hautes dilutions.",
    },
    limits: "Coefficients d'activité négligés, température fixée à 25 °C, aucune espèce autre que celles du catalogue.",
    source: "Moteur wetlab-simulator 1.1.0 (L1) — acid-base-neutrality-v1",
    route: "/labo",
  },
  {
    id: "model-levels",
    term: "Niveaux de confiance scientifique (L0 à L4) et statuts de provenance",
    aliases: ["niveau", "l0", "l1", "l2", "l3", "l4", "provenance", "statut", "fiabilite", "source"],
    category: "methode",
    levels: {
      discovery:
        "NEXUS LAB distingue toujours une image pédagogique d'un calcul exact ou d'une mesure de laboratoire : chaque nombre porte son étiquette d'origine.",
      lycee:
        "L0 = illustration/atlas ; L1 = calcul exact sur formules ou conservation ; L2 = moteur scientifique standard (RDKit, mailles cristallines) ; L3 = simulation numérique sur modèle simplifié ; L4 = interprétation/assistance.",
      superieur:
        "Tout résultat de moteur expose une enveloppe `CalculationMetadata` horodatée incluant nom/version du moteur, niveau L0–L4, hypothèses, limites, avertissements et empreinte SHA-256 canonique de l'entrée.",
    },
    limits: "Aucune étiquette ne remplace une validation expérimentale réelle.",
    source: "Cahier des charges NEXUS LAB §4 & §6 (`@nexus-lab/simulation-contracts`)",
    route: "/parametres",
  },
];

/**
 * Entrées du glossaire propres aux modules Labo / BioLab ajoutés en 0.10.0 : elles documentent
 * les compartiments modèles, les niveaux d'animation et la règle de sécurité des tests d'effet.
 */
export const LAB_GLOSSARY: readonly GlossaryEntry[] = [
  {
    id: "blood-compartments",
    term: "Compartiments sanguins modèles",
    aliases: [
      "globules rouges",
      "globule rouge",
      "erythrocytes",
      "plaquettes",
      "thrombocytes",
      "leucocytes",
      "globules blancs",
      "plasma",
      "sang",
      "hemolyse",
      "prelevement",
    ],
    category: "biolab",
    levels: {
      discovery:
        "Le sang est présenté comme un mélange : des globules rouges qui transportent l'oxygène, des plaquettes qui participent à la réparation, des globules blancs qui défendent l'organisme, et un liquide, le plasma.",
      lycee:
        "Le module « Sang & composantes » suit quatre compartiments : érythrocytes (indice base 100), thrombocytes (activation), leucocytes (mobilité relative) et plasma (pH, bicarbonates). Chaque indice est relatif : ce n'est pas une numération.",
      superieur:
        "Le modèle `blood-response-v1` calcule le pH plasmatique par Henderson–Hasselbalch (pKa′ 6,10 ; HCO₃⁻ 24 mmol/L ; pCO₂ 40 mmHg), applique une fragilisation osmotique en smoothstep autour de 290 mOsm/L (bande morte ±18 mOsm/L) et expose un indice de perturbation borné 0–100.",
    },
    limits:
      "Aucune numération cellulaire, aucune donnée de toxicité, aucune valeur clinique : les indices sont des illustrations mathématiques bornées, sans valeur diagnostique.",
    source: "Moteur wetlab-engine — blood-response-v1 (modèle pédagogique)",
    route: "/labo",
  },
  {
    id: "simulated-animation",
    term: "Animation simulée déterministe",
    aliases: ["animation", "anime", "chronologie", "image par image", "lecture animee", "scenario"],
    category: "methode",
    levels: {
      discovery:
        "Une animation ne sert pas à faire joli : elle montre, image par image, ce que le calcul a prévu. On peut mettre en pause et revenir en arrière.",
      lycee:
        "Les animations du Labo sont des fonctions du temps fixées à l'avance : même mélange, mêmes images. Aucun tirage aléatoire n'intervient, le curseur permet de parcourir la chronologie.",
      superieur:
        "Chaque chronologie (`wetlab-animation-v1`, `blood-timeline`, animation de maille, lecture atomique) est une suite finie de trames calculées à partir du même état d'entrée : f(0) = repos, monotonie garantie sur la trame d'intérêt, aucune source d'entropie.",
    },
    limits: "Une animation illustre un modèle : elle ne constitue ni une mesure, ni une prévision expérimentale.",
    source: "Charte NEXUS LAB — déterminisme et absence d'aléatoire",
    route: "/labo",
  },
  {
    id: "compound-effect",
    term: "Test d'effet d'un composé assemblé",
    aliases: [
      "compose",
      "compose personnalise",
      "atome par atome",
      "molecule par molecule",
      "zone de test",
      "effet sur organisme",
      "identite chimique",
    ],
    category: "molecules",
    levels: {
      discovery:
        "On peut construire une molécule atome par atome, puis observer ce que le modèle prévoit sur un organisme modèle : c'est un jeu de rôle scientifique, pas une expérience réelle.",
      lycee:
        "Le composé est décrit par sa formule brute, sa masse molaire et ses groupes fonctionnels (détectés par connectivité). Ces descripteurs alimentent deux modèles bornés : réponse d'un organisme modèle et réponse des compartiments sanguins.",
      superieur:
        "`compound-exposure-v1` normalise la composition (Hill), calcule la polarité (hétéroatomes / atomes lourds), la charge acide par Henderson–Hasselbalch (pKa 4,76) et le facteur de van 't Hoff, puis alimente `organism-response-v1` et `blood-response-v1`. Aucune donnée pharmacologique n'entre dans la chaîne.",
    },
    limits:
      "Aucune donnée de toxicité, aucune dose létale, aucune posologie, aucune indication thérapeutique : les noms de médicaments ne sont utilisés que comme identités chimiques publiques.",
    source: "Moteur wetlab-engine — compound-exposure-v1",
    route: "/labo",
  },
];

export const SCIENTIFIC_GLOSSARY_ALL: readonly GlossaryEntry[] = [...SCIENTIFIC_GLOSSARY, ...LAB_GLOSSARY];

export const QUIZ_BANK: readonly QuizQuestion[] = [
  {
    id: "q-mass-water",
    domain: "molecules",
    level: "discovery",
    prompt: "Quelle grandeur permet de convertir directement une quantité de matière (mol) en masse (g) ?",
    choices: [
      "La masse volumique uniquement",
      "La masse molaire (en g/mol)",
      "Le numéro atomique",
      "Le facteur de compacité",
    ],
    correctIndex: 1,
    explanation: "La relation fondamentale est m = n × M, où M est la masse molaire en g·mol⁻¹.",
    citation: { label: "Moteur nexus-mass", source: "IUPAC / PubChem", status: "calculé", route: "/molecules" },
  },
  {
    id: "q-eq-thermo",
    domain: "reactions",
    level: "lycee",
    prompt: "Si une équation chimique est mathématiquement équilibrée en atomes et en charges, que peut-on affirmer ?",
    choices: [
      "La réaction est spontanée et totale à température ambiante",
      "La réaction est rapide et exothermique",
      "Uniquement que la conservation des éléments et de la charge est respectée",
      "Qu'un protocole sûr de synthèse est validé",
    ],
    correctIndex: 2,
    explanation:
      "L'équilibrage stœchiométrique est purement algébrique : la faisabilité réelle dépend de la thermodynamique (ΔG°) et de la cinétique.",
    citation: { label: "Équilibreur BigInt", source: "equation-balancer 1.0.0", status: "calculé", route: "/simulations" },
  },
  {
    id: "q-crystal-nonextrap",
    domain: "materiaux",
    level: "lycee",
    prompt: "Quelle propriété NE PEUT PAS être déduite directement d'une seule maille cristalline idéale ?",
    choices: [
      "Le volume géométrique de la maille",
      "La coordinence des plus proches voisins",
      "Le facteur de compacité APF",
      "La dureté Vickers ou le module d'Young réel d'une pièce industrielle",
    ],
    correctIndex: 3,
    explanation:
      "Les propriétés macroscopiques réelles dépendent des défauts cristallins, joints de grains et traitements thermomécaniques ; NEXUS LAB interdit toute extrapolation depuis la maille seule.",
    citation: { label: "Règle Materials Lab", source: "crystal-lattice-solver 1.0.0", status: "base de données", route: "/materiaux" },
  },
  {
    id: "q-crystal-apf",
    domain: "materiaux",
    level: "superieur",
    prompt: "Quelle est la compacité (APF) d'une structure cubique à faces centrées (CFC) en modèle de sphères dures identiques ?",
    choices: ["0,5236 (52,4 %)", "0,6802 (68,0 %)", "0,7405 (74,05 %)", "0,3401 (34,0 %)"],
    correctIndex: 2,
    explanation: "L'empilement CFC (comme Cu ou Al) atteint la compacité maximale π/(3√2) ≈ 0,74048.",
    citation: { label: "Solveur cristallographique L2", source: "crystal-lattice-solver 1.0.0", status: "calculé", route: "/materiaux" },
  },
  {
    id: "q-bio-mm",
    domain: "biolab",
    level: "lycee",
    prompt: "Dans le modèle de Michaelis-Menten sans inhibiteur, quelle est la vitesse initiale lorsque [S] = Km ?",
    choices: ["0", "Vmax / 4", "Vmax / 2", "Vmax"],
    correctIndex: 2,
    explanation: "En remplaçant [S] par Km dans v = Vmax·[S]/(Km + [S]), on obtient v = Vmax·Km / (2·Km) = Vmax / 2.",
    citation: { label: "BioLab Simulateur L3", source: "biolab-simulator 1.0.0", status: "modèle pédagogique", route: "/biolab" },
  },
  {
    id: "q-bio-dna",
    domain: "biolab",
    level: "discovery",
    prompt: "Quelle base remplace la thymine (T) de l'ADN dans l'ARN messager lors de la transcription ?",
    choices: ["La cytosine (C)", "L'uracile (U)", "La guanine (G)", "L'adénine (A)"],
    correctIndex: 1,
    explanation: "Dans l'ARN, l'uracile (U) remplace la thymine (T) ; exemple : un codon ADN ATG devient AUG sur l'ARNm.",
    citation: { label: "Code génétique standard", source: "NCBI transl_table=1", status: "modèle pédagogique", route: "/biolab" },
  },
  {
    id: "q-rdkit-inchi",
    domain: "molecules",
    level: "superieur",
    prompt: "Quelle limite explicite porte le moteur L2 `rdkit-js` dans Molecule Studio (0.8.0) ?",
    choices: [
      "Il ne calcule ni la masse exacte ni le TPSA",
      "Il produit des InChI en sortie mais ne parse pas les entrées `InChI=...` ni ne génère de conformère 3D ETKDG",
      "Il ne lit que les fichiers MOL V2000 et refuse V3000",
      "Il exécute tous les calculs sur un serveur payant distant",
    ],
    correctIndex: 1,
    explanation:
      "RDKit MinimalLib embarqué en Web Worker accepte SMILES et MOL/SDF (V2000 & V3000), génère InChI/InChIKey et les coordonnées 2D, mais ne contient ni parseur InChI entrant ni générateur 3D ETKDG.",
    citation: { label: "Molecule Studio L2", source: "rdkit-js 1.0.0", status: "calculé", route: "/molecules/atelier" },
  },
  {
    id: "q-provenance",
    domain: "methode",
    level: "discovery",
    prompt: "Que fait NEXUS LAB lorsqu'une donnée manque dans une base publique (ex. fusion du diamant à 1 atm) ?",
    choices: [
      "Il l'estime par une moyenne des voisins",
      "Il invente une valeur plausible pour remplir le tableau",
      "Il affiche explicitement « donnée indisponible » (ou conserve null) avec la remarque appropriée",
      "Il supprime toute la fiche correspondante",
    ],
    correctIndex: 2,
    explanation: "Aucune valeur scientifique n'est jamais inventée : toute absence ou grandeur sans objet reste explicitement indisponible.",
    citation: { label: "Charte d'intégrité scientifique", source: "Cahier des charges §0.2", status: "méthode", route: "/bibliotheque" },
  },
];

export function buildReportDraft(input: ReportDraftInput): string {
  const title = input.title.trim() || "Compte rendu scientifique — NEXUS LAB";
  const domain = input.domain.trim() || "Sciences physiques / chimie";
  const objective = input.objective.trim() || "(Préciser la question scientifique ou le modèle étudié.)";
  const dataUsed = input.dataUsed.trim() || "(Lister les jeux de données PubChem / COD / CRC ou paramètres saisis et leur statut.)";
  const observations = input.observations.trim() || "(Décrire les résultats numériques obtenus avec leurs unités, graphiques ou observations.)";
  const limitations =
    input.limitations.trim() ||
    "(Rappeler les hypothèses du modèle utilisé, les incertitudes et le fait que la simulation ne remplace pas une validation expérimentale.)";

  return [
    `# ${title}`,
    "",
    `- **Domaine** : ${domain}`,
    `- **Outil** : NEXUS LAB (assistant pédagogique NEXUS AI — trame structurée)`,
    `- **Date (UTC)** : ${new Date().toISOString()}`,
    "",
    "## 1. Objectif et question étudiée",
    objective,
    "",
    "## 2. Données, sources et paramètres utilisés",
    dataUsed,
    "",
    "## 3. Méthode et observations",
    observations,
    "",
    "## 4. Hypothèses, limites et conclusion",
    limitations,
    "",
    "---",
    "_Document pédagogique généré localement dans NEXUS LAB — ne constitue ni un protocole opératoire ni une validation expérimentale._",
  ].join("\n");
}
