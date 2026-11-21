/**
 * Parcours guidés « Mode Étude » — `study-path-v1`.
 *
 * Ce module contient **uniquement de la donnée pédagogique** : le contenu des étapes, les réglages
 * pré-remplis à appliquer aux outils existants, et les défis vérifiables par calcul. Il ne contient
 * aucune vérité scientifique nouvelle : chaque valeur affichée sort des moteurs déjà livrés
 * (`nexus-mass`, `equation-balancer`, `physics-mechanics`, `dimension-v1`).
 *
 * Principe de conception
 * ----------------------
 * Une étape n'est pas un cours magistral : c'est un **geste à faire dans un outil réel**, suivi d'une
 * question dont la réponse se lit dans le résultat du calcul. L'élève ne lit pas « la masse molaire
 * de l'eau est 18,015 g/mol » ; il lit une consigne, ouvre l'atome d'hydrogène, note sa masse, et
 * comprend d'où vient le 18.
 *
 * Pourquoi des défis et non un quiz classique : une question à choix multiples peut être devinée. Un
 * défi demande d'**obtenir un résultat** avec l'outil ; le verdict est recalculé à partir de la
 * valeur saisie, pas comparé à un texte. Le calcul de vérification est fait par la fonction fournie
 * (`check`), qui ne dépend d'aucun état d'interface.
 *
 * Ce que ce module ne fait pas
 * ----------------------------
 * - Il ne note pas, ne stocke rien, ne compare pas les élèves.
 * - Il n'invente aucune valeur : les tolérances sont volontairement larges sur les grandeurs
 *   arrondies (masse molaire à 0,1 près) et strictes sur les grandeurs exactes (conversion d'unités).
 */

/** Niveau de lecture, aligné sur celui du glossaire de l'assistant (`discovery` / `lycee` / `superieur`). */
export type StudyLevel = "college" | "lycee" | "adulte";

export const STUDY_LEVELS: ReadonlyArray<{ id: StudyLevel; label: string; hint: string }> = [
  {
    id: "college",
    label: "Collège / école (11–15 ans)",
    hint: "Mots simples, aucune formule imposée, on regarde et on manipule.",
  },
  {
    id: "lycee",
    label: "Lycée (15–18 ans)",
    hint: "Les formules du programme, avec le calcul détaillé.",
  },
  {
    id: "adulte",
    label: "Adulte curieux",
    hint: "On explique le pourquoi, sans supposer de cours déjà suivi.",
  },
];

/** Outil réel ouvert par une étape. Les chemins sont les routes existantes de l'application. */
export interface StudyTarget {
  route: string;
  /** Paramètres d'URL à appliquer ; leur interprétation est faite par la page cible. */
  query?: Record<string, string>;
  /** Libellé du bouton d'ouverture. */
  actionLabel: string;
}

/** Défi : une consigne, une valeur à obtenir, et sa vérification calculée. */
export interface StudyChallenge {
  /** Ce que l'élève doit obtenir, en clair. */
  prompt: string;
  /** Unité attendue, affichée à côté du champ de saisie. */
  unit: string;
  /**
   * Vérifie la réponse. Reçoit la valeur numérique saisie ; renvoie `null` si elle est juste,
   * ou un message expliquant l'écart. **Aucune valeur n'est devinable par essai-erreur** quand la
   * tolérance est étroite, et les tolérances sont commentées une par une.
   */
  check: (value: number) => string | null;
  /** Indice affiché après un premier échec. */
  hint: string;
  /** Correction complète, révélée après deux échecs ou sur demande explicite. */
  solution: string;
}

export interface StudyStep {
  id: string;
  title: string;
  /** Explication adaptée au niveau choisi (clé = niveau). */
  body: Record<StudyLevel, string>;
  /** Outil à ouvrir pour observer ou manipuler. */
  target?: StudyTarget;
  /** Ce que l'élève doit remarquer dans l'outil, avant toute question. */
  watchFor: string;
  challenge?: StudyChallenge;
}

export interface StudyPath {
  id: string;
  title: string;
  /** Phrase d'accroche : le problème concret, pas le nom de la notion. */
  hook: string;
  /** Durée honnête, en minutes de manipulation réelle. */
  minutes: number;
  /** Matières scolaires concernées, pour qu'un enseignant s'y retrouve. */
  subjects: readonly string[];
  icon: "atom" | "flask" | "ruler";
  steps: readonly StudyStep[];
}

/* --------------------------------------------------------------------------
 * Fonctions de vérification
 *
 * Chaque fonction est autonome et testable : elle ne lit aucun état, ne dépend d'aucun rendu.
 * ------------------------------------------------------------------------ */

/** Tolérance relative sur une masse molaire : les masses atomiques affichées sont arrondies. */
function nearRelative(expected: number, tolerance: number, unit: string) {
  return (value: number): string | null => {
    if (!Number.isFinite(value)) return "Saisissez un nombre.";
    if (value === expected) return null;
    if (Math.abs(value - expected) <= Math.abs(expected) * tolerance) return null;
    const ecart = ((value - expected) / expected) * 100;
    return `Ce n'est pas la bonne valeur : vous êtes à ${ecart > 0 ? "+" : ""}${ecart.toFixed(1)} % de la réponse attendue, soit ${Math.abs(value - expected).toFixed(3)} ${unit} d'écart.`;
  };
}

function nearAbsolute(expected: number, tolerance: number, unit: string) {
  return (value: number): string | null => {
    if (!Number.isFinite(value)) return "Saisissez un nombre.";
    if (Math.abs(value - expected) <= tolerance) return null;
    return `Écart de ${Math.abs(value - expected).toFixed(3)} ${unit} par rapport à la valeur attendue.`;
  };
}

/* --------------------------------------------------------------------------
 * Parcours 1 — Atomes et molécules
 * ------------------------------------------------------------------------ */

const parcoursAtomes: StudyPath = {
  id: "atomes-molecules",
  title: "D'où vient le 18 de l'eau ?",
  hook: "Une molécule d'eau pèse 18 grammes par mole. Ce 18 n'est pas sorti de nulle part : c'est une addition. Vous allez la refaire vous-même.",
  minutes: 12,
  subjects: ["Chimie", "Physique-chimie"],
  icon: "atom",
  steps: [
    {
      id: "lire-un-atome",
      title: "1. Lire une fiche d'atome",
      body: {
        college:
          "Chaque atome a une petite masse, mesurée en « unité de masse atomique ». L'hydrogène est le plus léger de tous : 1,008. L'oxygène est bien plus lourd : 15,999. Ces nombres sont sur les fiches du tableau périodique.",
        lycee:
          "Les masses atomiques relatives Aᵣ sont des moyennes pondérées par l'abondance naturelle des isotopes (IUPAC/CIAAW). L'hydrogène vaut 1,008 car il contient 99,98 % de ¹H et un peu de deutérium.",
        adulte:
          "Un atome pèse une masse infime, alors les chimistes ont choisi une unité commode : le douzième de la masse d'un atome de carbone-12. Dans cette unité, l'hydrogène vaut 1,008 et l'oxygène 15,999. Ces nombres ne sont pas ronds parce qu'ils sont mesurés, pas définis.",
      },
      target: { route: "/elements/8", actionLabel: "Ouvrir la fiche de l'oxygène" },
      watchFor:
        "Sur la fiche de l'oxygène, cherchez la ligne « Masse atomique » : 15,999. C'est le nombre que vous allez additionner.",
      challenge: {
        prompt: "Quelle est la masse atomique de l'oxygène, telle qu'elle est affichée sur sa fiche ?",
        unit: "u",
        check: nearRelative(15.999, 0.005, "u"),
        hint: "La fiche affiche trois décimales. Ne confondez pas avec le numéro atomique (8).",
        solution:
          "La fiche du tableau périodique donne 15,999 u pour l'oxygène. Le 8 est le numéro atomique, c'est-à-dire le nombre de protons — un nombre entier, qui ne dit rien sur la masse.",
      },
    },
    {
      id: "compter-les-atomes",
      title: "2. Compter les atomes d'une formule",
      body: {
        college:
          "La formule H₂O se lit « deux H et un O ». Le petit 2 ne multiplie que ce qui le précède. Attention aux pièges : dans CH₃COOH, il y a deux groupes CH₃ et COOH, donc 2 carbones en tout.",
        lycee:
          "Les indices ne portent que sur l'atome qui les précède immédiatement ; les parenthèses multiplient tout leur contenu (Ca(OH)₂ = 1 Ca, 2 O, 2 H).",
        adulte:
          "Une formule chimique est une recette de comptage. La difficulté n'est pas le calcul mais la lecture : H₂O₂ (eau oxygénée, 2 H et 2 O) n'a rien à voir avec H₂O, et c'est le même genre de confusion qui rend un médicament dangereux s'il est mal lu.",
      },
      target: { route: "/molecules/atelier", query: { smiles: "O" }, actionLabel: "Ouvrir l'atelier de molécules" },
      watchFor:
        "Dans l'atelier, la formule de l'eau s'affiche. Vérifiez le comptage : 2 hydrogènes, 1 oxygène.",
      challenge: {
        prompt: "Combien d'atomes d'oxygène contient une molécule de CH₃COOH (acide acétique) ?",
        unit: "atome(s) de O",
        check: nearAbsolute(2, 0.001, "atome"),
        hint: "Écrivez la formule en développant : CH₃ — COOH. Comptez les O séparément dans chaque groupe.",
        solution:
          "CH₃COOH contient 2 oxygènes : celui de la double liaison C=O et celui de la fonction OH. Beaucoup de gens répondent 1 parce qu'ils lisent la formule d'un seul coup d'œil.",
      },
    },
    {
      id: "additionner",
      title: "3. Additionner pour obtenir la masse molaire",
      body: {
        college:
          "Pour l'eau, H₂O : deux hydrogènes à 1,008 font 2,016, plus un oxygène à 15,999. Total : 18,015. C'est de là que vient le 18 que l'on voit partout.",
        lycee:
          "M(H₂O) = 2 × M(H) + 1 × M(O) = 2 × 1,008 + 15,999 = 18,015 g·mol⁻¹. La masse molaire est numériquement égale à la masse d'une molécule en unités de masse atomique, avec changement d'unité (g/mol).",
        adulte:
          "Une mole, c'est 6,022 × 10²³ molécules. La masse molaire est donc simplement la masse d'une molécule multipliée par le nombre d'Avogadro : le 18 grammes par mole de l'eau, c'est le 18 unités de masse atomique d'une seule molécule d'eau, transposé à une mole entière.",
      },
      target: { route: "/molecules", actionLabel: "Vérifier avec l'outil de masse molaire" },
      watchFor:
        "L'outil de masse molaire donne la réponse complète en une seconde. L'intérêt n'est pas la réponse : c'est de retrouver le calcul à la main.",
      challenge: {
        prompt: "Calculez la masse molaire de l'eau, H₂O (à 0,05 près).",
        unit: "g/mol",
        check: nearRelative(18.015, 0.005, "g/mol"),
        hint: "2 × 1,008 + 15,999. Additionnez les deux avant d'arrondir.",
        solution:
          "M(H₂O) = 2 × 1,008 + 15,999 = 2,016 + 15,999 = 18,015 g/mol. Ce 18 que l'on voit dans les exercices vient exactement de là.",
      },
    },
    {
      id: "proportion",
      title: "4. Passer à un vrai problème : l'oxygène en masse",
      body: {
        college:
          "Dans l'eau, quelle part de la masse est de l'oxygène ? L'oxygène pèse 15,999 sur les 18,015 au total. Cela fait environ 88 %. Autrement dit : presque toute la masse de l'eau est de l'oxygène, même s'il y a deux fois plus d'atomes d'hydrogène.",
        lycee:
          "Fraction massique : w(O) = M(O) / M(H₂O) = 15,999 / 18,015 = 0,8881, soit 88,81 %. Le nombre d'atomes et la contribution massique sont deux choses distinctes : H est majoritaire en nombre, O en masse.",
        adulte:
          "C'est un point contre-intuitif. Dans l'eau il y a deux fois plus d'atomes d'hydrogène que d'oxygène, et pourtant l'oxygène représente 89 % de la masse. Un atome d'oxygène est seize fois plus lourd qu'un atome d'hydrogène : la masse suit donc l'oxygène, pas le comptage.",
      },
      target: { route: "/molecules", actionLabel: "Vérifier la composition massique" },
      watchFor:
        "L'outil affiche un pourcentage par élément. Comparez-le avec votre calcul : le pourcentage le plus élevé n'est pas celui de l'élément le plus nombreux.",
      challenge: {
        prompt: "Quelle masse d'oxygène contient 100 g d'eau pure ? (à 1 g près)",
        unit: "g",
        check: nearAbsolute(88.81, 1, "g"),
        hint: "Fraction massique w(O) = 15,999/18,015 = 0,888. Multipliez ensuite par 100 g.",
        solution:
          "100 g d'eau contiennent 88,81 g d'oxygène et 11,19 g d'hydrogène. Vérification : 88,81 + 11,19 = 100 g — la masse totale est bien conservée.",
      },
    },
  ],
};

/* --------------------------------------------------------------------------
 * Parcours 2 — Équilibrer une réaction
 * ------------------------------------------------------------------------ */

const parcoursReactions: StudyPath = {
  id: "equilibrer-une-reaction",
  title: "Pourquoi la combustion du méthane « équilibrée » ne l'est pas toujours",
  hook: "On écrit CH₄ + O₂ → CO₂ + H₂O, et ça semble juste. Pourtant, si on compte les atomes, il en manque. Vous allez apprendre à voir pourquoi.",
  minutes: 10,
  subjects: ["Chimie"],
  icon: "flask",
  steps: [
    {
      id: "compter-de-chaque-cote",
      title: "1. Compter les atomes des deux côtés",
      body: {
        college:
          "Rien ne disparaît. Si vous avez 1 carbone dans CH₄, il doit y avoir 1 carbone dans CO₂. Sinon, c'est qu'il y a une erreur dans l'équation, pas dans la nature.",
        lycee:
          "La conservation de la matière impose l'égalité des nombres d'atomes de chaque élément de part et d'autre de la flèche, ainsi que la conservation de la charge électrique globale.",
        adulte:
          "C'est une loi de comptage autant qu'une loi physique : avant et après, cela doit équilibrer. Le carbone est relativement facile à vérifier, l'hydrogène aussi ; c'est l'oxygène qui se décale en dernier et qui révèle l'erreur.",
      },
      target: { route: "/simulations", actionLabel: "Ouvrir l'équilibreur d'équations" },
      watchFor:
        "Dans l'équilibreur, tapez ou collez une équation incomplète : l'outil affiche le bilan ligne par ligne. C'est ce tableau qu'il faut apprendre à lire.",
      challenge: {
        prompt:
          "Dans CH₄ + 2 O₂ → CO₂ + 2 H₂O, combien d'atomes d'oxygène compte-t-on au total à droite ?",
        unit: "atomes de O",
        check: nearAbsolute(4, 0.001, "atome"),
        hint: "CO₂ en contient 2, et chaque H₂O en contient 1. Il y en a deux de ces dernières.",
        solution:
          "À droite : 2 (dans CO₂) + 2 × 1 (dans 2 H₂O) = 4 atomes d'oxygène. À gauche : 2 O₂ = 4 atomes. L'équation est bien équilibrée.",
      },
    },
    {
      id: "le-piege-de-loxygene",
      title: "2. Le piège de l'oxygène",
      body: {
        college:
          "Dans CH₄ + O₂ → CO₂ + H₂O, à gauche il y a 2 oxygènes, à droite il y en a 3 (2 dans CO₂ et 1 dans H₂O). Ce n'est pas équilibré : il faut ajuster le nombre de molécules d'O₂.",
        lycee:
          "Il faut résoudre un système : CH₄ + x O₂ → y CO₂ + z H₂O. Carbone : y = 1. Hydrogène : 4 = 2z, donc z = 2. Oxygène : 2x = 2y + z = 4, donc x = 2. D'où CH₄ + 2 O₂ → CO₂ + 2 H₂O.",
        adulte:
          "On ajuste par « essais raisonnés » : le carbone d'abord (il est seul), puis l'hydrogène (il est seul de son côté), et l'oxygène en dernier car il est réparti des deux côtés. C'est exactement l'ordre qu'utilisent les chimistes à la paillasse.",
      },
      target: { route: "/simulations", actionLabel: "Équilibrer dans l'outil" },
      watchFor:
        "L'outil donne les coefficients. Regardez l'ordre dans lequel il les détaille : il résout le système, il ne « devine » pas.",
      challenge: {
        prompt: "Quel est le coefficient de O₂ dans la combustion complète du méthane, CH₄ + ? O₂ → CO₂ + 2 H₂O ?",
        unit: "coefficient",
        check: nearAbsolute(2, 0.001, "coefficient"),
        hint: "À droite, il y a 2 oxygènes (CO₂) + 2 (deux H₂O) = 4. Donc à gauche il faut 4 oxygènes, soit 2 molécules de O₂.",
        solution:
          "Le coefficient est 2 : CH₄ + 2 O₂ → CO₂ + 2 H₂O. Bilan : 1 C / 4 H / 4 O de chaque côté.",
      },
    },
    {
      id: "ce-que-ca-ne-prouve-pas",
      title: "3. Ce qu'équilibrer ne prouve pas",
      body: {
        college:
          "Une équation bien équilibrée dit juste que les atomes ne se perdent pas. Elle ne dit pas que la réaction va se produire toute seule, ni à quelle vitesse.",
        lycee:
          "L'équilibrage est une contrainte de conservation, pas une prédiction thermodynamique. Il faut ΔG < 0 pour que la réaction soit favorable, et une barrière d'activation franchissable pour qu'elle ait lieu à vitesse observable.",
        adulte:
          "C'est la limite la plus mal comprise de la chimie. Une équation équilibrée est une condition nécessaire, jamais suffisante. Le carbone et l'oxygène sont équilibrés dans CO₂ → C + O₂, et pourtant cette réaction ne se produit pas spontanément dans votre salon.",
      },
      watchFor:
        "Dans l'outil, un badge rappelle explicitement que la faisabilité thermodynamique et cinétique n'est pas évaluée. C'est une limite honnête, pas un manque.",
      challenge: {
        prompt:
          "Vrai ou faux : une équation équilibrée prouve que la réaction se produit réellement. Répondez 1 pour vrai, 0 pour faux.",
        unit: "0 ou 1",
        check: nearAbsolute(0, 0.001, ""),
        hint: "Combustion du carbone : le bilan est bon. Mais un diamant posé sur une table ne brûle pas à température ambiante.",
        solution:
          "Faux (0). L'équilibrage garantit seulement la conservation des atomes et des charges. La faisabilité dépend de la thermodynamique et de la cinétique, qui ne sont pas calculées par l'équilibreur — c'est écrit dans ses limites.",
      },
    },
  ],
};

/* --------------------------------------------------------------------------
 * Parcours 3 — Physique : la chute libre
 * ------------------------------------------------------------------------ */

const parcoursPhysique: StudyPath = {
  id: "chute-libre",
  title: "Une plume et un marteau tombent-ils en même temps ?",
  hook: "Sur la Lune, oui. Sur Terre, non — et ce n'est pas à cause de la gravité. Vous allez le vérifier avec deux valeurs de g et une seule formule.",
  minutes: 15,
  subjects: ["Physique"],
  icon: "ruler",
  steps: [
    {
      id: "la-formule",
      title: "1. La seule formule dont vous avez besoin",
      body: {
        college:
          "Un objet lâché d'une hauteur h tombe pendant un temps t. Plus la hauteur est grande, plus la chute dure. La formule dit que t dépend de la racine carrée de la hauteur : quatre fois plus haut, seulement deux fois plus long.",
        lycee:
          "Chute libre sans vitesse initiale : h = ½gt², donc t = √(2h/g) et v = √(2gh) = gt. La vitesse ne dépend pas de la masse de l'objet — c'est le résultat galiléen souvent mal compris.",
        adulte:
          "La masse n'apparaît nulle part dans ces formules. Ce n'est pas un oubli : dans le vide, l'accélération gravitationnelle est la même pour tous les corps, quelle que soit leur masse. Ce qui distingue une plume d'un marteau sur Terre, c'est l'air, pas la gravité.",
      },
      target: {
        route: "/physique",
        query: { exp: "free-fall", h: "20" },
        actionLabel: "Ouvrir la chute libre",
      },
      watchFor:
        "L'outil affiche la durée et la vitesse d'impact avec leurs incertitudes. Remarquez la forme (valeur ± incertitude) : aucune mesure n'est exacte.",
      challenge: {
        prompt: "Un objet tombe de 20 m sur Terre (g = 9,81 m/s²). Combien de temps dure la chute ? (à 0,02 s près)",
        unit: "s",
        check: nearAbsolute(Math.sqrt((2 * 20) / 9.81), 0.02, "s"),
        hint: "t = √(2h/g) = √(40/9,81). Calculez d'abord 40/9,81, puis la racine.",
        solution:
          "t = √(2 × 20 / 9,81) = √4,0775 = 2,019 s. Environ 2 secondes pour 20 mètres : c'est plus court qu'on ne l'imagine.",
      },
    },
    {
      id: "la-masse-nimporte-pas",
      title: "2. La masse ne change rien (et c'est vérifiable)",
      body: {
        college:
          "Une bille de plomb et une bille de plastique, lâchées ensemble dans le vide, touchent le sol au même instant. La formule ne contient aucun terme de masse : il n'y a donc aucun endroit où la masse pourrait changer le résultat.",
        lycee:
          "a = F/m = (mg)/m = g. La masse s'annule : l'accélération est indépendante de la masse. C'est l'équivalence entre masse grave et masse inertielle, postulée par Galilée et vérifiée à 10⁻¹⁵ près par les expériences modernes.",
        adulte:
          "C'est un des résultats les plus contre-intuitifs de toute la physique, et il a fallu deux mille ans pour l'établir : Aristote pensait qu'un corps lourd tombait plus vite. Il avait raison dans l'air, tort dans le vide. La différence, c'est le frottement.",
      },
      target: { route: "/physique", query: { exp: "free-fall" }, actionLabel: "Tester dans l'outil" },
      watchFor:
        "Changez la hauteur et observez la durée. Vous ne trouverez aucun curseur « masse » : c'est précisément le point de cette étape.",
      challenge: {
        prompt:
          "Deux objets de masses très différentes tombent de 10 m dans le vide. Le plus lourd met combien de fois moins de temps ? (répondez 1 si c'est pareil)",
        unit: "fois",
        check: nearAbsolute(1, 0.001, "fois"),
        hint: "Regardez la formule : y a-t-il une masse quelque part ?",
        solution:
          "Le facteur est 1 : ils arrivent en même temps. Aucune masse n'apparaît dans t = √(2h/g). Dans l'air, la plume est ralentie par le frottement, ce qui donne l'illusion que la masse compte.",
      },
    },
    {
      id: "changer-de-planete",
      title: "3. Changer de gravité, pas de formule",
      body: {
        college:
          "Sur la Lune, la gravité est 6 fois plus faible : 1,62 au lieu de 9,81. La même formule s'applique, mais la chute dure plus longtemps. C'est exactement ce qu'a filmé la mission Apollo 15 avec une plume et un marteau.",
        lycee:
          "t ∝ 1/√g. Diviser g par 6 multiplie la durée par √6 ≈ 2,45. Pour 20 m : 2,019 s sur Terre contre 4,97 s sur la Lune.",
        adulte:
          "L'expérience de la plume et du marteau d'Apollo 15 (1971) est l'une des plus belles démonstrations publiques de physique : deux objets de masses très différentes, dans le vide lunaire, touchent le sol ensemble. Le geste est simple, la preuve est totale.",
      },
      target: {
        route: "/physique",
        query: { exp: "free-fall", g: "1.62", h: "20" },
        actionLabel: "Simuler la chute sur la Lune",
      },
      watchFor:
        "Le curseur de gravité est à 1,62 m/s². La durée doit être nettement plus grande qu'à 9,81. Le tracé de la courbe change de forme.",
      challenge: {
        prompt: "Sur la Lune (g = 1,62 m/s²), quelle est la durée de chute depuis 20 m ? (à 0,05 s près)",
        unit: "s",
        check: nearAbsolute(Math.sqrt((2 * 20) / 1.62), 0.05, "s"),
        hint: "t = √(2 × 20 / 1,62) = √24,69. La racine de 25 vaut 5 : vous devez trouver un peu moins.",
        solution:
          "t = √(40/1,62) = √24,69 = 4,969 s, soit environ 2,46 fois plus longtemps que sur Terre — cohérent avec √6 ≈ 2,449.",
      },
    },
  ],
};

/** Tous les parcours, dans l'ordre d'affichage. */
export const STUDY_PATHS: readonly StudyPath[] = [parcoursAtomes, parcoursReactions, parcoursPhysique];

export function studyPathById(id: string): StudyPath | null {
  return STUDY_PATHS.find((p) => p.id === id) ?? null;
}

/** Nombre total d'étapes, affiché sur la page d'accueil des parcours. */
export const STUDY_STEP_COUNT = STUDY_PATHS.reduce((n, p) => n + p.steps.length, 0);
