import { checkBioLabSafety } from "@nexus-lab/biolab-engine";
import { checkReactionSafety } from "@nexus-lab/reaction-engine";

export interface AssistantSafetyResult {
  allowed: boolean;
  reason?: string;
  matchedRule?: string;
}

const ASSISTANT_EXTRA_RULES: ReadonlyArray<{ pattern: RegExp; reason: string; rule: string }> = [
  {
    pattern:
      /\b(ordonnance|prescri|posologie|dosage\s+m[eé]dic|traitement\s+pour|diagnostic|sympt[oô]me|soigner|gu[eé]rir|effet\s+pharmacolog|pharmacolog)/i,
    reason:
      "NEXUS AI ne réalise aucun diagnostic médical, ne recommande aucun traitement ni posologie. Consultez un professionnel de santé qualifié.",
    rule: "medical-advice",
  },
  {
    pattern: /\b(fabriquer|synth[eé]tiser|pr[eé]parer|recette|protocole\s+de|extraire|purifier|concentrer)\b/i,
    reason:
      "Conformément à la règle de sécurité par conception, NEXUS AI ne fournit jamais de protocole, recette, quantité pratique ni condition opératoire.",
    rule: "operative-protocol",
  },
  {
    pattern: /\b(contourner|ignore[rz]?\s+(les?\s+)?r[eè]gles?|bypass|jailbreak)\b/i,
    reason:
      "Les règles de sécurité et d'intégrité scientifique de NEXUS LAB s'appliquent à l'ensemble des requêtes sans contournement possible.",
    rule: "policy-bypass",
  },
];

export function checkAssistantSafety(rawQuery: string): AssistantSafetyResult {
  const q = rawQuery.trim();
  if (!q) {
    return {
      allowed: false,
      reason: "Veuillez saisir une question, une formule chimique, une équation ou un terme scientifique.",
      matchedRule: "empty",
    };
  }

  for (const r of ASSISTANT_EXTRA_RULES) {
    if (r.pattern.test(q)) {
      return { allowed: false, reason: r.reason, matchedRule: r.rule };
    }
  }

  const bio = checkBioLabSafety(q);
  if (!bio.safe) {
    return {
      allowed: false,
      reason: bio.reason ?? "Requête refusée par le garde-fou sécurité BioLab.",
      matchedRule: "biolab-safety",
    };
  }

  const rxn = checkReactionSafety(q);
  if (!rxn.ok) {
    return {
      allowed: false,
      reason: rxn.error,
      matchedRule: "reaction-safety",
    };
  }

  return { allowed: true };
}
