/**
 * Atlas biologique visuel — `biolab-atlas-v1` (côté application).
 *
 * Rôle : exposer le **catalogue** des ressources visuelles embarquées (schémas SVG vérifiés), leur
 * provenance et leur licence, et **refuser** tout ce qui ne peut pas être justifié.
 *
 * Pourquoi ce module vit dans `apps/web` et non dans `packages/biolab-engine`
 * --------------------------------------------------------------------------
 * `biolab-engine` est un paquet de **calcul pur** : il ne connaît ni le système de fichiers, ni le
 * bundler, ni `import.meta.glob`. Le catalogue, lui, est fait de fichiers chargés à la demande par
 * le bundler — exactement comme `moleculeRepository` le fait déjà pour les 30 fiches de molécules.
 * Le placer ici suit le précédent existant plutôt que d'imposer un chargement de fichiers à un paquet
 * qui n'en a aucun autre.
 *
 * Ce que ce module ne fait pas
 * ----------------------------
 * - Il ne télécharge rien : les ressources sont dans le dépôt (`scientific-data/biolab-atlas/`) et
 *   entrent dans le précache PWA. Internet n'est pas requis pour consulter l'atlas.
 * - Il n'invente aucune ressource, aucune dimension, aucune référence. Le catalogue ne contient que
 *   des fichiers réellement présents, dont la licence a été vérifiée à la date indiquée.
 * - Il ne rend pas de HTML : voir `sanitizeSvg`.
 *
 * Sécurité
 * --------
 * Les SVG proviennent de l'extérieur du projet. Même issus d'une source réputée, ils sont traités
 * comme **non fiables** : `sanitizeSvg` retire scripts, gestionnaires d'événements, entités et toute
 * référence externe avant insertion dans le document. Les quatre fichiers actuels n'en contiennent
 * aucun (vérifié), mais la protection ne doit pas dépendre de la bonne conduite d'un contributeur
 * futur.
 */
import atlasIndex from "@data/biolab-atlas/index.json";

export const ATLAS_DATASET_ID = "biolab-visual-atlas";
export const ATLAS_SCHEMA_VERSION = 1;

/* --------------------------------------------------------------------------
 * Licences
 * ------------------------------------------------------------------------ */

export type LicenseId =
  | "cc0-1.0"
  | "cc-by-3.0"
  | "cc-by-4.0"
  | "cc-by-nc-sa-4.0"
  | "all-rights-reserved";

export interface AtlasLicense {
  id: LicenseId;
  name: string;
  url: string | null;
  attributionRequired: boolean;
  modificationAllowed: boolean;
  commercialUseAllowed: boolean;
  summaryFr: string;
}

/* --------------------------------------------------------------------------
 * Ressources
 * ------------------------------------------------------------------------ */

export type BiologicalResourceType =
  | "diagram_2d"
  | "model_3d"
  | "microscopy_image"
  | "microscopy_video"
  | "interactive_model";

/** Statut scientifique de la ressource — jamais confondu avec une observation réelle. */
export type ScientificQuality =
  | "pedagogical"
  | "verified_source"
  | "institutional_documentation"
  | "artistic";

export type ValidationStatus = "verified" | "pending" | "restricted";

export interface AtlasResource {
  id: string;
  title: string;
  /** Clés d'organites du modèle cellulaire auxquelles la ressource se rattache (vide = aucune). */
  structureKeys: readonly string[];
  resourceType: BiologicalResourceType;
  /** Chemin relatif au dossier `scientific-data/biolab-atlas/`. */
  assetPath: string;
  format: string;
  bytes: number;
  viewBox: string;
  author: string;
  sourceName: string;
  sourceUrl: string;
  repositoryUrl?: string;
  licenseId: LicenseId;
  licenseUrl: string | null;
  licenseVerifiedAt: string;
  /** Comment la licence a été vérifiée — traçabilité, pas décoration. */
  licenseVerifiedHow: string;
  attribution: string;
  scientificQuality: ScientificQuality;
  offlineAvailable: boolean;
  validationStatus: ValidationStatus;
  notesFr: string;
}

/** Ressource examinée mais **non intégrée** : la raison est conservée pour ne pas la retenter à l'aveugle. */
export interface PendingResource {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  reasonFr: string;
  nextStepFr: string;
}

interface AtlasIndex {
  datasetId: string;
  schemaVersion: number;
  retrievedAt: string;
  licenses: AtlasLicense[];
  resources: AtlasResource[];
  pendingResources: PendingResource[];
}

const index = atlasIndex as unknown as AtlasIndex;

/* --------------------------------------------------------------------------
 * Accès au catalogue
 * ------------------------------------------------------------------------ */

export const ATLAS_LICENSES: readonly AtlasLicense[] = index.licenses;
export const ATLAS_RESOURCES: readonly AtlasResource[] = index.resources;
export const ATLAS_PENDING: readonly PendingResource[] = index.pendingResources;
export const ATLAS_RETRIEVED_AT = index.retrievedAt;

export function atlasLicense(id: LicenseId): AtlasLicense | null {
  return ATLAS_LICENSES.find((l) => l.id === id) ?? null;
}

export function atlasResource(id: string): AtlasResource | null {
  return ATLAS_RESOURCES.find((r) => r.id === id) ?? null;
}

/** Ressources rattachées à un organite du modèle cellulaire. */
export function resourcesForStructure(structureKey: string): AtlasResource[] {
  return ATLAS_RESOURCES.filter((r) => r.structureKeys.includes(structureKey));
}

/**
 * Une ressource est-elle **redistribuable** depuis l'application ?
 *
 * Critère volontairement strict : licence vérifiée, statut `verified`, et licence qui n'interdit pas
 * la redistribution du fichier. Une ressource `pending` ou `restricted` n'est jamais servie comme
 * fichier local — au mieux comme lien externe vers sa source.
 */
export function isRedistributable(resource: AtlasResource): boolean {
  if (resource.validationStatus !== "verified") return false;
  if (!atlasLicense(resource.licenseId)) return false;
  return resource.licenseId !== "all-rights-reserved";
}

/** Taille totale du catalogue embarqué, affichée avant tout chargement. */
export function atlasTotalBytes(): number {
  return ATLAS_RESOURCES.reduce((n, r) => n + r.bytes, 0);
}

/* --------------------------------------------------------------------------
 * Chargement des fichiers
 * ------------------------------------------------------------------------ */

/**
 * Chargeurs paresseux : un SVG n'est récupéré que lorsqu'il est affiché, puis reste dans le cache du
 * service worker comme toute ressource statique (précache PWA).
 */
const svgLoaders = import.meta.glob("@data/biolab-atlas/assets/*.svg", {
  query: "?raw",
  import: "default",
}) as Record<string, () => Promise<string>>;

/**
 * Récupère le contenu brut d'un SVG du catalogue.
 *
 * Renvoie `null` si la ressource est inconnue, non redistribuable, ou si le fichier manque — plutôt
 * que de lever une exception, pour que l'interface affiche un état d'indisponibilité explicite.
 */
export async function loadAtlasSvg(id: string): Promise<string | null> {
  const resource = atlasResource(id);
  if (!resource || !isRedistributable(resource)) return null;
  const fileName = resource.assetPath.split("/").pop();
  const key = Object.keys(svgLoaders).find((k) => k.endsWith(`/${fileName}`));
  if (!key) return null;
  const loader = svgLoaders[key];
  if (!loader) return null;
  try {
    return await loader();
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------------------
 * Assainissement SVG
 * ------------------------------------------------------------------------ */

/** Motifs retirés avant toute insertion dans le document. */
const DANGEROUS_PATTERNS: ReadonlyArray<RegExp> = [
  /<script[\s\S]*?<\/script>/gi,
  /<foreignObject[\s\S]*?<\/foreignObject>/gi,
  /<!ENTITY[\s\S]*?>/gi,
  /<!DOCTYPE[^>]*>/gi,
  /<!--[\s\S]*?-->/g,
  /\son[a-z]+\s*=\s*"[^"]*"/gi,
  /\son[a-z]+\s*=\s*'[^']*'/gi,
  /(?:xlink:)?href\s*=\s*"(?:https?:|javascript:|data:)[^"]*"/gi,
  /(?:xlink:)?href\s*=\s*'(?:https?:|javascript:|data:)[^']*'/gi,
  /javascript:/gi,
];

export interface SanitizeResult {
  svg: string;
  removed: number;
}

/**
 * Nettoie un SVG non fiable avant insertion.
 *
 * Choix assumé : le nettoyage est une **liste noire** (on retire ce qui est dangereux) et non une
 * liste blanche (on ne garde que ce qui est connu), parce qu'un schéma biologique utilise des
 * dizaines d'éléments légitimes. Le résultat étant inséré via `dangerouslySetInnerHTML` par
 * l'appelant, cette étape est **obligatoire** et systématiquement appliquée.
 *
 * `removed` permet à l'interface de signaler discrètement qu'un fichier a été modifié.
 */
export function sanitizeSvg(raw: string): SanitizeResult {
  let removed = 0;
  let out = raw;
  for (const pattern of DANGEROUS_PATTERNS) {
    out = out.replace(pattern, () => {
      removed += 1;
      return "";
    });
  }
  return { svg: out, removed };
}

/* --------------------------------------------------------------------------
 * Recherche
 * ------------------------------------------------------------------------ */

export interface AtlasSearchQuery {
  text?: string;
  resourceType?: BiologicalResourceType;
  licenseId?: LicenseId;
  structureKey?: string;
}

/**
 * Recherche simple et déterministe dans le catalogue local.
 *
 * Pas de score flou, pas de synonymes inventés : normalisation (minuscules, accents retirés) puis
 * correspondance sur le titre, l'auteur, la source, les organites et les notes. Un catalogue de
 * quatre ressources n'a pas besoin d'un moteur de pertinence — en ajouter un serait de la
 * complexité qui masquerait les résultats.
 */
export function searchAtlas(query: AtlasSearchQuery): AtlasResource[] {
  const needle = query.text ? normalizeAtlasText(query.text) : "";
  return ATLAS_RESOURCES.filter((r) => {
    if (query.resourceType && r.resourceType !== query.resourceType) return false;
    if (query.licenseId && r.licenseId !== query.licenseId) return false;
    if (query.structureKey && !r.structureKeys.includes(query.structureKey)) return false;
    if (!needle) return true;
    const haystack = normalizeAtlasText(
      [r.title, r.author, r.sourceName, ...r.structureKeys, r.notesFr].join(" "),
    );
    return haystack.includes(needle);
  });
}

/** Minuscules + accents retirés : « Réticulum » et « reticulum » doivent se trouver pareil. */
export function normalizeAtlasText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
