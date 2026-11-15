# ADR-0010 — Phase 3 : Reaction Engine (BigInt exact) et Virtual Lab en Web Worker

- **Statut** : acceptée
- **Date** : 2026-11-15
- **Auteurs** : équipe NEXUS LAB (Studio-Arkanos)

## Contexte

La phase 3 du cahier des charges technique (§5.3, §5.4, §6.3, §10.2, §16) et du prompt maître (§5–§6) prévoit le module **Reaction Engine** (équilibrage d'équations, conservation des éléments et des charges, catalogue pédagogique sûr) et le **Virtual Lab** (expériences numériques prédéfinies, instruments visuels, graphiques, journal, export CSV/JSON).

Deux risques scientifiques et de sécurité doivent être maîtrisés dès la conception :
1. **Erreurs d'arrondi en virgule flottante** lors de la résolution du noyau d'une matrice stœchiométrique sur des équations redox ou organiques complexes.
2. **Confusion entre équilibre mathématique et faisabilité réelle**, ainsi que risque de soumission d'espèces explosives, toxiques ou de requêtes opératoires (synthèse, purification, protocole).

## Décision

1. **Extraction dans un paquet dédié `@nexus-lab/reaction-engine`** (`packages/reaction-engine/`) consommé en source par `apps/web` :
   - **Garde-fou sécurité (`safety.ts`)** exécuté avant tout parsing ou calcul : refus explicite des termes opératoires (`synthèse`, `recette`, `protocole`, `purifier`, `concentrer`, …) et des substances dangereuses ou réglementées.
   - **Solveur `equation-balancer 1.0.0` (niveau `L1`)** fondé sur une élimination de Gauss-Jordan exacte en **arithmétique rationnelle `BigInt`** (`Ax = 0`, réduction par PPCM/PGCD aux plus petits entiers strictement positifs) avec vérification post-calcul élément par élément et de la charge électrique globale. Refus explicite des systèmes impossibles (`nullité = 0`), sous-déterminés (`nullité > 1`) ou à espèce inversée (`coeff ≤ 0`).
   - **Catalogue pédagogique (`CURATED_REACTIONS`)** de 14 transformations scolaires sûres et sourcées, sans aucune condition opératoire.
   - **Moteur `virtual-lab 1.0.0` (niveaux `L1` / `L3`)** implémentant 5 expériences déterministes et reproductibles (`density-identification`, `aqueous-dilution`, `ph-pedagogical`, `phase-change-water`, `mass-conservation`), exportables en CSV et JSON et enregistrables dans le journal local (`labReportsStore`).
2. **Isolation en Web Worker** (`apps/web/src/scientific/reaction.worker.ts` + `reactionWorkerClient.ts`) : exécution hors fil principal dans le navigateur, repli direct synchrone/async dans Node/Vitest sans Worker, support complet d'`AbortSignal` et de `CalculationMetadata`.
3. **Interface dédiée `/simulations`** (`SimulationsPage`, module `simulations` promu à `available` `1.0.0`) : bandeaux d'avertissement permanents distinguant explicitement équilibre mathématique ≠ faisabilité thermodynamique/cinétique et rappelant le caractère strictement simulé des mesures virtuelles. Le stockage local reste sur IndexedDB `v3` (les comptes rendus sont stockés dans le magasin `settings` sous la clé bornée `lab_reports_v1` afin d'éviter toute migration destructive).

## Conséquences

- **Positives** : zéro erreur d'arrondi sur des équations redox complexes (ex. `MnO4^- + 5 Fe^2+ + 8 H+ -> Mn^2+ + 5 Fe^3+ + 4 H2O`) ; garde-fou sécurité testable unitairement ; aucune dépendance tierce lourde ajoutée (40 Ko pour `reaction.worker.js`, `SimulationsPage` 24 Ko différés).
- **Limites assumées** : l'équilibreur ne se prononce jamais sur la spontanéité thermodynamique (`ΔG°`) ou la cinétique ; les expériences virtuelles utilisent des modèles idéaux documentés dans `SCIENTIFIC_MODELS.md` ; `crystal-lattice-solver` (Phase 4) prend le relais comme moteur `planned` de démonstration.
