import {
  ASSISTANT_ENGINE_ID,
  checkAssistantSafety,
  createAssistantEngine,
  type AssistantAnswer,
  type PedagogicalLevel,
} from "@nexus-lab/assistant-engine";
import { elementRepository } from "./elementRepository";
import { moleculeRepository } from "./moleculeRepository";

export { ASSISTANT_ENGINE_ID };

const elementsDatasetLabel = `${elementRepository.dataset.datasetId} (${elementRepository.dataset.retrievedAt.slice(0, 10)})`;
const moleculesDatasetLabel = `${moleculeRepository.index.datasetId} (${moleculeRepository.index.generatedAt.slice(0, 10)})`;

export const assistantEngine = createAssistantEngine({
  elements: elementRepository.all(),
  molecules: moleculeRepository.all(),
  symbolMap: elementRepository.symbolMap(),
  elementsDatasetLabel,
  moleculesDatasetLabel,
});

export interface OptionalRemoteConfig {
  endpointUrl: string;
  apiKey: string;
  model: string;
}

export async function optionalRemoteReformulate(
  query: string,
  level: PedagogicalLevel,
  localAnswer: AssistantAnswer,
  config: OptionalRemoteConfig,
  signal?: AbortSignal,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      ok: false,
      error: "Connecteur distant indisponible hors ligne : les fonctions locales de NEXUS AI restent pleinement actives.",
    };
  }

  const safety = checkAssistantSafety(query);
  if (!safety.allowed) {
    return { ok: false, error: safety.reason ?? "Requête refusée par le garde-fou sécurité." };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(config.endpointUrl.trim());
    if (parsedUrl.protocol !== "https:") {
      return { ok: false, error: "Le point de terminaison distant doit impérativement utiliser HTTPS." };
    }
  } catch {
    return { ok: false, error: "Adresse HTTPS du point de terminaison invalide." };
  }

  if (!config.apiKey.trim() || !config.model.trim()) {
    return { ok: false, error: "Renseignez un identifiant de modèle et une clé API de session." };
  }

  const groundedContext = [
    `Titre local : ${localAnswer.title}`,
    `Synthèse : ${localAnswer.summary}`,
    ...localAnswer.sections.map((s) => `${s.heading} : ${s.body}`),
    `Citations : ${localAnswer.citations.map((c) => `${c.label} (${c.source})`).join("; ") || "aucune"}`,
  ].join("\n\n");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  if (signal) signal.addEventListener("abort", () => ctrl.abort(), { once: true });

  try {
    const res = await fetch(parsedUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: config.model.trim(),
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "Tu es NEXUS AI, assistant pédagogique francophone. Reformule clairement au niveau demandé en t'appuyant UNIQUEMENT sur les faits et calculs déterministes fournis dans le contexte. N'invente aucune valeur numérique, ne donne jamais de protocole expérimental ni de conseil médical, et mentionne toujours les limites.",
          },
          {
            role: "user",
            content: `Niveau : ${level}\nQuestion : ${query}\n\nContexte vérifié NEXUS LAB :\n${groundedContext}`,
          },
        ],
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      return { ok: false, error: `Réponse HTTP ${res.status} du connecteur distant.` };
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) return { ok: false, error: "Réponse vide du service distant." };
    return { ok: true, text };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error && err.name === "AbortError" ? "Requête distante annulée ou expirée." : "Échec de connexion au service distant.",
    };
  } finally {
    clearTimeout(timer);
  }
}
