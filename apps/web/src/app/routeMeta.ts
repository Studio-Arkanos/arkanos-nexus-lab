/**
 * Métadonnées de navigation — source unique de vérité pour les libellés d'onglet, la mémoire de
 * défilement et le fil d'Ariane léger.
 *
 * ## Pourquoi ce fichier existe
 *
 * Avant lui, trois choses étaient écrites à trois endroits différents et finissaient par diverger :
 * la liste des entrées de menu (`AppShell`), le titre affiché (`document.title`, qui restait
 * « NEXUS LAB » sur toutes les pages), et la route de retour. Un utilisateur qui ouvre dix onglets
 * voyait dix fois le même titre — impossible de s'y retrouver.
 *
 * ## Ce que ce module ne fait pas
 *
 * Il ne définit pas les routes : elles restent dans `routes.tsx`. Il décrit seulement ce qu'on peut
 * *nommer* d'une route, pour que le titre de l'onglet et le libellé du menu ne puissent pas se
 * contredire.
 */

export interface RouteMeta {
  /** Préfixe de route (comparaison par `startsWith`, du plus long au plus court). */
  path: string;
  /** Libellé court, affiché dans l'onglet du navigateur. */
  label: string;
  /** Complément affiché uniquement dans l'onglet, pas dans la page. */
  detail?: string;
}

/**
 * Table ordonnée du plus spécifique au plus général.
 *
 * L'ordre compte : `/molecules/atelier` doit être reconnu avant `/molecules`, sinon l'atelier
 * s'intitulerait « Molécules ». Les routes dynamiques (`/elements/:z`) sont traitées par préfixe.
 */
const ROUTES: RouteMeta[] = [
  { path: "/molecules/atelier", label: "Atelier moléculaire", detail: "Molécules" },
  { path: "/elements/comparer", label: "Comparer des éléments", detail: "Éléments" },
  { path: "/molecules", label: "Molécules" },
  { path: "/elements", label: "Éléments" },
  { path: "/bibliotheque", label: "Bibliothèque" },
  { path: "/projets", label: "Projets" },
  { path: "/parametres", label: "Paramètres" },
  { path: "/simulations", label: "Simulations" },
  { path: "/materiaux", label: "Matériaux" },
  { path: "/labo", label: "Labo virtuel" },
  { path: "/biolab", label: "BioLab" },
  { path: "/physique", label: "Physique" },
  { path: "/etude", label: "Étude" },
  { path: "/assistant", label: "Assistant" },
  { path: "/", label: "Accueil" },
];

const APP_NAME = "NEXUS LAB";

/** Métadonnées d'un chemin. Renvoie `null` pour une page inconnue (404). */
export function metaFor(pathname: string): RouteMeta | null {
  // Le séparateur compte : « /projets » ne doit pas capter « /projets-archives ».
  const match = ROUTES.find((r) => r.path === "/" ? pathname === "/" : pathname === r.path || pathname.startsWith(`${r.path}/`) || pathname.startsWith(`${r.path}?`));
  return match ?? null;
}

/**
 * Titre d'onglet. Format « Page · NEXUS LAB ».
 *
 * Le nom de l'application est en fin plutôt qu'en tête : dans un onglet étroit, le début du titre est
 * la partie visible. Mettre « NEXUS LAB » partout en premier rendait tous les onglets identiques,
 * ce qui est précisément le problème qu'un titre doit résoudre.
 */
export function titleFor(pathname: string): string {
  const meta = metaFor(pathname);
  if (!meta) return `Page introuvable · ${APP_NAME}`;
  if (meta.path === "/") return `${APP_NAME} — laboratoire scientifique numérique`;
  return `${meta.label} · ${APP_NAME}`;
}
