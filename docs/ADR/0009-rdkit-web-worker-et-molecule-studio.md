# ADR-0009 — RDKit.js en Web Worker, extraction des paquets Phase 2 et Molecule Studio

- **Statut** : acceptée
- **Date** : 2026-11-15
- **Contexte** : Phase 2 (Molecule Studio — cahier des charges §3.2, §6.2, §9.2)

## Contexte

En version `0.4.1`, la chimio-informatique s'arrêtait au niveau `L1` (`nexus-mass 1.0.0`, `nexus-structure-check 1.0.0` limité au SDF/MOL V2000) : les formats SMILES, MOL V3000, la génération de coordonnées 2D, la validation de valence, l'aromaticité, la stéréochimie et la masse exacte renvoyaient `unsupported: true`. Par ailleurs, les modules chimiques et utilitaires de test vivaient encore dans `apps/web/src/scientific/`.

Le cahier des charges exige :
1. un moteur chimio-informatique réel exécuté en **Web Worker** (`EngineContext.signal`, statuts `pending / running / cancelled`), sans figer le fil principal ;
2. l'extraction des paquets réutilisables (`@nexus-lab/chemistry`, `@nexus-lab/test-fixtures`, `@nexus-lab/data-sources`, `@nexus-lab/molecular-engine`) ;
3. un atelier moléculaire 2D interactif (dessin, import SMILES/MOL/SDF, validation continue, exports MOL/SVG/PNG, sauvegarde en projet) ;
4. une recherche PubChem en ligne strictement optionnelle, respectant les quotas (≤ 4–5 req/s) et le mode hors ligne via un cache local daté ;
5. l'absence totale d'estimation silencieuse sur les capacités non couvertes.

## Décision

1. **Moteur chimio-informatique `@rdkit/rdkit@2026.9.2` (MinimalLib WASM, licence BSD-3-Clause)** :
   - Chargement exclusif dans un Web Worker module ES (`apps/web/src/scientific/rdkit.worker.ts`) côté navigateur ; repli en import dynamique paresseux côté Node/Vitest (aucun JS RDKit chargé sur le fil principal dans un navigateur supportant `Worker`).
   - Précache du fichier `RDKit_minimal.wasm` (~7,1 Mio / ~2,45 Mio gzippé) dans `vite-plugin-pwa` (`maximumFileSizeToCacheInBytes = 10 Mio`) pour un fonctionnement 100 % hors ligne après installation.
   - Capacités L2 livrées : parsing SMILES et MOL/SDF (V2000 et V3000), génération de coordonnées 2D (CoordGen), hydrogènes implicites/explicites, validation chimique (capture des journaux `rdApp.error`), masse exacte monoisotopique (`CalcExactMolWt`), SMILES canonique, InChI/InChIKey, descripteurs 2D (TPSA, Crippen CLogP, HBD/HBA, liaisons rotatives, cycles, fraction sp³), stéréochimie CIP `(R)/(S)` et `(E)/(Z)` (`get_stereo_tags`), rendu vectoriel SVG adapté au thème sombre Arkanos (`themeRdkitSvgDark`).
   - **Limites explicitement conservées** : l'entrée `InChI=...` et la génération locale de conformères 3D (ETKDG/MMFF absents de RDKit MinimalLib) ne sont **pas** simulées et renvoient `unsupported: true` avec explication.
2. **Extraction des 4 paquets internes** :
   - `@nexus-lab/chemistry` : formule (`formula-v1`), masse & pourcentage massique (`mass-v1`, `mass-composition-v1`), électrons, SDF V2000 (parseur et sérialiseur `serializeSdfV2000`), géométrie 3D, palette partagée `elementColors`.
   - `@nexus-lab/test-fixtures` : jeux de référence sourcés PubChem / NIST / COD (sans dépendance vers `apps/web`).
   - `@nexus-lab/data-sources` : contrat `ScientificDataProvider`, cache abstrait et implémentation `PubChemDataProvider` (pause minimale 250 ms entre requêtes, timeout 9 s, `AbortSignal`, cache 30 jours, mode hors ligne strict).
   - `@nexus-lab/molecular-engine` : `rdkit-js 1.0.0` (L2), `nexus-mass 1.1.0` (avec pourcentages massiques), `nexus-structure-check 1.0.0`, exécuteur Web Worker avec annulation (`createWorkerRdkitRunner` / `createDirectRdkitRunner`).
3. **Stockage IndexedDB `v3`** (`apps/web/src/storage/db.ts`) : ajout non destructif du store `pubchemCache` (index `by-query`, `by-cachedAt`), avec repli mémoire si IndexedDB est indisponible.
4. **Rendu SVG sécurisé sans `dangerouslySetInnerHTML`** : la prévisualisation SVG générée par RDKit dans Molecule Studio est affichée via `<img src="data:image/svg+xml;charset=utf-8,...">` afin de préserver la règle zéro `dangerouslySetInnerHTML` dans le code applicatif (XSS impossible par script SVG).

## Conséquences

- Les capacités de niveau L2 sont vérifiées au démarrage par `rdkitEngine.isAvailable()` (ADR-0004) et ne figurent comme opérationnelles que si WebAssembly répond.
- Une en-tête CSP de production doit autoriser `'wasm-unsafe-eval'` et `worker-src 'self'` (documenté dans `docs/DEPLOYMENT_CSP.md`).
- Les futurs moteurs coûteux (équilibrage matriciel d'équations, simulations) réutiliseront la même infrastructure Web Worker + `AbortSignal`.
