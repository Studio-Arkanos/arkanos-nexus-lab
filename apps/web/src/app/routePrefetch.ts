/**
 * Préchargement des modules à l'intention.
 *
 * ## Le problème
 *
 * Chaque page est un `lazy()` : le premier clic sur « Tableau périodique » télécharge et évalue son
 * chunk (10 à 60 Ko selon la page) avant d'afficher quoi que ce soit. Sur un poste modeste, ce
 * premier clic donne une impression d'application lente — alors que les clics suivants sont
 * instantanés une fois le chunk en cache.
 *
 * ## La solution, et sa limite
 *
 * Charger le chunk **quand l'utilisateur manifeste son intention** (`pointerenter`, `focus`), pas
 * au chargement de la page. Survoler un lien est un signal fiable : sur un ordinateur, le temps
 * entre le survol et le clic suffit largement à télécharger 30 Ko en cache local.
 *
 * Ce qu'on ne fait **pas** : précharger tous les modules au démarrage. Cela reviendrait à annuler
 * le découpage par page et à retarder l'affichage initial — l'inverse du but recherché.
 *
 * Sur mobile, il n'y a pas de survol : on se rabat sur `touchstart`, qui précède le `click` de
 * quelques dizaines de millisecondes seulement — gain réel mais modeste. C'est assumé : la
 * navigation mobile passe surtout par la barre basse, dont les cibles sont peu nombreuses.
 */

type Loader = () => Promise<unknown>;

/**
 * Table route → import. Les chemins doivent correspondre **exactement** à ceux de `routes.tsx` :
 * un `lazy()` utilise le même spécificateur, donc le bundler renvoie le même chunk. C'est ce qui
 * fait que le préchargement sert réellement à quelque chose.
 */
const LOADERS: Record<string, Loader> = {
  "/": () => import("@/features/home/HomePage"),
  "/elements": () => import("@/features/atoms/PeriodicTablePage"),
  "/elements/comparer": () => import("@/features/atoms/ElementComparePage"),
  "/molecules": () => import("@/features/molecules/MoleculeLibraryPage"),
  "/molecules/atelier": () => import("@/features/molecules/MoleculeStudioPage"),
  "/bibliotheque": () => import("@/features/library/LibraryPage"),
  "/projets": () => import("@/features/projects/ProjectsPage"),
  "/parametres": () => import("@/features/settings/SettingsPage"),
  "/simulations": () => import("@/features/simulations/SimulationsPage"),
  "/materiaux": () => import("@/features/materials/MaterialsPage"),
  "/labo": () => import("@/features/lab/LabPage"),
  "/biolab": () => import("@/features/biolab/BioLabPage"),
  "/physique": () => import("@/features/physics/PhysicsPage"),
  "/assistant": () => import("@/features/assistant/AssistantPage"),
};

/** Routes déjà demandées — évite de relancer un import, et de répéter un échec. */
const requested = new Set<string>();

/** Précharge le module correspondant à une route. Silencieux en cas d'échec : un préchargement
 *  raté ne doit jamais produire d'erreur visible ; le clic réel refera la tentative. */
export function prefetchRoute(path: string): void {
  if (requested.has(path)) return;
  const loader = LOADERS[path];
  if (!loader) return;
  requested.add(path);
  void loader().catch(() => {
    // On autorise une nouvelle tentative au prochain survol : le réseau peut revenir.
    requested.delete(path);
  });
}

/** Propriétés à étaler sur un lien de navigation pour activer le préchargement. */
export function prefetchProps(path: string): { onPointerEnter: () => void; onFocus: () => void } {
  return {
    onPointerEnter: () => prefetchRoute(path),
    onFocus: () => prefetchRoute(path),
  };
}
