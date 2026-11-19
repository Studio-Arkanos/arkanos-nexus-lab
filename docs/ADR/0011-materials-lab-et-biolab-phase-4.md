# ADR-0011 — Phase 4 : Materials Lab (L2) et BioLab éducatif abstrait (L0/L3) en Web Worker

- **Statut** : acceptée
- **Date** : 2026-11-15
- **Références** : cahier des charges technique v1.0 (§5.5, §5.6, §6.2, §6.3, §10), prompt maître (§7, §8), ADR-0001, ADR-0003, ADR-0004, ADR-0005, ADR-0009, ADR-0010.

## Contexte

La phase 4 du plan d'exécution couvre :
1. **Materials Lab (`/materiaux`)** : fiches sourcées de matériaux courants (métaux, semi-conducteurs, céramiques, polymères, composites), comparateur avec unités/conditions/provenance, et solveur/visualiseur 3D de mailles cristallines (`crystal-lattice-solver` L2) en refusant strictement toute extrapolation de propriété macroscopique (module d'Young, résistance, conductivité) depuis une maille seule.
2. **BioLab (`/biolab`)** : modèles strictement pédagogiques et abstraits du vivant (organisation cellulaire, double hélice B-ADN idéalisée, biomolécules de référence, cinétique enzymatique, osmose, traduction génétique scolaire, bilan énergétique cellulaire), sans aucun test de composé sur organisme, diagnostic clinique, posologie ou protocole biologique.
3. Les coques natives Android (Capacitor) et bureau (Tauri 2) mentionnées pour la phase 4 dans la feuille de route initiale restent soumises à l'ADR-0005 : dans cet environnement dépourvu de `cargo`, `rustc`, `sdkmanager` et `ANDROID_HOME`, elles ne sont ni échafaudées à vide ni annoncées comme disponibles.

## Décision

1. **Extraction de deux paquets dédiés** (`packages/materials-engine/` et `packages/biolab-engine/`), consommés en source conformément à l'ADR-0001 et testés indépendamment sous Vitest :
   - `@nexus-lab/materials-engine` (`0.1.0`) : catalogue de 12 matériaux de référence sourcés (`CRC Handbook`, `CODATA 2022`, `COD`, `NIST WebBook`, `ASM/ASTM`, `Shannon 1976`) avec séparation stricte entre cristallins (`crystalLattice !== null`) et non-cristallins (`silice-vitreuse`, `pehd`, `ptfe`, `cfrp-epoxy` à `crystalLattice: null`) ainsi que des champs explicitement `null` lorsque non définis ; et solveur déterministe **`crystal-lattice-solver 1.0.0`** (niveau `L2`, réseaux `sc`, `bcc`, `fcc`, `diamond`, `hcp`, `rocksalt`, constante d'Avogadro SI 2019, génération 3D SDF V2000 et densité cristallographique théorique).
   - `@nexus-lab/biolab-engine` (`0.1.0`) : garde-fou sécurité actif (`safety.ts` bloquant agents pathogènes, toxines, CRISPR/clonage, culture cellulaire, diagnostics et posologies), atlas de 3 archétypes cellulaires schématiques (`eukaryote-animal`, `eukaryote-plant`, `prokaryote`) avec fiche de transparence normalisée (`BioModelDisclosure` en 7 champs), générateur d'hélice B-ADN canonique pédagogique (`buildCanonicalBdnaPdb` + `buildCanonicalBdnaSdf`), liens vers 5 biomolécules PubChem vérifiées, et moteur **`biolab-simulator 1.0.0`** (niveau `L3`, 4 scénarios déterministes prédéfinis + export CSV).
2. **Isolation en Web Worker (`phase4.worker.ts` + `phase4WorkerClient.ts`)** : les deux moteurs s'exécutent dans un Web Worker ES dédié côté navigateur avec prise en charge d'`AbortSignal` et repli synchrone/asynchrone strictement identique pour les tests Vitest/Node.
3. **Réutilisation du Studio 3D (`Viewer3D` / `Viewer2D`)** : le rendu 3D des mailles cristallines (avec rayons ioniques Shannon pour `rocksalt`) et de l'hélice B-ADN idéalisée réutilise `Viewer3D` (et son repli `Viewer2D` hors WebGL) via un badge d'origine explicite.
4. **Coques natives** : l'ADR-0005 demeure en vigueur ; ni `apps/android` ni `apps/desktop` ne sont créés sans outillage ni build réel vérifié.

## Conséquences

- Les modules `materials` et `biolab` passent au statut `available` (`1.0.0`) dans `apps/web/src/app/modules.ts` et sont activés dans le routeur et le menu latéral (`/materiaux`, `/biolab`).
- Le registre applicatif des moteurs (`apps/web/src/scientific/engines/registry.ts`) passe à **7 moteurs opérationnels** vérifiés à l'exécution (`nexus-mass`, `nexus-structure-check`, `rdkit-js`, `equation-balancer`, `virtual-lab`, `crystal-lattice-solver`, `biolab-simulator`).
- Seul le module `assistant` (Phase 5) demeure `planned` dans l'application.
- Les comptes rendus de cristallographie et BioLab s'enregistrent dans `labReportsStore` (IndexedDB `settings.lab_reports_v1`).
