# ARCHITECTURE — NEXUS LAB 0.1.0

## 1. Principes

1. **Local-first** : toutes les fonctions livrées marchent sans serveur. Les données scientifiques sont embarquées au build ; les projets vivent dans IndexedDB.
2. **Logique scientifique hors de l'interface** : les composants React n'effectuent aucun calcul chimique ; ils appellent des adaptateurs typés de `src/scientific/` qui renvoient un `Result<T>` explicite (`ok` / `fail(error, unsupported)`).
3. **Pas d'estimation implicite** : une fonction non implémentée renvoie `unsupported: true` et l'interface affiche « non pris en charge » / « À venir ».
4. **Provenance obligatoire** : chaque valeur affichée passe par `Prop` + `StatusBadge` avec un statut `measured | database | computed | illustrative | unknown`.
5. **Modularité par fonctionnalité** : `src/features/<module>/` contient pages, composants et CSS du module ; aucun module n'importe un autre module sauf `projects/AddToProjectButton` (fonction transverse).
6. **Chargement différé** : chaque route est un chunk ; chaque fiche molécule est un chunk JSON ; 3Dmol.js (≈ 574 Ko / 164 Ko gzip) n'est chargé qu'à l'ouverture d'une vue 3D et seulement si WebGL est disponible.

## 2. Pile technique (versions exactes installées)

| Rôle | Paquet | Version | Licence |
|---|---|---|---|
| UI | react, react-dom | 19.3.1 | MIT |
| Routage | react-router-dom | 7.18.5 | MIT |
| Bundler / dev server | vite | 8.3.8 (Rolldown) | MIT |
| Plugin React | @vitejs/plugin-react | 6.3.0 | MIT |
| PWA / service worker | vite-plugin-pwa (Workbox 7) | 2.0.0 | MIT |
| IndexedDB | idb | 8.0.4 | ISC |
| Visualisation 3D | 3dmol | 2.5.5 | BSD-3-Clause |
| Polices (auto-hébergées) | @fontsource/orbitron, rajdhani, share-tech-mono | 5.3.0 | SIL OFL 1.1 |
| Langage | typescript | 5.9.3 | Apache-2.0 |
| Tests | vitest 4.1.12, happy-dom 21.0.4, fake-indexeddb 6.2.8 | — | MIT / MIT / Apache-2.0 |

Contraintes qui ont guidé ces choix : Node 20 (vitest 5 et jsdom 31 exigent Node ≥ 22 → vitest 4 + happy-dom) ; machine modeste (2 vCPU, ~2 Go RAM) → pas de RDKit.js (7 Mo WASM) ni Three.js dans le MVP ; Vite 8 utilise Rolldown (`advancedChunks` remplace l'ancienne forme objet de `manualChunks`).

## 3. Arborescence et responsabilités

```
src/
├── app/
│   ├── main.tsx               # point d'entrée : polices, styles, <App/>
│   ├── App.tsx                # ErrorBoundary > PreferencesProvider > ToastProvider > BrowserRouter > AppShell + routes
│   ├── routes.tsx             # routes paresseuses (React.lazy + Suspense)
│   ├── AppShell.tsx/shell.css # navigation : barre latérale (desktop), barre inférieure + « Plus » (mobile), état en ligne, bandeau PWA
│   ├── PreferencesContext.tsx # préférences (IndexedDB) appliquées au <html> (taille de texte, animations)
│   ├── pwa.tsx                # bandeau de mise à jour (registerType: prompt) + usePwaStatus
│   ├── ErrorBoundary.tsx      # écran d'erreur avec rechargement, aucune erreur masquée
│   ├── ScrollToTop.tsx, version.ts (__APP_VERSION__ injecté par Vite)
├── components/
│   ├── Icon.tsx               # 31 icônes SVG inline (aucune police d'icônes, aucun CDN)
│   └── ui.tsx                 # Panel, Badge, StatusBadge, Notice, EmptyState, Loading, Formula, Prop, SourceList,
│                              # SearchInput, ConfirmDialog, ToastProvider/useToast, CopyButton, downloadText
├── data/                      # jeux de données générés par scripts/ (ne pas éditer à la main)
├── features/
│   ├── atoms/                 # PeriodicTablePage, ElementDetailPage, ElementComparePage, BohrModel, compareStore (sessionStorage)
│   ├── molecules/             # MoleculeLibraryPage, MoleculeDetailPage, Viewer2D (SVG), Viewer3D (3Dmol lazy), MolarMassCalculator
│   ├── projects/              # ProjectsPage, ProjectDetailPage (autosave 900 ms), AddToProjectButton
│   ├── library/LibraryPage    # provenance des jeux de données, références, historique
│   ├── home/HomePage          # tableau de bord : modules, projets récents, historique, stockage, connexion, mises à jour
│   ├── settings/SettingsPage  # accessibilité, affichage, stockage, diagnostic, confidentialité, à propos
│   └── placeholders/          # ComingSoonPage (simulations, matériaux, biolab, assistant), NotFoundPage
├── i18n/                      # fr.ts (source de vérité des libellés), index.ts (useDict, fmtNumber, fmtDate, fmtBytes)
├── scientific/                # couche métier, sans React
│   ├── types.ts               # ChemicalElement, MoleculeRecord/Summary/Index, ScientificProperty, ScientificSource, Result
│   ├── elementRepository.ts   # ElementRepository : all, byAtomicNumber, bySymbol, symbolMap, search, filtres, position grille
│   ├── moleculeRepository.ts  # MoleculeRepository : index, categories, summary, record(id) (import dynamique), search
│   ├── formula.ts             # parseFormula (parenthèses, hydrates, charges explicites), formulaSegments, atomCount
│   ├── mass.ts                # molarMass (mass-v1)
│   ├── sdf.ts                 # parseSdf V2000, bondOrderSummary
│   ├── electrons.ts           # electronShells (depuis la configuration publiée), valenceElectronsApprox
│   ├── moleculeParser.ts      # MoleculeParser : SDF/MOL V2000 uniquement, autres formats → non pris en charge
│   ├── moleculeValidator.ts   # MoleculeValidator : contrôles structurels ; valence/stéréo → non pris en charge
│   └── propertyCalculator.ts  # PropertyCalculator : molarMass, atomCount, elementCount ; autre → non pris en charge
├── services/network.ts        # useOnline, detectWebGL
├── storage/
│   ├── db.ts                  # schéma IndexedDB `nexus-lab` v1 : projects, history, settings ; uid ; détection quota
│   ├── projects.ts            # projectStore (CRUD, items, archive, duplicate, search), export/import validés, bundle, Markdown
│   ├── history.ts             # historyStore (60 entrées max)
│   └── settings.ts            # Preferences, settingsStore, applyPreferencesToDocument, storageEstimate, clearAppCaches
├── styles/tokens.css          # palette Arkanos, typographies, rayons, hauteurs de navigation, couleurs de familles
├── styles/base.css            # reset, composants de base, utilitaires, préférences d'accessibilité
└── tests/                     # setup (fake-indexeddb), doublure virtual:pwa-register, tests de rendu des pages
```

## 4. Flux de données

```
scripts/fetch-*.mjs (build time, réseau) ──► src/data/*.json (embarqués, versionnés, datés)
                                                     │
                       elementRepository / moleculeRepository (lecture seule, typée)
                                                     │
      features/* ──► scientific/* (Result<T>) ──► components/ui (Prop + StatusBadge + SourceList)
                                                     │
                       storage/* (IndexedDB) ◄── projets, historique, préférences (écriture locale)
```

- **Navigation** : `/`, `/elements`, `/elements/comparer`, `/elements/:z`, `/molecules`, `/molecules/:id`, `/bibliotheque`, `/projets`, `/projets/:id`, `/parametres`, `/simulations`, `/materiaux`, `/biolab`, `/assistant`, `*`.
- **PWA** : `vite-plugin-pwa` en mode `generateSW`, `registerType: "prompt"` (l'utilisateur décide de la mise à jour), précache de tous les assets du build (y compris 3Dmol et les fiches molécules), stratégie `NetworkFirst` réservée au domaine PubChem (non utilisée par l'interface dans cette version).
- **État** : React local + contextes (préférences, toasts). Sélection du comparateur en `sessionStorage`. Pas de store global.

## 5. Modèle de données local (IndexedDB `nexus-lab`, version 1)

| Store | Clé | Index | Contenu |
|---|---|---|---|
| `projects` | `id` | `by-updated` | `Project { schemaVersion:1, id, title, description, notes, items[{id, kind:"element"|"molecule", ref, label, addedAt}], archived, createdAt, updatedAt, log[] }` |
| `history` | `id` (`kind:ref`) | `by-viewed` | `HistoryEntry { kind, ref, label, viewedAt }` |
| `settings` | `key` | — | `{ key:"preferences", value: Preferences }` |

Bornes : titre 200, description 4 000, notes 50 000 caractères, 500 éléments par projet, journal de 100 événements. Les erreurs de quota remontent comme `fail("QUOTA")` et sont affichées (toast), jamais silencieuses.

## 6. Accessibilité et interface

- Navigation clavier complète (liens, boutons natifs, `role="grid"/"gridcell"` pour le tableau, `aria-pressed` sur les filtres, `aria-live` pour l'autosauvegarde, dialogues avec focus et Échap).
- Cibles tactiles ≥ 44 px (`--touch`), taille de texte réglable (`data-font-scale`), animations réduites (`data-reduce-motion` + `prefers-reduced-motion`).
- La couleur n'est jamais le seul indicateur : famille chimique en texte dans la fiche et dans `aria-label`, statut de provenance en badge textuel.
- Palette : fonds marine/anthracite, accents cyan/ambre mesurés, aucune animation décorative.

## 7. Tests

- `src/scientific/*.test.ts` : formule, masse molaire, répertoire d'éléments, SDF, parser/validator/calculator (`adapters.test.ts`).
- `src/storage/projects.test.ts` : CRUD, export/import, validation.
- `src/tests/pages.smoke.test.tsx` : rendu de chaque page en happy-dom (sans WebGL → repli 2D vérifié).

Ce que les tests **ne couvrent pas** : installation PWA réelle, comportement du service worker, rendu WebGL, gestes tactiles — à vérifier manuellement dans un navigateur (voir ROADMAP.md).

## 8. Évolutions prévues de l'architecture

- `src/workers/` (Web Workers) et WebAssembly (RDKit.js) à l'arrivée de l'éditeur moléculaire (phase 2) : le `MoleculeParser` conservera la même signature `Result<SdfMolecule>`.
- `src/scientific/reactions/` (EquationBalancer, ReactionKnowledgeService) en phase 2–3.
- Backend FastAPI optionnel (phase 7+) : uniquement pour synchronisation chiffrée/partage, jamais requis pour les fonctions locales.
