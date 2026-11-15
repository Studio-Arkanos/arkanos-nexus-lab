# ROADMAP — NEXUS LAB

Les phases suivent le **cahier des charges technique v1.0 (§16)**, qui précise le prompt maître. Une fonction n'est déclarée « livrée » que lorsqu'elle est opérationnelle, testée et documentée. Priorités : P0 = socle local, tableau périodique, stockage, PWA ; P1 = Molecule Studio ; P2 = réactions, labo virtuel, matériaux, BioLab ; P3 = assistant, API, services distants. Aucune fonction P2/P3 ne retarde un P0 stable.

## Phase 0 — Audit et fondations ✅ (2026-11-14)

- Audit environnement (Node 20.20.2, npm 10.8.2, Debian 13, 2 vCPU / ~2 Go, réseau PubChem OK), audit du dépôt (projet vierge, extrait de la charte visuelle ARKANOS.SYS).
- Choix et vérification des dépendances (versions, licences, compatibilité Node 20), configuration Vite 8 + TypeScript strict + Vitest + PWA.
- Scripts de données reproductibles, design tokens, i18n, types scientifiques, couche de stockage.

## Phase 1 — MVP ✅ livré en 0.1.0 (ce dépôt)

Critères d'acceptation (§20 du prompt maître) — état réel :

| Critère | État | Preuve |
|---|---|---|
| Ouverture sur téléphone et ordinateur | ⚠️ à confirmer manuellement | mise en page responsive (barre inférieure < 900 px, latérale au-delà) ; non testée sur appareil physique dans cet environnement (aucun navigateur disponible) |
| Adaptation aux tailles d'écran | ✅ code | grilles fluides, tableau périodique défilable horizontalement, vue liste mobile |
| PWA installable | ⚠️ à confirmer manuellement | manifest + icônes + service worker générés au build (`dist/sw.js`, `manifest.webmanifest`) ; installation à vérifier dans Chrome/Edge/Safari |
| 118 éléments affichés | ✅ testé | `pages.smoke.test.tsx` : 118 `gridcell` |
| Recherche par nom et symbole | ✅ testé | `elements.test.ts` |
| Fiche élémentaire sourcée | ✅ testé | source PubChem + date + statut par propriété |
| Données indisponibles signalées | ✅ testé | `null` → « Donnée indisponible » |
| Sélection d'une molécule de la bibliothèque | ✅ testé | 30 molécules, recherche locale |
| Visualisation sans fausse représentation | ✅ | 2D depuis coordonnées PubChem, 3D marquée « conformère calculé » |
| Vue de secours sans 3D | ✅ testé | repli 2D sans WebGL (happy-dom) et sans conformère (NaCl) |
| Création et sauvegarde d'un projet local | ✅ testé | `projects.test.ts`, test de rendu |
| Projets accessibles après rechargement | ✅ (IndexedDB) | persistance testée avec fake-indexeddb ; à confirmer en navigateur réel |
| Fonctions en cache disponibles hors ligne | ⚠️ à confirmer manuellement | précache Workbox de 83 entrées ; test hors ligne à faire en navigateur |
| Erreurs réseau / données gérées | ✅ | pages d'erreur explicites, `Result` partout, ErrorBoundary |
| Boutons avec action réelle ou désactivés | ✅ testé | pages « À venir » sans bouton ; « Construire une molécule » marqué À venir |
| Tests principaux passants | ✅ | 62 tests / 7 fichiers |
| Limites scientifiques documentées | ✅ | SCIENTIFIC_MODELS.md |
| Aucune procédure dangereuse | ✅ | SECURITY.md, liste fermée de molécules |

Reste à faire pour clore formellement la phase 1 : vérification manuelle sur un téléphone et un ordinateur (installation, hors ligne, gestes 3D, lecteur d'écran) — voir CHANGELOG « Non vérifié ».

## Consolidation 0.2.0 — alignement sur le cahier des charges ✅ (2026-11-14)

- Monorepo pnpm (`apps/web`, `packages/domain`, `packages/simulation-contracts`, `scientific-data/`, `docs/ADR/`) — ADR-0001, ADR-0002.
- Contrat `ScientificEngine` + métadonnées obligatoires ; moteurs `nexus-mass` et `nexus-structure-check` ; moteurs prévus déclarés indisponibles — ADR-0003.
- Registre de modules à statut vérifié ; profils de performance ; manifestes de données avec SHA-256 — ADR-0004, ADR-0006.
- Documentation : `TECHNICAL_SPEC.md`, `CONTRIBUTING.md`, 6 ADR.
- **Non fait, volontairement** : `apps/android`, `apps/desktop`, `apps/api` et les paquets sans contenu réel (ADR-0001, ADR-0005).

## 0.3.0 — Studio 3D ✅ (2026-11-14)

- Visualiseur 3D refondu (adaptateur `engine3dmol.ts`, repli 2D expliqué et réversible, survol, mesures, étiquettes, rotation automatique, projection, plein écran, export PNG, clavier, cadrage déterministe) — ADR-0007.
- Schéma 2 des fiches : `sdf3dOrigin`, bloc `geometry` ; H₂ et NaCl construits à partir de mesures NIST / COD ; palette partagée 2D/3D ; 103 tests.
- **Non fait, volontairement** : génération de conformères locale (OpenChemLib évalué puis retiré), surfaces/orbitales, recherche PubChem en ligne (toujours désactivée).

## Phase 2 — Molecule Studio (en cours, P1)

0. Prérequis d'architecture : premier moteur coûteux ⇒ exécution en **Web Worker** (`EngineContext.signal`, statuts `pending/running/cancelled`), extraction de `packages/molecular-engine` et `packages/chemistry`, jeux de tests de référence (`packages/test-fixtures`) avec source, unité, arrondi.

1. Intégration de **RDKit.js** (WASM, BSD-3) dans un Web Worker : SMILES/InChI → structure, génération de coordonnées 2D, validation de valence, stéréochimie de base. `MoleculeParser`/`MoleculeValidator` gardent leurs signatures ; les `unsupported` actuels deviennent des résultats.
2. Éditeur moléculaire simple (atomes, liaisons, charges) sur mobile et desktop, avec validation en continu.
3. Import de fichiers MOL/SDF/SMILES (validation stricte, taille bornée) ; export MOL/SVG/PNG.
4. Recherche PubChem en ligne **optionnelle** (nom → CID → fiche), cache local daté, état hors ligne explicite, respect des quotas.
5. Propriétés calculées localement supplémentaires (masse exacte, composition massique) avec versions de modèle.
6. Guide de déploiement + en-têtes de sécurité (CSP) ; décision 3Dmol vs alternative selon la CSP.

## Phase 3 — Reaction Engine et Virtual Lab (P2)

- Équilibrage d'équations (méthode matricielle, conservation atomes/charges) ; distinction explicite « équation équilibrée ≠ réaction observée ».
- Base de réactions pédagogiques **prédéfinies**, sourcées, sans conditions opératoires.
- Laboratoire virtuel : scénarios abstraits (dissolution, changement d'état, mélange idéal) avec modèles versionnés et hypothèses affichées.

## Phase 4 — Materials Lab et BioLab (P2) · coques natives

- Fiches de matériaux courants (métaux, polymères, céramiques, semi-conducteurs) sourcées ; structures cristallines simplifiées en 3D.
- BioLab : visualisation de macromolécules publiques (PDB) via 3Dmol ; schémas pédagogiques (cellule, ADN) ; scénarios prédéfinis uniquement ; aucun protocole, aucune manipulation libre.
- Coques **Android (Capacitor)** et **bureau (Tauri 2)** : création de `apps/android` et `apps/desktop`, extraction de `packages/storage` (second backend) et `packages/ui`, matrice de tests sur appareils réels (dont un Android ARMv7 modeste) **avant toute annonce de compatibilité** (ADR-0005).

## Phase 5 — NEXUS AI et services facultatifs (P3)

- Assistant pédagogique local d'abord (contenus et fonctions de l'application, sources citées, limites déclarées, aucune génération de procédure) ; connexion distante facultative, documentée et désactivable.
- API FastAPI facultative `/api/v1` (format d'erreur §11.4) pour calculs distants autorisés et synchronisation chiffrée ; jamais requise pour les fonctions locales.
- i18n anglaise.

## Phase 6 — Stabilisation universelle

- Tests Windows, Linux, Android ; validation PWA outillée ; optimisation appareils modestes à partir de mesures réelles (indicateurs §19) ; audits sécurité et licences ; builds reproductibles ; tests de bout en bout (Playwright) et audit d'accessibilité outillé.

## Transversal (chaque phase)

- Mise à jour datée des jeux de données, CHANGELOG, tests, documentation des modèles.
- Revue de sécurité du contenu (SECURITY.md §1) avant toute nouvelle donnée ou fonction.
