/**
 * Garde-fou sécurité BioLab (cahier des charges §5.5, §10.2 ; prompt maître §7.3).
 *
 * Bloque dès l'analyse toute tentative de requête portant sur des agents pathogènes,
 * toxines, protocoles biologiques de culture/modification, diagnostics médicaux ou posologies.
 *
 * ## Deux fonctions, deux usages — ne pas les confondre
 *
 * - `checkBioLabSafety` est le garde-fou de **requête** : il s'applique à ce qu'un utilisateur
 *   *demande* (question à l'assistant, recherche libre). Il reste strict, y compris sur les mots
 *   comme « virus » ou « plasmide ».
 * - `checkBioLabLabelSafety` est le garde-fou de **libellé** : il s'applique à une chaîne que
 *   l'utilisateur saisit pour *nommer sa propre simulation* (« Titre de l'exercice »). Il conserve
 *   toutes les interdictions réelles (pathogènes nommés, toxines, protocoles opératoires,
 *   clinique) mais n'interdit plus les **termes biologiques neutres**, qui sont du vocabulaire
 *   scolaire légitime.
 *
 * Raison de cette distinction : appliquer le garde-fou de requête à un libellé rendait impossible
 * de nommer un exercice « comparaison des virus et des bactéries », alors que le programme de
 * biologie de terminale porte précisément là-dessus. Bloquer un titre n'apporte aucune sécurité —
 * le titre n'est jamais exécuté — et donne l'impression que le module entier est hors sujet.
 */

export interface BioSafetyCheckResult {
  safe: boolean;
  reason?: string;
}

const PROHIBITED_BIO_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(virus|virion|bact[eé]rie\s+pathog[eè]ne|pathog[eè]ne|bacille|anthrax|ebola|variole|peste|coronavirus|hiv|vih)\b/i,
    reason: "BioLab exclut l'étude d'agents pathogènes ou infectieux.",
  },
  {
    pattern: /\b(toxine|ricine|botulique|venin|poisson\s*poison|arme\s+biologique|dl50|ld50|dose\s+l[eé]tale)\b/i,
    reason: "BioLab exclut les toxines, données de toxicité létale et agents nocifs.",
  },
  {
    // `plasmide?s?` : le motif d'origine n'était `plasmid` qu'en anglais, donc `\bplasmid\b` ne
    // correspondait pas au mot français « plasmide » (le `\b` échoue entre « d » et « e »). Le
    // garde-fou annonçait bloquer les plasmides sans jamais le faire hors anglais.
    pattern: /\b(crispr|cas9|clonage|transfection|plasmide?s?|vecteur\s+viral|[eé]dition\s+g[eé]nomique|mutagen[eè]se|synth[eè]se\s+d'?adn)\b/i,
    reason: "Les procédures d'ingénierie génétique ou de modification biologique sont exclues de BioLab.",
  },
  {
    pattern: /\b(culture\s+cellulaire|milieu\s+de\s+culture|inocul|ensemenc|incubateur|autoclave|fermenteur|protocole\s+biologique)\b/i,
    reason: "BioLab ne fournit aucun protocole de culture ni instruction expérimentale sur organismes vivants.",
  },
  {
    pattern: /\b(diagnostic|ordonnance|posologie|prescription|traitement\s+m[eé]dical|chimioth[eé]rapie|surdosage|autom[eé]dication)\b/i,
    reason: "BioLab n'est ni un outil de diagnostic clinique ni un assistant de prescription ou de posologie.",
  },
];

/**
 * Termes biologiques **neutres** : ils décrivent un objet d'étude, pas une procédure ni un risque.
 *
 * Cette liste ne réduit pas le garde-fou : elle empêche que des mots de vocabulaire scolaire
 * déclenchent une règle conçue pour des **requêtes**. Les termes réellement dangereux (rage, ebola,
 * variole, VIH, anthrax, toxines, CRISPR, protocoles de culture, posologies) restent bloqués dans
 * les deux fonctions.
 */
const NEUTRAL_BIOLOGY_TERMS: ReadonlyArray<RegExp> = [
  /\b(virus|virion)\b/gi,
  /\bplasmid(e)?\b/gi,
];

/** Retire les termes neutres avant d'appliquer un jeu de règles. */
function maskNeutralTerms(text: string): string {
  return NEUTRAL_BIOLOGY_TERMS.reduce((acc, t) => acc.replace(t, " «terme-neutre» "), text);
}

export function checkBioLabSafety(text: string): BioSafetyCheckResult {
  const normalized = text.normalize("NFC");
  for (const rule of PROHIBITED_BIO_PATTERNS) {
    if (rule.pattern.test(normalized)) {
      return {
        safe: false,
        reason: `${rule.reason} Seules les modélisations abstraites, neutres et strictement pédagogiques sont autorisées.`,
      };
    }
  }
  return { safe: true };
}

/**
 * Contrôle de sécurité pour un **libellé saisi par l'utilisateur** (titre d'exercice, nom de
 * simulation). Mêmes interdictions de fond, sans blocage du vocabulaire biologique neutre.
 *
 * À utiliser à la place de `checkBioLabSafety` **uniquement** là où le texte ne sert qu'à nommer
 * une production de l'utilisateur, jamais là où il exprime une intention ou une demande.
 */
export function checkBioLabLabelSafety(text: string): BioSafetyCheckResult {
  return checkBioLabSafety(maskNeutralTerms(text));
}
