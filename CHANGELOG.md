# CHANGELOG — NEXUS LAB

Format inspiré de *Keep a Changelog* ; versionnage sémantique. Les dates sont en UTC.

## [Non publié]

### Modifié
- `CONTRIBUTING.md` §7 : convention de publication et de journal des modifications dans le
  dossier Google Drive « Nexus Lab » (archive par version, changelog numéroté par
  modification, copie du `CHANGELOG.md`, spécifications, index). Aucun changement de code.

## [0.2.0] — 2026-11-14 — Monorepo, contrats de calcul, registre de modules

Alignement sur le cahier des charges technique v1.0 (étapes A–D de sa §20). Aucune fonctionnalité de 0.1.0 retirée ; toutes les pages, données et tests existants conservés.

### Ajouté
- **Monorepo pnpm** (`pnpm@10.34.9`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.npmrc` engine-strict/save-exact, `tsconfig.base.json`) — ADR-0001.
- **`@nexus-lab/domain`** (`packages/domain`) : types partagés issus de `src/scientific/types.ts`, plus `VerificationStatus`, `ScientificSource.transformations/verification`, `ModuleManifest`, `ModuleStatus`, `PlatformRequirement`.
- **`@nexus-lab/simulation-contracts`** (`packages/simulation-contracts`) : `ModelLevel` L0–L4, `CalculationStatus`, `CalculationMetadata` (§6.1), `ScientificEngine` (§6.2), `EngineResult`, `EngineRegistry`, `plannedEngine`, `stableStringify`/`sha256Hex` (Web Crypto, sentinelle `sha256-unavailable`), `startMetadata`/`finishMetadata`/`isCompleteMetadata` ; 8 tests — ADR-0003.
- **Moteurs** (`apps/web/src/scientific/engines/`) : `nexus-mass 1.0.0` (L1, enveloppe formula-v1 + mass-v1, avertissements charge ignorée / éléments sans masse atomique standard IUPAC) ; `nexus-structure-check 1.0.0` (L1, enveloppe parser-v1 + validator-v1) ; registre applicatif avec `rdkit-js` et `equation-balancer` déclarés **prévus** (indisponibles) ; `OPERATIONAL_ENGINE_IDS` vérifié par test.
- **Registre des modules** (`apps/web/src/app/modules.ts`, `useModules`) : manifestes §3.3, statut effectif résolu à l'exécution (moteurs + capacités), affiché sur l'accueil et dans les Paramètres — ADR-0004.
- **Profils de performance** (`services/capabilities.ts`) : détection des capacités, recommandation Essentiel/Standard/Avancé, choix manuel persistant, effets réels documentés (3D jamais automatique, anticrénelage désactivé en Essentiel) — ADR-0006.
- **Bloc « Méthode et limites »** (`components/CalculationMeta.tsx`) sous le calculateur de masse molaire : moteur, version, niveau, méthode, unités, hypothèses, limites, avertissements, statut, durée, empreinte SHA-256.
- **Manifestes de données** : `scripts/build-manifests.mjs` → `scientific-data/manifests/{index,periodic-table.manifest,reference-compounds.manifest}.json` (provenance, transformations, vérification, politique de débit, SHA-256) ; test de concordance des empreintes — ADR-0002.
- Paramètres : panneau **Performance** (profil, recommandation motivée, capacités détectées) et panneau **Modules et moteurs** ; vue « Automatique » du tableau périodique (liste sous 720 px).
- `normalizePreferences()` : lecture tolérante des préférences stockées (migration douce 0.1.0 → 0.2.0).
- Documentation : `TECHNICAL_SPEC.md`, `CONTRIBUTING.md`, `docs/ADR/0001`–`0006`, `docs/ARCHITECTURE.md` réécrit pour le monorepo, `SCIENTIFIC_MODELS` §7–§10, `DATA_SOURCES` (manifestes), `ROADMAP` alignée sur §16.
- Tests : 97 au total (8 contrats + 89 application), dont `engines.test.ts` (11), `modules.test.ts` (10), `datasets.test.ts` (4), 2 tests de rendu supplémentaires.

### Modifié
- Application déplacée dans `apps/web/` (`git mv`, sans réécriture) ; `package.json` → `@nexus-lab/web` 0.2.0 ; scripts à la racine (`pnpm dev/build/preview/typecheck/test/data:*`).
- Données déplacées dans `scientific-data/` (alias `@data/*`) ; scripts de récupération et d'icônes mis à jour en conséquence.
- Imports `@/scientific/types` → `@nexus-lab/domain`.
- Dépendance explicite `workbox-window 7.4.1` (requise par `virtual:pwa-register/react`, révélée par la résolution stricte de pnpm).
- `Viewer3D` : anticrénelage piloté par le profil.

### Supprimé
- `package-lock.json` (remplacé par `pnpm-lock.yaml`).

### Non vérifié dans cet environnement (inchangé)
- Installation PWA, service worker hors ligne, rendu WebGL, gestes tactiles, lecteurs d'écran : aucun navigateur disponible — procédure manuelle dans `README.md` §6.
- Android (Capacitor) et bureau (Tauri 2) : **non construits, non testés** (ADR-0005).

## [0.1.0] — 2026-11-14 — MVP (Phase 0 + Phase 1)

### Ajouté
- **Socle** : Vite 8 + React 19 + TypeScript 5.9 (strict), react-router 7, PWA (vite-plugin-pwa 2, Workbox, mise à jour sur demande), IndexedDB via idb 8, Vitest 4 + happy-dom + fake-indexeddb, polices Orbitron/Rajdhani/Share Tech Mono auto-hébergées, design tokens Arkanos (`tokens.css`), composants UI de base, icônes SVG inline, i18n (dictionnaire `fr` complet, `en` déclaré non disponible).
- **Données** : `scripts/fetch-elements.mjs` → `src/data/elements.json` (118 éléments PubChem, récupérés le 2026-11-14T14:32:54Z, noms français curés, groupe/période/bloc déterministes) ; `scripts/fetch-molecules.mjs` → bibliothèque de 30 molécules (propriétés, SDF 2D, conformère 3D quand disponible, 2026-11-14T14:33:57Z) ; `scripts/make-icons.py` → icônes PWA.
- **Moteur scientifique** (`src/scientific/`) : types avec statuts de provenance, `parseFormula` (formula-v1), `molarMass` (mass-v1), `parseSdf` V2000 (parser-v1), `electronShells`, `ElementRepository`, `MoleculeRepository`, `MoleculeParser` (SDF/MOL uniquement), `MoleculeValidator` (structurel ; valence/stéréo non pris en charge), `PropertyCalculator` (masse molaire, comptages).
- **Module 01 — Atomes** : tableau périodique 18 colonnes + vue liste, recherche (accents ignorés), filtres famille/état/période/groupe/bloc, légende, comparateur (max 4, `sessionStorage`), fiche élément complète (identité, physique, atomique, électronique, configuration, modèle de Bohr pédagogique, provenance), navigation précédent/suivant.
- **Module 02 — Molécules** : bibliothèque (cartes, catégories, recherche locale), fiche molécule (identité, identifiants copiables, propriétés PubChem, structure 2D SVG, 3D 3Dmol.js chargée à la demande avec repli 2D automatique, provenance), calculateur de masse molaire.
- **Module 09 — Projets** : création, édition avec sauvegarde automatique (900 ms, état affiché), ajout d'éléments/molécules depuis les fiches, notes, journal, archivage, duplication, suppression confirmée, export JSON/Markdown, export groupé, import validé (fichier unique ou groupé).
- **Module 08 — Bibliothèque** : provenance des jeux de données, références, historique de consultation.
- **Accueil** : modules disponibles / à venir, projets récents, derniers éléments et molécules consultés, stockage, connexion, mises à jour.
- **Paramètres** : taille du texte, animations réduites, vue par défaut du tableau, style 3D, langue (anglais désactivé), stockage et caches, diagnostic (service worker, WebGL, IndexedDB, navigateur, versions des données), confidentialité, à propos/licences, suppression des données locales.
- **Pages « À venir »** pour Simulations, Matériaux, BioLab, Assistant (sans bouton factice) ; page 404 ; ErrorBoundary.
- **Tests** : 62 tests dans 7 fichiers (formule, masse, éléments, SDF, adaptateurs, projets, rendu de toutes les pages).
- **Documentation** : README, ARCHITECTURE, SCIENTIFIC_MODELS, DATA_SOURCES, SECURITY, ROADMAP, CHANGELOG, LICENSE (MIT).

### Décisions
- Vitest 4 et happy-dom retenus car vitest 5 / jsdom 31 exigent Node ≥ 22 (environnement : Node 20.20.2).
- RDKit.js, Three.js, recherche PubChem en ligne, éditeur moléculaire, réactions, laboratoire virtuel, matériaux, BioLab, assistant, backend : **reportés** (voir ROADMAP.md).
- `parseFormula` refuse les charges ambiguës du type `SO42-` (chiffre collé au signe) plutôt que de deviner.
- Vite 8 (Rolldown) : regroupement des chunks via `advancedChunks` (l'ancienne forme objet de `manualChunks` n'est plus acceptée).

### Résultats de vérification (2026-11-14)
- `npm run typecheck` : 0 erreur.
- `npm test` : 7 fichiers, 62 tests passants (durée ≈ 7 s).
- `npm run build` : réussi ; 83 entrées précachées (1 758 Kio) ; avertissement Rolldown sur un `eval` interne à 3Dmol.js (documenté dans SECURITY.md).
- `npm run dev` : serveur opérationnel sur 0.0.0.0:5173 ; toutes les routes et modules servis (HTTP 200).

### Non vérifié dans cet environnement (aucun navigateur disponible)
- Installation PWA réelle, fonctionnement hors ligne du service worker, rendu WebGL/3Dmol, gestes tactiles, lecteurs d'écran, affichage sur appareil physique. Commandes pour vérifier : `npm run build && npm run preview`, puis ouvrir http://localhost:4173 dans Chrome/Edge (installation), couper le réseau (hors ligne), ouvrir `/molecules/eau` (3D).
