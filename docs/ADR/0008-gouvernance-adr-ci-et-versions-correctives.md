# ADR-0008 — Régularisation des ADR, intégration continue et versionnement des lots Drive

- **Statut** : acceptée — 2026-11-15
- **Portée** : gouvernance documentaire (`docs/ADR/`), intégration continue (`.github/workflows/`), publications Drive (`CONTRIBUTING.md` §7), branche principale Git

## Contexte

1. Lors de la passation `ETAT-DU-LABO.md` (§3), deux écarts documentaires ont été relevés dans le dépôt 0.3.0 :
   - l'ADR-0007 (`0007-visualiseur-3d.md`) était absente de la table d'index `docs/ADR/README.md` ;
   - le point 3 de l'ADR-0006 (`0006-profils-de-performance.md`) avait été amendé sur place en 0.3.0, alors que la règle d'en-tête de `docs/ADR/README.md` stipule qu'une ADR acceptée n'est jamais modifiée sur le fond mais remplacée par une nouvelle ADR.
2. Le dépôt GitHub `Studio-Arkanos/arkanos-nexus-lab` vient d'être peuplé avec l'historique complet `0.1.0 → 0.4.0` (PR #1 fusionnée sur `main`, tags `v0.3.0` et `v0.4.0`) et ne disposait encore d'aucun workflow CI.
3. `ETAT-DU-LABO.md` (§7) laissait ouverte la convention de numéro pour un lot de maintenance documentaire ou CI au regard de la règle Drive « une version = une archive `releases/nexus-lab-<version>-sources.zip` ».

## Décision

1. **Maintien de l'immutabilité des ADR acceptées.** Le texte d'origine du point 3 de l'ADR-0006 (tel qu'adopté en 0.2.0 le 2026-11-14) est rétabli, complété uniquement par une mention de traçabilité en en-tête renvoyant vers l'ADR-0007 qui le remplace partiellement. L'ADR-0007 et la présente ADR-0008 sont ajoutées au registre `docs/ADR/README.md`. On conserve ainsi une règle stricte sans réécriture rétroactive des décisions passées.
2. **Intégration continue GitHub Actions.** Un workflow `.github/workflows/ci.yml` s'exécute sur tout `push` vers `main`, toute `pull_request` ciblant `main` et sur déclenchement manuel (`workflow_dispatch`). Il vérifie avec Node 20 et pnpm `10.34.9` (`packageManager`) : `pnpm install --frozen-lockfile`, `pnpm -r typecheck`, `pnpm -r test` et `pnpm build`.
3. **Numéro de correctif obligatoire pour chaque lot Drive.** Tout lot publié dans le dossier Drive « Nexus Lab » (même purement documentaire ou CI) reçoit au minimum un incrément de correctif SemVer (`x.y.z`, ici `0.4.1`), afin de garantir la bijection stricte `1 version = 1 archive releases/nexus-lab-<version>-sources.zip`.
4. **Branche principale unique : `main`.** Après intégration du bundle 0.4.0 via la PR #1, `main` porte l'historique complet et devient l'unique branche principale du dépôt (abandon d'un `master` séparé).

## Conséquences

- Le registre `docs/ADR/README.md` reflète fidèlement l'ensemble des ADR `0001` à `0008` et le remplacement partiel de `0006` par `0007`.
- Chaque contribution vers `main` fait l'objet d'une exécution automatisée (`typecheck`, tests unitaires et d'intégration, build PWA) en plus des vérifications locales.
- Chaque lot ultérieur (y compris les tests réels ONE ID, le déploiement PWA et la Phase 2 *Molecule Studio*) s'appuie sur ce socle et suit le même circuit GitHub + Drive (`CONTRIBUTING.md` §7).
