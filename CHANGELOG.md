# CHANGELOG — NEXUS LAB

Format inspiré de *Keep a Changelog* ; versionnage sémantique. Les dates sont en UTC.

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
