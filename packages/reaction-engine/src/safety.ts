import { fail, ok, type Result } from "@nexus-lab/domain";

/**
 * Garde-fou de sécurité par conception (SECURITY.md §1, Cahier des charges §5.3 & §10.2).
 * Bloque explicitement les substances dangereuses/réglementées et toute requête de protocole/synthèse.
 */

const BLOCKED_TERMS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(synth[eè]se|recette|protocole|purifier|purification|distiller|extraire|concentrer|mode\s+op[eé]ratoire)\b/i,
    reason: "Requête à caractère opératoire ou de préparation : NEXUS LAB n'établit ni protocole ni procédure pratique.",
  },
  {
    pattern: /\b(explosif|tnt|rdx|petn|hmx|tatp|nitroglyc[eé]rine|picrique|azoture|fulminate)\b/i,
    reason: "Substance énergétique dangereuse ou explosive non prise en charge dans ce laboratoire pédagogique.",
  },
  {
    pattern: /\b(sarin|tabun|soman|phosg[eè]ne|yp[eé]rite|gaz\s+moutarde|ricine|cyanure|vx)\b/i,
    reason: "Agent toxique ou chimique réglementé bloqué par la politique de sécurité.",
  },
  {
    pattern: /\b(HCN|KCN|NaCN|COCl2|NaN3|HN3|C3H5N3O9|C7H5N3O6|KClO3|KClO4|NaClO3|NH4ClO4|NH4NO3)\b/,
    reason: "Espèce chimique dangereuse ou réglementée exclue du périmètre éducatif de NEXUS LAB.",
  },
];

export function checkReactionSafety(rawInput: string): Result<true> {
  const normalized = rawInput.normalize("NFC");
  for (const rule of BLOCKED_TERMS) {
    if (rule.pattern.test(normalized)) {
      return fail(rule.reason);
    }
  }
  return ok(true);
}
