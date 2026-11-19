import type { ChemicalElement, MoleculeSummary } from "@nexus-lab/domain";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";

export type PedagogicalLevel = "discovery" | "lycee" | "superieur";

export type EpistemicTag =
  | "verified-data"
  | "deterministic-engine"
  | "pedagogical-model"
  | "out-of-scope"
  | "missing-data";

export interface AssistantCitation {
  label: string;
  source: string;
  status: string;
  route?: string;
}

export interface GlossaryEntry {
  id: string;
  term: string;
  aliases: string[];
  category: "atomes" | "molecules" | "reactions" | "materiaux" | "biolab" | "methode";
  symbolOrFormula?: string;
  unit?: string;
  levels: Record<PedagogicalLevel, string>;
  limits: string;
  source: string;
  route?: string;
}

export interface QuizQuestion {
  id: string;
  domain: "atomes" | "molecules" | "reactions" | "materiaux" | "biolab" | "methode";
  level: PedagogicalLevel;
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
  citation: AssistantCitation;
}

export interface AssistantKnowledgeContext {
  elements: readonly ChemicalElement[];
  molecules: readonly MoleculeSummary[];
  symbolMap: ReadonlyMap<string, ChemicalElement>;
  elementsDatasetLabel: string;
  moleculesDatasetLabel: string;
}

export interface AssistantQueryInput {
  query: string;
  level: PedagogicalLevel;
}

export interface AssistantSection {
  heading: string;
  body: string;
  kind: "fact" | "model" | "limit" | "warning" | "steps";
}

export interface AssistantDelegatedCalculation {
  engine: string;
  label: string;
  summary: string;
  metadata?: CalculationMetadata;
}

export interface AssistantAnswer {
  title: string;
  summary: string;
  epistemicTag: EpistemicTag;
  level: PedagogicalLevel;
  sections: AssistantSection[];
  citations: AssistantCitation[];
  delegatedCalculation?: AssistantDelegatedCalculation;
  suggestedRoutes: Array<{ label: string; to: string }>;
  followUps: string[];
}

export interface ReportDraftInput {
  title: string;
  domain: string;
  objective: string;
  dataUsed: string;
  observations: string;
  limitations: string;
}
