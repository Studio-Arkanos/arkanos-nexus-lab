# TECHNICAL_SPEC — NEXUS LAB 0.9.0

Spécification technique **de l'existant** (ce document décrit ce qui est implémenté et vérifié à la version 0.9.0 ; la cible complète est le cahier des charges technique v1.0 ; les écarts restants sont listés en §9). Documents liés : `docs/ARCHITECTURE.md`, `docs/SCIENTIFIC_MODELS.md`, `docs/DATA_SOURCES.md`, `docs/SECURITY.md`, `docs/DEPLOYMENT_CSP.md`, `docs/ROADMAP.md`, `docs/ADR/`.

## 1. Périmètre et plateformes

| Plateforme | État 0.9.0 | Vérification |
|---|---|---|
| Web (navigateurs evergreen) | livrée | `pnpm -r typecheck && pnpm -r test && pnpm build` + CI GitHub Actions (`.github/workflows/ci.yml`) |
| PWA installable, hors ligne | livrée (build de production) | service worker généré (`dist/sw.js`, 107 entrées ≈ 9,51 Mio dont `RDKit_minimal.wasm` et Web Workers) ; vérification navigateur réel recommandée (`README.md` §6) |
| Android (Capacitor), ARMv7 | **non livrée** | différée faute d'outillage Android SDK/Rust — ADR-0005 |
| Windows / Linux (Tauri 2) | **non livrée** | différée faute d'outillage Rust/Cargo — ADR-0005 |
| API FastAPI `/api/v1` | **non livrée** (facultative) | facultative et hors cœur applicatif ; synchronisation facultative existante via Arkanos ONE ID / Supabase |

## 2. Pile technique (versions verrouillées dans `pnpm-lock.yaml`)

| Rôle | Paquet | Version | Licence | Justification |
|---|---|---|---|---|
| Gestionnaire | pnpm (corepack) | 10.34.9 | MIT | workspaces, `.npmrc` (`engine-strict=true`, `save-exact=true`) |
| Langage | typescript | 5.9.3 | Apache-2.0 | dernière 5.x ; mode strict intégral |
| UI | react, react-dom | 19.3.1 | MIT | — |
| Routage | react-router-dom | 7.18.5 | MIT | chargement différé (`React.lazy`) |
| Build | vite | 8.3.8 (Rolldown) | MIT | `worker.format: "es"`, précache WASM |
| Plugin React | @vitejs/plugin-react | 6.3.0 | MIT | — |
| PWA | vite-plugin-pwa + workbox-window | 2.0.0 / 7.4.1 | MIT | `maximumFileSizeToCacheInBytes: 10 MiB` |
| IndexedDB | idb | 8.0.4 | ISC | base locale `nexus-lab` v3 |
| Chimio-informatique WASM | @rdkit/rdkit (MinimalLib) | 2026.9.2 | BSD-3-Clause | exécuté en Web Worker (`rdkit.worker.ts`) ; aucun JS RDKit sur le thread UI |
| 3D | 3dmol | 2.5.5 | BSD-3-Clause | chargé à la demande via `viewer3d/engine3dmol.ts` (3 tentatives) ; repli 2D expliqué si CSP/WebGL bloqué |
| Polices | @fontsource/orbitron, rajdhani, share-tech-mono | 5.3.0 | SIL OFL 1.1 | auto-hébergées, aucun CDN |
| Tests | vitest, happy-dom, fake-indexeddb | 4.1.12 / 21.0.4 / 6.2.8 | MIT / MIT / Apache-2.0 | Node 20 → vitest 4 + happy-dom |

Non introduits : Zod, Zustand, TanStack Query, Three.js, Capacitor, Tauri, FastAPI.

Prérequis : Node ≥ 20.19, pnpm ≥ 10 (`engines` + `engine-strict`).

## 3. Structure du dépôt

Monorepo pnpm (`apps/*`, `packages/*`), paquets internes consommés en source (ADR-0001) :
- `apps/web` (`@nexus-lab/web` `0.9.0`) : application React/Vite/PWA.
- `packages/domain` (`@nexus-lab/domain`) : types scientifiques partagés, `Result<T>`, `ModuleManifest`.
- `packages/one-id-client` (`@nexus-lab/one-id-client`) : client Arkanos ONE ID sans dépendance d'exécution.
- `packages/simulation-contracts` (`@nexus-lab/simulation-contracts`) : niveaux `L0–L4`, `CalculationMetadata`, `ScientificEngine`, `EngineRegistry`, `plannedEngine`.
- `packages/chemistry` (`@nexus-lab/chemistry` `0.1.0`) : `formula-v1`, `mass-v1`, `mass-composition-v1`, couches électroniques, SDF V2000 (parse + `serializeSdfV2000`), géométrie 3D, `elementColors`.
- `packages/data-sources` (`@nexus-lab/data-sources` `0.1.0`) : contrat `ScientificDataProvider`, `InMemoryCompoundCache`, `PubChemDataProvider` (pause ≥ 250 ms, timeout 9 s, `AbortSignal`, cache 30 jours).
- `packages/molecular-engine` (`@nexus-lab/molecular-engine` `0.1.0`) : `rdkit-js 1.0.0` (L2), `nexus-mass 1.1.0`, `nexus-structure-check 1.0.0`, exécuteurs Worker/direct, `themeRdkitSvgDark`.
- `packages/reaction-engine` (`@nexus-lab/reaction-engine` `0.1.0`) : `safety.ts`, `equationParser.ts`, `equation-balancer 1.0.0` (L1, algèbre rationnelle exacte `BigInt`), catalogue pédagogique (`CURATED_REACTIONS`), `virtual-lab 1.0.0` (L1/L3, 5 expériences reproductibles).
- `packages/materials-engine` (`@nexus-lab/materials-engine` `0.1.0`) : 12 matériaux de référence sourcés (`CURATED_MATERIALS`) et solveur géométrique `crystal-lattice-solver 1.0.0` (L2, réseaux `sc/bcc/fcc/diamond/hcp/rocksalt`).
- `packages/biolab-engine` (`@nexus-lab/biolab-engine` `0.1.0`) : garde-fou sécurité biologique, 3 modèles cellulaires abstraits, B-ADN canonique (PDB/SDF), `biolab-simulator 1.0.0` (L3, 4 scénarios éducatifs + export CSV).
- `packages/wetlab-engine` (`@nexus-lab/wetlab-engine` `0.1.0`) : labo de chimie libre — 5 verreries, 7 instruments, 22 espèces (`VESSELS`, `LAB_TOOLS`, `SPECIES`), équilibre acido-basique exact (`acidBase.ts`), réactions (`reactions.ts`), atelier de molécules (`moleculeBuilder.ts`), export MOL du schéma (`labware.ts`), organismes modèles (`organism.ts`), animations déterministes (`animation.ts`) et moteur `wetlab-simulator 1.0.0` (L1, thread principal, ADR-0013).
- `packages/assistant-engine` (`@nexus-lab/assistant-engine` `0.1.0`) : garde-fou unifié (`safety.ts`), moteur `nexus-assistant 1.0.0` (L1, délégation déterministe + citations embarquées), glossaire multi-niveaux (`SCIENTIFIC_GLOSSARY`), banque d'entraînement (`QUIZ_BANK`) et générateur de compte rendu (`buildReportDraft`).
- `packages/test-fixtures` (`@nexus-lab/test-fixtures` `0.1.0`) : jeux de référence PubChem / NIST / COD pour les tests des paquets.
- `scientific-data/`, `scripts/`, `supabase/`, `docs/`.

## 4. Contrats de calcul (cahier des charges §6)

### 4.1 Niveaux et `CalculationMetadata`

Niveaux `L0–L4` et interface `ScientificEngine<I, O>` définis dans `packages/simulation-contracts/src/index.ts`. Tout calcul renvoie `EngineResult<O>` accompagné de `CalculationMetadata` (`calculationId`, `engine`, `engineVersion`, `method`, `modelLevel`, `status`, `inputHash` SHA-256, `units`, `assumptions`, `limitations`, `warnings`, `createdAt`, `durationMs`).

### 4.2 Moteurs livrés (0.9.0)

| id | version | niveau | exécution | entrée | sortie & garanties |
|---|---|---|---|---|---|
| `nexus-mass` | 1.1.0 | L1 | synchrone/async (< 5 ms) | `{ formula: string }` (≤ 200 car.) | `MolarMassResult` (g/mol 3 déc., composition massique % 2 déc.) ; refus si masse absente, avertissement IUPAC / charge |
| `nexus-structure-check` | 1.0.0 | L1 | synchrone/async (< 5 ms) | `{ text: string, format? }` (≤ 2 Mio) | validation topologique SDF/MOL V2000 |
| `rdkit-js` | 1.0.0 | L2 | **Web Worker** (`rdkit.worker.ts` + `AbortSignal`) | `{ text, format?, regenerateCoords?, svgTheme? }` | SMILES & MOL V2000/V3000, CoordGen 2D, validation chimique, masse exacte, CIP `(R)/(S)` & `(E)/(Z)`, descripteurs 2D, SVG dark ; **InChI en entrée et 3D ETKDG refusés (`unsupported: true`)** |
| `equation-balancer` | 1.0.0 | L1 | **Web Worker** (`reaction.worker.ts` + `AbortSignal`) | `{ equation: string }` (≤ 500 car., ≤ 12 espèces) | RREF exact sur `Q(BigInt)` (atomes + charge totale), masses stœchiométriques ; garde-fou sécurité actif ; distinction mathématique ≠ faisabilité |
| `virtual-lab` | 1.0.0 | L3 | **Web Worker** (`reaction.worker.ts` + `AbortSignal`) | `{ experimentId, params }` | 5 expériences numériques déterministes, courbes XY, tableaux, CSV/JSON ; avertissement modèle idéalisé |
| `crystal-lattice-solver` | 1.0.0 | L2 | **Web Worker** (`phase4.worker.ts` + `AbortSignal`) | `{ system, a_A, c_A?, primarySymbol, ... }` | géométrie exacte de mailles (`sc`, `bcc`, `fcc`, `diamond`, `hcp`, `rocksalt`), SDF V2000, APF, `ρ_th` CODATA 2022 ; refus strict d'extrapolation macroscopique |
| `biolab-simulator` | 1.0.0 | L3 | **Web Worker** (`phase4.worker.ts` + `AbortSignal`) | `{ scenarioId, params }` | 4 scénarios éducatifs abstraits (Michaelis-Menten, osmose van 't Hoff, code génétique 64 codons, respiration/fermentation), export CSV, garde-fou sécurité strict |
| `wetlab-simulator` | 1.0.0 | L1 | synchrone (< 5 ms, thread principal, `wetLabClient.ts`) | `{ experiment: { vesselId, steps[], tools[], targetTemperatureC?, modelOrganismId? }, moleculeAtoms? }` | pH par électroneutralité exacte (bissection 80 it.), conductivité simplifiée, 5 réactions stœchiométriques (précipitation, rédox, CO₂, estérification K ≈ 4, neutralisation), courbe de titrage + équivalence, atelier de molécules (formule de Hill, masse, RDBE, familles), organismes modèles bornés **(aucune donnée de toxicité)**, animations déterministes, exports CSV/JSON |
| `nexus-assistant` | 1.0.0 | L1 | synchrone/async local + délégation L1 (`assistantClient.ts`) | `{ query, level }` | explications multi-niveaux ancrées dans les données embarquées, délégation exacte à `nexus-mass` et `equation-balancer`, aveu `out-of-scope`, garde-fou sécurité unifié ; connecteur distant désactivé par défaut |

### 4.3 Exécution asynchrone et Web Workers (§6.3)

- `apps/web/src/scientific/rdkit.worker.ts` & `rdkitWorkerClient.ts` : isolent `@rdkit/rdkit` + `RDKit_minimal.wasm` (7,39 Mio) hors du fil principal dans le navigateur, avec repli dynamique `import("@rdkit/rdkit")` dans les environnements sans `Worker` (Vitest/Node).
- `apps/web/src/scientific/reaction.worker.ts` & `reactionWorkerClient.ts` : isolent `equation-balancer` (avec table des 118 masses atomiques) et `virtual-lab` hors du fil principal dans le navigateur.
- `apps/web/src/scientific/phase4.worker.ts` & `phase4WorkerClient.ts` : isolent `crystal-lattice-solver` et `biolab-simulator` hors du fil principal dans le navigateur.
- `apps/web/src/scientific/wetLabClient.ts` : appelle `wetlab-simulator` **directement** (sans Worker) — le calcul complet d'un mélange, courbe de titrage incluse, reste sous 5 ms ; la sérialisation du jeu des 118 éléments vers un Worker coûterait plus cher que le calcul (ADR-0013 §1).

## 5. Données, stockage et synchronisation (§7, §8)

- **IndexedDB `nexus-lab` version 3** (`apps/web/src/storage/db.ts`) :
  - `projects` : projets locaux `schemaVersion: 1`, `ownerId`, `syncedClientUpdatedAt` (ajoutés sans perte en migration `v1 → v2`), index `by-updated`.
  - `history` : historique de consultation borné à 60 entrées, index `by-viewed`.
  - `settings` : préférences utilisateur (lues par `normalizePreferences()`) et journal des comptes rendus de réactions/labo virtuel/labo de chimie (`lab_reports_v1`, borné à 25 entrées).
  - `pubchemCache` (ajouté en `v3`) : cache daté (30 jours) des composés récupérés via `PubChemDataProvider`, index `by-cachedAt` et `by-query`.
- **Formats d'échange** : `nexus-lab.project`, `nexus-lab.projects-bundle` (≤ 200 projets, JSON validé sans exécution, 2 Mio max) ; exports Molecule Studio `.mol` (V2000), `.svg`, `.png` ; exports Virtual Lab `.csv` et `.json` ; exports Labo de chimie `.csv` (mesures, titrage), `.json` (rapport) et `.mol` (motif schématique).
- **Synchronisation optionnelle Arkanos ONE ID** (`apps/web/src/services/oneid.ts` + `@nexus-lab/one-id-client` + `supabase/migrations/nexus_lab_0001_projects.sql` & `0002`) : strictement facultative et manuelle ; la copie locale gagne en cas de conflit.

## 6. Données scientifiques (§9)

- Jeux embarqués versionnés avec manifestes SHA-256 : `nexus-lab.elements` (118 éléments, PubChem 2026-11-14) et `nexus-lab.molecules.initial-library` (30 composés, PubChem + géométries NIST/COD/Shannon, 2026-11-14).
- Recherche distante PubChem optionnelle (`PubChemDataProvider`) : déclenchée uniquement sur clic utilisateur dans Molecule Studio, soumise au quota ≥ 250 ms, timeout 9 s, strictement désactivée hors ligne (cache local uniquement).
- Statuts de provenance obligatoires : `measured`, `database`, `computed`, `illustrative`, `unknown`.

## 7. Modules (§3.3, §5)

Registre `apps/web/src/app/modules.ts` ; statut effectif résolu via `resolveModuleStatus()`. Modules `available` en `0.9.0` : `periodic-table` (1.1.0), `molecules` (2.0.0), `simulations` (1.0.0, Phase 3), `materials` (1.0.0, Phase 4), `biolab` (1.0.0, Phase 4), `assistant` (1.0.0, Phase 5), `lab` (1.0.0, Phase 6 — `/labo`, `requiresEngines: ["wetlab-simulator"]`), `library` (1.0.0), `projects` (1.0.0), `settings` (1.1.0).

## 8. Performance et sécurité (§10, §12)

- **Profils de performance** : Essentiel / Standard / Avancé (`capabilities.ts`, ADR-0006/0007).
- **CSP et déploiement** (`docs/DEPLOYMENT_CSP.md`) : requiert `script-src 'self' 'wasm-unsafe-eval'`, `worker-src 'self'`, `img-src 'self' data: blob:`, `connect-src 'self' https://pubchem.ncbi.nlm.nih.gov` (+ origine ONE ID optionnelle / endpoint IA utilisateur optionnel) et type MIME `application/wasm`. Aucun `'unsafe-eval'` JavaScript requis pour le cœur applicatif ; prévisualisation SVG RDKit via `<img src="data:image/svg+xml;charset=utf-8,...">` (zéro `dangerouslySetInnerHTML`).
- **Garde-fou sécurité Phases 3 à 6** (`packages/reaction-engine/src/safety.ts`, `packages/biolab-engine/src/safety.ts`, `packages/assistant-engine/src/safety.ts`) : filtrage bloquant sur les termes opératoires, substances dangereuses/réglementées, agents pathogènes, toxines, édition génétique, culture cellulaire, posologies et diagnostics ; le Labo de chimie n'expose qu'une liste fermée de 22 espèces inoffensives et n'affiche aucune quantité pratique ni condition opératoire ; aucun protocole ni condition expérimentale réelle dans le code ou les données.
- **Indicateurs §19** : non mesurés sur appareil physique ARMv7 dans l'environnement de build sans navigateur.

## 9. Écarts connus avec le cahier des charges (au 2026-11-21)

| Exigence | État 0.9.0 | Référence |
|---|---|---|
| Arborescence complète §3.2 | 11 paquets partagés extraits ; `ui`, `design-system`, `visualization`, `storage`, `i18n` différés aux coques natives / i18n `en` | ADR-0001, ARCHITECTURE §6 |
| Android / bureau | non construits (différés — absence SDK Android / Rust) | ADR-0005 |
| API FastAPI `/api/v1` | facultative, non déployée (cœur 100 % autonome hors ligne ; sync optionnelle via Arkanos ONE ID) | ROADMAP |
| Entrée `InChI=...` et conformères 3D locaux (ETKDG/MMFF) | non supportés par RDKit MinimalLib (`unsupported: true`) | SCIENTIFIC_MODELS §6.4 |
| Locale `en` | infrastructure i18n prête, dictionnaire `en` différé | ROADMAP phase 5 |
| Mesures de performance sur appareils réels §19 | non mesurées en sandbox | §8 |
