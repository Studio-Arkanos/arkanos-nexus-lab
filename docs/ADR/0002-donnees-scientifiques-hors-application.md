# ADR-0002 — Jeux de données scientifiques hors de l'application, versionnés séparément

- **Statut** : acceptée — 2026-11-14
- **Portée** : données, provenance, versionnage

## Contexte

Les jeux de données (118 éléments PubChem, 30 composés de référence) vivaient dans `src/data/` de l'application. Le cahier des charges demande un dossier `scientific-data/` (§3.2), une provenance complète (§9.4 : source, date, licence, transformations, vérification) et des **versions de jeux de données distinctes de la version de l'application** (§14).

## Décision

1. Déplacer les données dans `scientific-data/periodic-table/` et `scientific-data/reference-compounds/` ; l'application y accède par l'alias `@data/*` (Vite, Vitest, tsconfig).
2. La **version d'un jeu de données est sa date de récupération** (`retrievedAt`/`generatedAt`, ISO 8601), indépendante du SemVer de l'application et des versions de moteurs.
3. `scripts/build-manifests.mjs` génère `scientific-data/manifests/*.json` : identifiant, version, schéma, source, licence, politique de débit PubChem, transformations appliquées par NEXUS LAB, état de vérification (`automated-checks` — aucune revue humaine indépendante n'est revendiquée), empreintes SHA-256 de chaque fichier. Les manifestes sont versionnés dans git ; un test (`apps/web/src/tests/datasets.test.ts`) échoue si un fichier de données change sans régénération.
4. Les types de provenance (`ScientificSource.transformations`, `verification`) sont ajoutés au domaine ; les champs restent optionnels pour ne pas invalider les fichiers existants.

## Conséquences

- Mise à jour des données = `pnpm data:elements` / `pnpm data:molecules` puis `pnpm data:manifests`, et mention dans `CHANGELOG.md` (section « Données »).
- Les données restent embarquées dans le bundle (hors ligne garanti) ; une distribution séparée (téléchargement à la demande) reste possible sans changer les consommateurs.
- Rejeté : base SQLite/WASM embarquée (poids et complexité non justifiés pour 148 enregistrements).
