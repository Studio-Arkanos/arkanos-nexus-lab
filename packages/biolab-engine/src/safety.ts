/**
 * Garde-fou sécurité BioLab (cahier des charges §5.5, §10.2 ; prompt maître §7.3).
 *
 * Bloque dès l'analyse toute tentative de requête portant sur des agents pathogènes,
 * toxines, protocoles biologiques de culture/modification, diagnostics médicaux ou posologies.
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
    pattern: /\b(crispr|cas9|clonage|transfection|plasmid|vecteur\s+viral|[eé]dition\s+g[eé]nomique|mutagen[eè]se|synth[eè]se\s+d'?adn)\b/i,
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
