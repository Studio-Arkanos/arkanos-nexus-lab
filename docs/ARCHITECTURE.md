# ARCHITECTURE — NEXUS LAB 0.10.0

Document de référence pour la structure du dépôt et les responsabilités de chaque partie. Les décisions structurantes sont consignées dans `docs/ADR/`. Le cahier des charges technique (v1.0) fixe la cible ; ce document décrit **ce qui existe réellement** à la version 0.10.0 et signale explicitement ce qui n'existe pas encore.

## 1. Principes (inchangés depuis 0.1.0, précisés par le cahier des charges §0.2)

1. **Local-first** : toutes les fonctions livrées marchent sans compte, sans serveur et sans connexion après installation. Les données scientifiques sont embarquées au build ; les projets vivent dans IndexedDB.
2. **Logique scientifique hors de l'interface** : les composants React n'effectuent aucun calcul chimique ; ils appellent des adaptateurs typés (`apps/web/src/scientific/`) ou des moteurs enregistrés (`engines/registry.ts`) qui renvoient un `Result<T>` ou un `EngineResult<T>` explicite.
3. **Pas d'estimation implicite** : une fonction non implémentée renvoie `unsupported: true` ; un moteur prévu renvoie `status: "unsupported"` avec métadonnées complètes ; l'interface affiche « non pris en charge » / « À venir ». Aucune approximation n'est jamais présentée comme équivalente à un moteur validé (ADR-0003).
4. **Provenance et traçabilité obligatoires** : chaque valeur affichée porte un statut `measured | database | computed | illustrative | unknown` ; chaque résultat de calcul porte ses métadonnées (moteur, version, niveau L0–L4, méthode, unités, hypothèses, limites, avertissements, empreinte SHA-256 de l'entrée, durée).
5. **Statut des modules vérifié à l'exécution** : un module n'est affiché « disponible » que si ses moteurs répondent `isAvailable() === true` et que ses prérequis de plateforme sont présents (ADR-0004).
6. **Modularité** : monorepo pnpm, paquets internes consommés en source, un module = un dossier `features/<module>/` + une entrée dans le registre des modules.
7. **Chargement différé et appareils modestes** : chaque route et chaque fiche molécule est un chunk ; 3Dmol.js (≈ 574 Ko / 164 Ko gzip) n'est chargé qu'à la demande, après un sondage WebGL non destructif ; profils de performance Essentiel / Standard / Avancé (ADR-0006, ADR-0007).

## 2. Arborescence réelle (0.6.0)

```
nexus-lab/
├── package.json                 # racine privée : scripts pnpm (dev, build, typecheck, test, data:*), packageManager pnpm@10.34.9
├── pnpm-workspace.yaml          # apps/*, packages/*
├── pnpm-lock.yaml               # verrou unique
├── .npmrc                       # engine-strict, save-exact
├── tsconfig.base.json           # strict, ES2022, DOM + WebWorker, résolution bundler
├── apps/
│   └── web/                     # application Web + PWA (@nexus-lab/web 0.10.0) — seule application existante
│       ├── index.html, public/  # coque HTML, favicon, icônes PWA
│       ├── vite.config.ts       # alias @ → src, @data → ../../scientific-data ; VitePWA (WASM pré-caché) ; worker ES ; __APP_VERSION__
│       ├── vitest.config.ts     # happy-dom, fake-indexeddb, doublure virtual:pwa-register
│       └── src/                 # voir §3
├── packages/
│   ├── domain/                  # @nexus-lab/domain — types partagés (éléments, molécules, provenance, Result, ModuleManifest)
│   ├── one-id-client/           # @nexus-lab/one-id-client — client Arkanos ONE ID sans dépendance (4 tests)
│   ├── simulation-contracts/    # @nexus-lab/simulation-contracts — niveaux L0–L4, CalculationMetadata, ScientificEngine,
│   │                            #   EngineRegistry, plannedEngine, utilitaires d'empreinte (8 tests)
│   ├── chemistry/               # @nexus-lab/chemistry — formula-v1, mass-v1, mass-composition-v1, electrons, SDF V2000 (parse + serialize), geometry3d, elementColors (9 tests)
│   ├── test-fixtures/           # @nexus-lab/test-fixtures — jeux de référence sourcés PubChem / NIST / COD (2 tests)
│   ├── data-sources/            # @nexus-lab/data-sources — contrat ScientificDataProvider, PubChemDataProvider avec cache daté & quota (3 tests)
│   ├── molecular-engine/        # @nexus-lab/molecular-engine — rdkit-js 1.0.0 (L2), nexus-mass 1.1.0, nexus-structure-check 1.0.0, runner Worker/direct (5 tests)
│   ├── reaction-engine/         # @nexus-lab/reaction-engine — safety guard, equation-balancer 1.0.0 (BigInt RREF), catalogue pédagogique, virtual-lab 1.0.0 (7 tests)
│   ├── materials-engine/        # @nexus-lab/materials-engine — 12 matériaux sourcés, crystal-lattice-solver 1.0.0 (L2, mailles 3D SDF V2000) (5 tests)
│   ├── biolab-engine/           # @nexus-lab/biolab-engine — safety guard, atlas cellulaire, B-ADN canonique, biolab-simulator 1.0.0 (L3) (6 tests)
│   ├── wetlab-engine/           # @nexus-lab/wetlab-engine — labo de chimie libre : verrerie, acido-basique exact, réactions, atelier de molécules, export MOL, organismes modèles, animations (wetlab-simulator 1.0.0, L1) (25 tests)
│   ├── assistant-engine/        # @nexus-lab/assistant-engine — safety guard unifié, nexus-assistant 1.0.0 (L1), glossaire, quiz, compte rendu (7 tests)
│   └── physics-engine/          # @nexus-lab/physics-engine — dimension-v1 (dimensions SI), uncertainty-v1 (GUM),
│                                #   physics-mechanics 1.0.0 (L1 : chute libre, balistique, pendule) (50 tests)
├── scientific-data/
│   ├── periodic-table/elements.json           # 118 éléments (PubChem, 2026-11-14)
│   ├── reference-compounds/index.json         # index des 30 composés
│   ├── reference-compounds/records/<slug>.json
│   └── manifests/                             # générés par scripts/build-manifests.mjs (provenance, SHA-256, versions)
├── scripts/                     # fetch-elements.mjs, fetch-molecules.mjs, build-3d-structures.mjs, build-manifests.mjs, make-icons.py, elements-fr.json
├── supabase/                    # migrations et rollbacks SQL nexus_lab_*
├── docs/                        # ARCHITECTURE, SCIENTIFIC_MODELS, DATA_SOURCES, SECURITY, DEPLOYMENT_CSP, ROADMAP, ADR/
├── README.md, TECHNICAL_SPEC.md, CONTRIBUTING.md, CHANGELOG.md, LICENSE
```

**Non créés volontairement** (cible §3.2 du cahier des charges, voir ADR-0001 et ADR-0005) : `apps/android`, `apps/desktop`, `apps/api`, `packages/{ui, design-system, visualization, storage, i18n}`. Chaque dossier sera créé à la première extraction qui le justifie (tableau de correspondance en §6).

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
│   ├── molecules/                 # MoleculeLibraryPage, MoleculeStudioPage (/molecules/atelier) + MoleculeEditor (SVG interactif 2D),
│   │                              # MoleculeDetailPage (stéréo L2 + composition massique), Viewer2D (SVG), Viewer3D + viewer3d/engine3dmol.ts,
│   │                              # MolarMassCalculator (via nexus-mass 1.1.0 + % massique)
│   ├── simulations/               # SimulationsPage (/simulations) : ReactionEngineTab (BigInt + stœchiométrie) et VirtualLabTab (5 expériences + SVG + CSV/JSON)
│   ├── materials/                 # MaterialsPage (/materiaux) : MaterialsCatalogTab (12 matériaux + comparateur) et CrystalLatticeTab (3D/2D + crystal-lattice-solver L2)
│   ├── biolab/                    # BioLabPage (/biolab) : BioAtlasTab (3 cellules + B-ADN + biomolécules) et BioSimulationsTab (4 modèles L3 + CSV + BioDisclosureCard)
│   ├── lab/                       # LabPage (/labo) : LabBench (verrerie animée), LabControls (espèces + instruments), LabReactions (indicateurs, titrage, rédox),
│   │                              # LabMoleculeBuilder (118 éléments, MOL V2000, lien ?atoms=), LabOrganisms (4 organismes modèles), LabAtlas (7 protocoles) + LabCharts/LabSchematic
│   ├── assistant/                 # AssistantPage (/assistant) : Q/R sourcée + délégation L1, glossaire multi-niveaux hors ligne, quiz & générateur de compte rendu .md
│   ├── projects/                  # ProjectsPage, ProjectDetailPage (autosave 900 ms), AddToProjectButton
│   ├── library/, home/, settings/ # bibliothèque ; tableau de bord (statuts de modules vérifiés) ; paramètres (profil, capacités, modules & moteurs)
│   └── placeholders/              # ComingSoonPage (repli générique), NotFoundPage
├── i18n/                          # fr.ts (source de vérité des libellés), index.ts (useDict, fmtNumber, fmtDate, fmtBytes)
├── scientific/                    # couche métier adaptatrice (sans React), adossée aux paquets @nexus-lab/*
│   ├── elementRepository.ts       # ElementRepository (lit @data/periodic-table/elements.json)
│   ├── moleculeRepository.ts      # MoleculeRepository (index + import dynamique des fiches @data/reference-compounds/records/*.json)
│   ├── {formula,mass,sdf,electrons,geometry3d,elementColors}.ts  # ré-exports de compatibilité vers @nexus-lab/chemistry
│   ├── {moleculeParser,moleculeValidator}.ts                     # ré-exports vers @nexus-lab/molecular-engine
│   ├── rdkit.worker.ts            # Web Worker module ES chargeant @rdkit/rdkit + RDKit_minimal.wasm (hors fil principal)
│   ├── rdkitWorkerClient.ts       # Client Worker navigateur + repli import dynamique paresseux Node/tests
│   ├── reaction.worker.ts         # Web Worker module ES pour equation-balancer & virtual-lab (avec 118 masses atomiques)
│   ├── reactionWorkerClient.ts    # Client Worker navigateur + repli direct Node/tests
│   ├── phase4.worker.ts           # Web Worker module ES pour crystal-lattice-solver & biolab-simulator
│   ├── phase4WorkerClient.ts      # Client Worker navigateur + repli direct Node/tests
│   ├── wetLabClient.ts            # Appel direct wetlab-simulator 1.0.0 (L1, thread principal — ADR-0013) + registre
│   ├── assistantClient.ts         # Instance nexus-assistant 1.0.0 (données embarquées) + connecteur distant facultatif désactivé par défaut
│   ├── pubchemClient.ts           # Instance PubChemDataProvider (@nexus-lab/data-sources) adossée à pubchemCacheStore
│   └── engines/
│       ├── massEngine.ts          # ré-export nexus-mass 1.1.0 (L1)
│       ├── structureEngine.ts     # ré-export nexus-structure-check 1.0.0 (L1)
│       └── registry.ts            # EngineRegistry : 9 moteurs opérationnels (nexus-mass, nexus-structure-check, rdkit-js, equation-balancer, virtual-lab, wetlab-simulator, crystal-lattice-solver, biolab-simulator, nexus-assistant)
├── services/
│   ├── network.ts                 # useOnline, detectWebGL, useMediaQuery
│   ├── oneid.ts                   # Synchronisation Arkanos ONE ID explicite
│   └── capabilities.ts            # detectCapabilities, recommendProfile, PROFILE_EFFECTS
├── storage/                       # db.ts (IndexedDB nexus-lab v3), projects.ts, history.ts, settings.ts, pubchemCache.ts, labReports.ts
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

- **Navigation** : `/`, `/elements`, `/elements/comparer`, `/elements/:z`, `/molecules`, `/molecules/atelier`, `/molecules/:id`, `/bibliotheque`, `/projets`, `/projets/:id`, `/parametres`, `/simulations`, `/materiaux`, `/biolab`, `/assistant`, `*`.
- **PWA** : `vite-plugin-pwa` (`generateSW`, `registerType: "prompt"`), précache de tous les assets du build dont `RDKit_minimal.wasm` (90 entrées ≈ 9,25 Mio, `maximumFileSizeToCacheInBytes: 10 Mio`), stratégie `NetworkFirst` réservée aux appels PubChem en ligne optionnels.
- **État** : React local + contextes (préférences, toasts). Sélection du comparateur en `sessionStorage`. Pas de store global (Zustand non introduit : aucun besoin démontré).

## 5. Moteurs et modules

| Moteur | Version | Niveau | Enveloppe | Disponible |
|---|---|---|---|---|
| `nexus-mass` | 1.1.0 | L1 | formula-v1 + mass-v1 + mass-composition-v1 | oui |
| `nexus-structure-check` | 1.0.0 | L1 | parser-v2 + validator-v2 | oui |
| `rdkit-js` | 1.0.0 | L2 | `@rdkit/rdkit@2026.9.2` (Web Worker + `AbortSignal`) | oui (si WASM actif) |
| `equation-balancer` | 1.0.0 | L1 | RREF exact `BigInt` + garde-fou sécurité (Web Worker) | oui |
| `virtual-lab` | 1.0.0 | L3 | 5 expériences virtuelles reproductibles (Web Worker) | oui |
| `crystal-lattice-solver` | 1.0.0 | L2 | mailles idéales + SDF V2000 + densité CODATA 2022 (Web Worker) | oui |
| `biolab-simulator` | 1.0.0 | L3 | 4 modèles éducatifs abstraits + garde-fou sécurité (Web Worker) | oui |
| `nexus-assistant` | 1.0.0 | L1 | glossaire multi-niveaux + citations + délégation L1 + garde-fou | oui |

| Module | Statut déclaré | Moteurs requis | Prérequis plateforme | Phase |
|---|---|---|---|---|
| periodic-table | available | — | — | 1 |
| molecules | available (v2.0.0) | nexus-mass, nexus-structure-check (rdkit-js L2 utilisé si WASM présent) | — (3D & WASM vérifiés à l'exécution) | 2 |
| simulations | available (v1.0.0) | equation-balancer, virtual-lab | — | 3 |
| materials | available (v1.0.0) | crystal-lattice-solver | — | 4 |
| biolab | available (v1.0.0) | biolab-simulator | — | 4 |
| assistant | available (v1.0.0) | nexus-assistant | — | 5 |
| library | available | — | — | 1 |
| projects | available | — | indexedDb | 1 |
| settings | available | — | — | 1 |

Le statut **effectif** affiché peut être dégradé en `disabled` (moteur ou capacité manquants) ; un module `planned` n'est jamais promu. Vérifié par `src/tests/modules.test.ts`.

## 6. Correspondance avec la cible du cahier des charges (§3.2)

| Paquet cible | Où vit le code aujourd'hui | Extraction / État |
|---|---|---|
| `packages/domain` | **existe** | Phase 1 |
| `packages/one-id-client` | **existe** | `0.4.0` |
| `packages/simulation-contracts` | **existe** | Phase 1 |
| `packages/chemistry` | **existe** (`@nexus-lab/chemistry`) | **extrait en `0.5.0`** |
| `packages/molecular-engine` | **existe** (`@nexus-lab/molecular-engine`) | **extrait en `0.5.0`** |
| `packages/data-sources` | **existe** (`@nexus-lab/data-sources`) | **extrait en `0.5.0`** |
| `packages/test-fixtures` | **existe** (`@nexus-lab/test-fixtures`) | **extrait en `0.5.0`** |
| `packages/visualization` | `apps/web/src/features/molecules/{Viewer2D,Viewer3D,viewer3d/*}.tsx` | phase 4 (coques natives) |
| `packages/storage` | `apps/web/src/storage/*` | phase 4 (second backend de stockage : Capacitor/Tauri) |
| `packages/ui`, `design-system` | `apps/web/src/components/*`, `styles/*` | phase 4 (seconde application) |
| `packages/i18n` | `apps/web/src/i18n/*` | à l'ajout de la locale `en` |
| `apps/android`, `apps/desktop` | — | phase 4, après build et test réels (ADR-0005) |
| `apps/api` | — | phase 5, facultatif (§11) |

## 7. Modèle de données local (IndexedDB `nexus-lab`, version 3)

| Store | Clé | Index | Contenu |
|---|---|---|---|
| `projects` | `id` | `by-updated` | `Project { schemaVersion:1, id, title, description, notes, items[{id, kind:"element"|"molecule", ref, label, addedAt}], ownerId, syncedClientUpdatedAt, archived, createdAt, updatedAt, log[] }` |
| `history` | `id` (`kind:ref`) | `by-viewed` | `HistoryEntry { kind, ref, label, viewedAt }` |
| `settings` | `key` | — | `{ key:"preferences", value: Preferences }` — lu via `normalizePreferences()` (migration douce) |
| `pubchemCache` | `cacheKey` (`cid:<n>`) | `by-query`, `by-cachedAt` | `CachedCompoundEntry` — cache daté (30 jours) de la recherche PubChem en ligne optionnelle |

Bornes : titre 200, description 4 000, notes 50 000 caractères, 500 éléments par projet, journal de 100 événements. Les erreurs de quota remontent comme `fail("QUOTA")` et sont affichées, jamais silencieuses. Politique de migration de schéma : voir `TECHNICAL_SPEC.md` §5.

## 8. Accessibilité et interface

- Navigation clavier complète (liens, boutons natifs, `role="grid"/"gridcell"`, `aria-pressed`, `aria-live`, dialogues avec focus et Échap).
- Cibles tactiles ≥ 44 px, taille de texte réglable, animations réduites (préférence + `prefers-reduced-motion`).
- Mobile : vue « Automatique » du tableau périodique = liste sous 720 px (aucun défilement horizontal imposé), grille au-delà.
- La couleur n'est jamais le seul indicateur (famille en texte et `aria-label`, statut en badge textuel).

## 9. Tests (214 au total, voir `pnpm -r test`)

- `packages/simulation-contracts` (8) : empreinte stable, métadonnées complètes, registre, moteur prévu.
- `packages/one-id-client` (4) : session, enveloppe RPC, erreurs réseau/HTTP.
- `packages/chemistry` (9) : formule, masse molaire, pourcentages massiques, électrons, SDF parse + `serializeSdfV2000`.
- `packages/test-fixtures` (2) : cohérence des jeux de référence PubChem / NIST / COD.
- `packages/data-sources` (3) : recherche PubChem, cache local daté, hors ligne strict, débit.
- `packages/molecular-engine` (5) : `rdkit-js` L2 (SMILES, MOL V2000/V3000, CIP R/S & E/Z, CoordGen 2D, SVG dark, InChI `unsupported`, `AbortSignal`), `nexus-mass 1.1.0`, `nexus-structure-check`.
- `packages/reaction-engine` (7) : équilibrage `BigInt` (dont redox `MnO4^- + Fe^2+`), conservation, catalogue 14 réactions, refus équations impossibles/sous-déterminées, blocage sécurité, 5 expériences Virtual Lab + export CSV.
- `packages/materials-engine` (5) : 12 matériaux sourcés, exactitude géométrique et densité théorique (Cu CFC, Si diamant, NaCl halite, Ti HC), validation et `AbortSignal`.
- `packages/biolab-engine` (6) : garde-fou sécurité biologique, cinétique de Michaelis-Menten + CSV, osmose van 't Hoff, code génétique 64 codons, bilan respiratoire scolaire + B-ADN PDB/SDF, `AbortSignal`.
- `packages/assistant-engine` (7) : garde-fou unifié, délégation `equation-balancer` & `nexus-mass`, recherche éléments/molécules/matériaux, glossaire 3 niveaux, aveu `out-of-scope`, quiz & compte rendu, `AbortSignal`.
- `packages/wetlab-engine` (25) : pH par électroneutralité (HCl 0,1 M → 1,00 ; NaOH 0,1 M → 13,00 ; demi-neutralisation acétique ≈ pKa), conservation de la masse et équilibre de charge, précipitation Cu(OH)₂, rédox Fe/Cu²⁺, dégagement de CO₂, estérification K ≈ 4, titrage + équivalence interpolée, indicateurs (hélianthine, BBT acide/base, phénolphtaléine), conductivité, atelier de molécules (Hill, masse, RDBE, familles), export MOL V2000, organismes modèles bornés + avertissements, animations déterministes, protocoles pédagogiques.
- `packages/physics-engine` (50) : conversions dimensionnelles exactes (1 in = 0,0254 m, 36 km/h = 10 m/s, 25 °C = 298,15 K), refus des additions entre dimensions différentes, propagation GUM (somme en quadrature, produit relatif, `k` = 2), écriture des mesures sans biais binaire, chute libre (`t = 2,0188 s` pour 20 m), balistique (portée à 45° = `v²/g`, propriété d'angle complémentaire), pendule (`T = 2,0061 s` pour `L = 1 m`, erreur de linéarisation `θ₀²/16`), déterminisme et refus d'entrées invalides.
- `apps/web` (154) : adaptateurs, 10 moteurs, modules/profils/préférences, manifestes SHA-256, stockage & migrations IndexedDB `v1→v2→v3`, rendu de toutes les pages dont `MoleculeStudioPage`, `SimulationsPage`, `LabPage`, `MaterialsPage`, `BioLabPage`, `AssistantPage` et `PhysicsPage`.

Ce que les tests **ne couvrent pas** : installation PWA réelle, exécution réelle des Workers en navigateur complet, rendu WebGL, gestes tactiles, lecteurs d'écran — à vérifier dans un navigateur (procédure dans README).

## 10. Évolutions prévues

- **Stabilisation universelle (Phase 7)** : tests navigateur réel / mobile, extraction de `packages/storage` et `packages/ui` lors du portage Android/Desktop (ADR-0005), API FastAPI facultative (`/api/v1`) et locale anglaise (`en`).
