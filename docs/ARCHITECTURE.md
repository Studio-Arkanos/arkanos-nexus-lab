# ARCHITECTURE — NEXUS LAB 0.3.0

Document de référence pour la structure du dépôt et les responsabilités de chaque partie. Les décisions structurantes sont consignées dans `docs/ADR/`. Le cahier des charges technique (v1.0) fixe la cible ; ce document décrit **ce qui existe réellement** à la version 0.3.0 et signale explicitement ce qui n'existe pas encore.

## 1. Principes (inchangés depuis 0.1.0, précisés par le cahier des charges §0.2)

1. **Local-first** : toutes les fonctions livrées marchent sans compte, sans serveur et sans connexion après installation. Les données scientifiques sont embarquées au build ; les projets vivent dans IndexedDB.
2. **Logique scientifique hors de l'interface** : les composants React n'effectuent aucun calcul chimique ; ils appellent des adaptateurs typés (`apps/web/src/scientific/`) ou des moteurs enregistrés (`engines/registry.ts`) qui renvoient un `Result<T>` ou un `EngineResult<T>` explicite.
3. **Pas d'estimation implicite** : une fonction non implémentée renvoie `unsupported: true` ; un moteur prévu renvoie `status: "unsupported"` avec métadonnées complètes ; l'interface affiche « non pris en charge » / « À venir ». Aucune approximation n'est jamais présentée comme équivalente à un moteur validé (ADR-0003).
4. **Provenance et traçabilité obligatoires** : chaque valeur affichée porte un statut `measured | database | computed | illustrative | unknown` ; chaque résultat de calcul porte ses métadonnées (moteur, version, niveau L0–L4, méthode, unités, hypothèses, limites, avertissements, empreinte SHA-256 de l'entrée, durée).
5. **Statut des modules vérifié à l'exécution** : un module n'est affiché « disponible » que si ses moteurs répondent `isAvailable() === true` et que ses prérequis de plateforme sont présents (ADR-0004).
6. **Modularité** : monorepo pnpm, paquets internes consommés en source, un module = un dossier `features/<module>/` + une entrée dans le registre des modules.
7. **Chargement différé et appareils modestes** : chaque route et chaque fiche molécule est un chunk ; 3Dmol.js (≈ 574 Ko / 164 Ko gzip) n'est chargé qu'à la demande, après un sondage WebGL non destructif ; profils de performance Essentiel / Standard / Avancé (ADR-0006, ADR-0007).

## 2. Arborescence réelle (0.3.0)

```
nexus-lab/
├── package.json                 # racine privée : scripts pnpm (dev, build, typecheck, test, data:*), packageManager pnpm@10.34.9
├── pnpm-workspace.yaml          # apps/*, packages/*
├── pnpm-lock.yaml               # verrou unique
├── .npmrc                       # engine-strict, save-exact
├── tsconfig.base.json           # strict, ES2022, DOM + WebWorker, résolution bundler
├── apps/
│   └── web/                     # application Web + PWA (@nexus-lab/web 0.3.0) — seule application existante
│       ├── index.html, public/  # coque HTML, favicon, icônes PWA
│       ├── vite.config.ts       # alias @ → src, @data → ../../scientific-data ; VitePWA ; __APP_VERSION__
│       ├── vitest.config.ts     # happy-dom, fake-indexeddb, doublure virtual:pwa-register
│       └── src/                 # voir §3
├── packages/
│   ├── domain/                  # @nexus-lab/domain — types partagés (éléments, molécules, provenance, Result, ModuleManifest)
│   └── simulation-contracts/    # @nexus-lab/simulation-contracts — niveaux L0–L4, CalculationMetadata, ScientificEngine,
│                                #   EngineRegistry, plannedEngine, utilitaires d'empreinte (8 tests)
├── scientific-data/
│   ├── periodic-table/elements.json           # 118 éléments (PubChem, 2026-11-14)
│   ├── reference-compounds/index.json         # index des 30 composés
│   ├── reference-compounds/records/<slug>.json
│   └── manifests/                             # générés par scripts/build-manifests.mjs (provenance, SHA-256, versions)
├── scripts/                     # fetch-elements.mjs, fetch-molecules.mjs, build-manifests.mjs, make-icons.py, elements-fr.json
├── docs/                        # ARCHITECTURE, SCIENTIFIC_MODELS, DATA_SOURCES, SECURITY, ROADMAP, ADR/
├── README.md, TECHNICAL_SPEC.md, CONTRIBUTING.md, CHANGELOG.md, LICENSE
```

**Non créés volontairement** (cible §3.2 du cahier des charges, voir ADR-0001 et ADR-0005) : `apps/android`, `apps/desktop`, `apps/api`, `packages/{ui, design-system, chemistry, molecular-engine, visualization, data-sources, storage, i18n, test-fixtures}`. Chaque dossier sera créé à la première extraction de code qui le justifie ; le code correspondant vit aujourd'hui dans `apps/web/src` (tableau de correspondance en §6).

## 3. Application Web (`apps/web/src`)

```
src/
├── app/
│   ├── main.tsx, App.tsx          # ErrorBoundary > PreferencesProvider > ToastProvider > BrowserRouter > AppShell + routes
│   ├── routes.tsx                 # routes paresseuses (React.lazy + Suspense)
│   ├── AppShell.tsx / shell.css   # navigation : barre latérale (desktop), barre inférieure + « Plus » (mobile), état en ligne, bandeau PWA
│   ├── PreferencesContext.tsx     # préférences (IndexedDB) + capacités détectées + profil de performance effectif
│   ├── modules.ts                 # registre des modules (ModuleManifest) + resolveModuleStatus (statut effectif)
│   ├── useModules.ts              # hook : manifestes des moteurs (isAvailable réel) + modules résolus
│   ├── pwa.tsx, ErrorBoundary.tsx, ScrollToTop.tsx, version.ts
├── components/
│   ├── Icon.tsx                   # icônes SVG inline (aucune police d'icônes, aucun CDN)
│   ├── ui.tsx                     # Panel, Badge, StatusBadge, Notice, EmptyState, Loading, Formula, Prop, SourceList, SearchInput,
│   │                              # ConfirmDialog, ToastProvider/useToast, CopyButton, downloadText
│   └── CalculationMeta.tsx        # bloc « Méthode et limites » affiché sous chaque résultat de moteur
├── features/
│   ├── atoms/                     # PeriodicTablePage (vue auto grille/liste), ElementDetailPage, ElementComparePage, BohrModel, compareStore
│   ├── molecules/                 # MoleculeLibraryPage, MoleculeDetailPage, Viewer2D (SVG), Viewer3D (état d'interface) + viewer3d/engine3dmol.ts (adaptateur 3Dmol.js : chargement, styles, mesures, cadrage, export, libération),
│   │                              # MolarMassCalculator (via moteur nexus-mass)
│   ├── projects/                  # ProjectsPage, ProjectDetailPage (autosave 900 ms), AddToProjectButton
│   ├── library/, home/, settings/ # bibliothèque ; tableau de bord (statuts de modules vérifiés) ; paramètres (profil, capacités, modules & moteurs)
│   └── placeholders/              # ComingSoonPage (simulations, matériaux, biolab, assistant), NotFoundPage
├── i18n/                          # fr.ts (source de vérité des libellés), index.ts (useDict, fmtNumber, fmtDate, fmtBytes)
├── scientific/                    # couche métier, sans React
│   ├── elementRepository.ts       # ElementRepository (lit @data/periodic-table/elements.json)
│   ├── moleculeRepository.ts      # MoleculeRepository (index + import dynamique des fiches @data/reference-compounds/records/*.json)
│   ├── formula.ts (formula-v1), mass.ts (mass-v1), sdf.ts, electrons.ts
│   ├── moleculeParser.ts (parser-v1), moleculeValidator.ts (validator-v1), propertyCalculator.ts
│   └── engines/
│       ├── massEngine.ts          # nexus-mass 1.0.0 (L1) : enveloppe mass-v1 + formula-v1 sous le contrat ScientificEngine
│       ├── structureEngine.ts     # nexus-structure-check 1.0.0 (L1) : enveloppe parser-v1 + validator-v1
│       └── registry.ts            # EngineRegistry de l'application ; moteurs prévus (rdkit-js, equation-balancer) via plannedEngine
├── services/
│   ├── network.ts                 # useOnline, detectWebGL, useMediaQuery
│   └── capabilities.ts            # detectCapabilities, recommendProfile, PROFILE_EFFECTS
├── storage/                       # db.ts (IndexedDB nexus-lab v1), projects.ts, history.ts, settings.ts (normalizePreferences)
├── styles/                        # tokens.css (palette Arkanos), base.css, components.css
└── tests/                         # setup, pages.smoke.test.tsx, modules.test.ts, datasets.test.ts
```

Les types partagés sont importés depuis `@nexus-lab/domain` ; les contrats de calcul depuis `@nexus-lab/simulation-contracts`.

## 4. Flux de données

```
scripts/fetch-*.mjs (build time, réseau PubChem ≤ 5 req/s) ──► scientific-data/**/*.json (versionnés, datés)
scripts/build-manifests.mjs ───────────────────────────────► scientific-data/manifests/*.json (provenance, SHA-256)
                                                                     │  alias @data/*
                          elementRepository / moleculeRepository (lecture seule, typée @nexus-lab/domain)
                                                                     │
   features/* ──► engines/registry (ScientificEngine → EngineResult + CalculationMetadata) ──► components (Prop, StatusBadge, CalculationMeta)
              └─► scientific/* (Result<T>) pour les fonctions sans calcul (recherche, filtres, segments de formule)
                                                                     │
                          storage/* (IndexedDB) ◄── projets, historique, préférences (écriture locale uniquement)
```

- **Navigation** : `/`, `/elements`, `/elements/comparer`, `/elements/:z`, `/molecules`, `/molecules/:id`, `/bibliotheque`, `/projets`, `/projets/:id`, `/parametres`, `/simulations`, `/materiaux`, `/biolab`, `/assistant`, `*`.
- **PWA** : `vite-plugin-pwa` (`generateSW`, `registerType: "prompt"`), précache de tous les assets du build (86 entrées ≈ 1,78 Mo), stratégie `NetworkFirst` réservée au domaine PubChem (non utilisée par l'interface dans cette version).
- **État** : React local + contextes (préférences, toasts). Sélection du comparateur en `sessionStorage`. Pas de store global (Zustand non introduit : aucun besoin démontré).

## 5. Moteurs et modules

| Moteur | Version | Niveau | Enveloppe | Disponible |
|---|---|---|---|---|
| `nexus-mass` | 1.0.0 | L1 | formula-v1 + mass-v1 | oui |
| `nexus-structure-check` | 1.0.0 | L1 | parser-v1 + validator-v1 | oui |
| `rdkit-js` | 0.0.0 | L2 | — (prévu phase 2) | **non** |
| `equation-balancer` | 0.0.0 | L1 | — (prévu phase 3) | **non** |

| Module | Statut déclaré | Moteurs requis | Prérequis plateforme | Phase |
|---|---|---|---|---|
| periodic-table | available | — | — | 1 |
| molecules | available | nexus-mass, nexus-structure-check | — (3D optionnelle) | 1 |
| library | available | — | — | 1 |
| projects | available | — | indexedDb | 1 |
| settings | available | — | — | 1 |
| simulations | planned | equation-balancer | wasm | 3 |
| materials, biolab | planned | — | — | 4 |
| assistant | planned | — | — | 5 |

Le statut **effectif** affiché peut être dégradé en `disabled` (moteur ou capacité manquants) ; un module `planned` n'est jamais promu. Vérifié par `src/tests/modules.test.ts`.

## 6. Correspondance avec la cible du cahier des charges (§3.2)

| Paquet cible | Où vit le code aujourd'hui | Extraction prévue |
|---|---|---|
| `packages/domain` | **existe** | — |
| `packages/simulation-contracts` | **existe** | — |
| `packages/chemistry` | `apps/web/src/scientific/{formula,mass,electrons,sdf}.ts` | phase 2 (avec les tests de référence) |
| `packages/molecular-engine` | `apps/web/src/scientific/{moleculeParser,moleculeValidator,engines/*}.ts` | phase 2 (arrivée de RDKit.js en Worker) |
| `packages/visualization` | `apps/web/src/features/molecules/Viewer2D.tsx`, `Viewer3D.tsx` | phase 2 |
| `packages/storage` | `apps/web/src/storage/*` | phase 4 (second backend de stockage : Capacitor/Tauri) |
| `packages/data-sources` | `scripts/fetch-*.mjs` (build time) | phase 2 (recherche PubChem en ligne optionnelle → `ScientificDataProvider`) |
| `packages/ui`, `design-system` | `apps/web/src/components/*`, `styles/*` | phase 4 (seconde application) |
| `packages/i18n` | `apps/web/src/i18n/*` | à l'ajout de la locale `en` |
| `packages/test-fixtures` | fiches `@data/reference-compounds/records/*.json` utilisées directement | phase 2 |
| `apps/android`, `apps/desktop` | — | phase 4, après build et test réels (ADR-0005) |
| `apps/api` | — | phase 5, facultatif (§11) |

## 7. Modèle de données local (IndexedDB `nexus-lab`, version 1)

| Store | Clé | Index | Contenu |
|---|---|---|---|
| `projects` | `id` | `by-updated` | `Project { schemaVersion:1, id, title, description, notes, items[{id, kind:"element"|"molecule", ref, label, addedAt}], archived, createdAt, updatedAt, log[] }` |
| `history` | `id` (`kind:ref`) | `by-viewed` | `HistoryEntry { kind, ref, label, viewedAt }` |
| `settings` | `key` | — | `{ key:"preferences", value: Preferences }` — lu via `normalizePreferences()` (champs inconnus ignorés, champs manquants complétés : migration douce) |

Bornes : titre 200, description 4 000, notes 50 000 caractères, 500 éléments par projet, journal de 100 événements. Les erreurs de quota remontent comme `fail("QUOTA")` et sont affichées, jamais silencieuses. Politique de migration de schéma : voir `TECHNICAL_SPEC.md` §5.

## 8. Accessibilité et interface

- Navigation clavier complète (liens, boutons natifs, `role="grid"/"gridcell"`, `aria-pressed`, `aria-live`, dialogues avec focus et Échap).
- Cibles tactiles ≥ 44 px, taille de texte réglable, animations réduites (préférence + `prefers-reduced-motion`).
- Mobile : vue « Automatique » du tableau périodique = liste sous 720 px (aucun défilement horizontal imposé), grille au-delà.
- La couleur n'est jamais le seul indicateur (famille en texte et `aria-label`, statut en badge textuel).

## 9. Tests (97 au total, voir `pnpm -r test`)

- `packages/simulation-contracts/src/contracts.test.ts` (8) : empreinte stable, métadonnées complètes, registre, moteur prévu.
- `apps/web` (89) : formule, masse, éléments, SDF, adaptateurs, **moteurs** (`engines.test.ts`), **modules/profils/préférences** (`modules.test.ts`), **manifestes de données** (`datasets.test.ts`, SHA-256 vérifiés), projets, rendu de toutes les pages.

Ce que les tests **ne couvrent pas** : installation PWA réelle, service worker, rendu WebGL, gestes tactiles, lecteurs d'écran — à vérifier dans un navigateur (procédure dans README).

## 10. Évolutions prévues

- Web Worker + RDKit.js derrière `MoleculeParser`/`MoleculeValidator` (phase 2) ; le contrat `ScientificEngine` (asynchrone, `AbortSignal`) est déjà en place.
- `ScientificDataProvider` (§9.2) pour la recherche PubChem en ligne optionnelle, avec cache daté et politique de débit.
- Extraction progressive des paquets du §6 ; `packages/storage` lors du second backend.
- Backend FastAPI facultatif (`/api/v1`, §11) uniquement pour calculs distants autorisés ou synchronisation chiffrée ; jamais requis pour les fonctions locales.
