# CONTRIBUTING — NEXUS LAB

Règles de contribution dérivées du prompt maître et du cahier des charges technique (v1.0). Elles s'appliquent aux humains comme aux agents.

## 1. Prérequis

- Node ≥ 20.19, pnpm 10 via corepack :
  ```bash
  corepack enable                      # ou, sans droits système :
  corepack enable --install-directory ~/.local/bin && export PATH=~/.local/bin:$PATH
  pnpm -v                              # 10.34.9 attendu (packageManager)
  pnpm install                         # respecte pnpm-lock.yaml
  ```
- Commandes : `pnpm dev` · `pnpm -r typecheck` · `pnpm -r test` · `pnpm build` · `pnpm data:manifests`.

## 2. Principes non négociables (cahier des charges §0.2)

1. Une fonction annoncée fonctionne, sinon elle est marquée « À venir » / « Non disponible dans cette version ». Aucun bouton sans action.
2. Une illustration n'est jamais présentée comme un calcul : statut `illustrative` obligatoire.
3. Tout résultat de calcul passe par un **moteur enregistré** (`ScientificEngine`) et affiche méthode, hypothèses, unités, limites, version du moteur (`CalculationMeta`).
4. Toute donnée externe conserve sa provenance (source, date, licence, transformations).
5. Aucune valeur, API, fonction de bibliothèque ou statistique inventée : « donnée indisponible » si non vérifié.
6. Ne jamais coder une approximation et la présenter comme équivalente à un moteur validé : enregistrer un `plannedEngine()` à la place.
7. Sécurité par conception : aucun protocole, quantité, condition opératoire, synthèse, dosage, conseil médical, dans le code, les données, les tests ou la documentation.
8. Interface en français, chaînes uniquement via `useDict()` (`apps/web/src/i18n/fr.ts`).

## 3. Flux de travail

1. **Auditer avant de modifier** : lire les fichiers concernés, ne jamais écraser/supprimer sans raison technique justifiée dans le message de commit.
2. Décision structurante → nouvelle ADR dans `docs/ADR/` (numéro suivant, format Contexte/Décision/Conséquences, tableau du `README.md` mis à jour).
3. Nouveau moteur :
   - implémenter `ScientificEngine<I, O>` dans `apps/web/src/scientific/engines/` (ou futur `packages/molecular-engine`) ;
   - versionner le moteur indépendamment (`x.y.z`), documenter méthode et limites dans `docs/SCIENTIFIC_MODELS.md` ;
   - enregistrer dans `engines/registry.ts` et ajouter l'identifiant à `OPERATIONAL_ENGINE_IDS` **seulement** s'il est exécutable ;
   - tests de référence avec valeurs sourcées (source, unité, arrondi) dans un fichier `*.test.ts` voisin.
4. Nouveau module : entrée dans `apps/web/src/app/modules.ts` (manifeste complet, `status` honnête, `limits` explicites), route, libellés, test de rendu.
5. Nouvelle dépendance : rôle justifié, licence vérifiée sur le registre, version exacte (`save-exact`), ligne ajoutée au tableau de `TECHNICAL_SPEC.md` §2.
6. Données : ne jamais éditer `scientific-data/**/*.json` à la main ; relancer les scripts dans l'ordre `pnpm data:molecules` → `pnpm data:structures` → `pnpm data:manifests` (toute géométrie expérimentale ajoutée dans `scripts/experimental-geometries.json` doit porter valeur, unité, source, URL et date de consultation) ; décrire le changement dans `CHANGELOG.md`.

## 4. Définition de « terminé » (cahier des charges §13.4)

Une fonctionnalité est terminée quand :

- [ ] `pnpm -r typecheck` : 0 erreur ;
- [ ] `pnpm -r test` : tous les tests passent, les nouveaux cas sont couverts (dont les cas « non pris en charge ») ;
- [ ] `pnpm build` : succès ;
- [ ] l'interface indique le statut de chaque valeur et les limites ;
- [ ] clavier, contraste, cibles tactiles, texte agrandi vérifiés sur les nouveaux écrans ;
- [ ] documentation à jour (`README`, `TECHNICAL_SPEC`, `docs/*`, `CHANGELOG`) ;
- [ ] aucune promesse de compatibilité (Android, bureau, hors ligne) sans test réel documenté.

## 5. Style

- TypeScript strict, pas de `any` non justifié, `Result<T>` / `EngineResult<T>` plutôt que des exceptions pour les cas attendus.
- Composants React sans logique scientifique ; hooks pour l'état, adaptateurs pour le métier.
- CSS : tokens de `styles/tokens.css`, pas de couleurs en dur, pas d'animation décorative, la couleur n'est jamais le seul indicateur.
- Commits : préfixes `feat:`, `fix:`, `refactor:`, `docs:`, `data:`, `test:`, `chore:` ; message en français décrivant **ce qui a été vérifié** (commandes exécutées).

## 6. Rapport de livraison

Chaque étape livrée s'accompagne d'un rapport : fichiers créés/modifiés, commandes exécutées, tests réussis/échoués (nombres exacts), fonctions réellement opérationnelles, limites, prochaine étape. Ne jamais déclarer un build ou un test réussi sans l'avoir exécuté ; si une vérification est impossible dans l'environnement, le dire et donner la commande.

## 7. Publication et journal des modifications (Google Drive « Nexus Lab »)

Le dossier Google Drive **« Nexus Lab »** est l'archive de référence du projet hors
environnement de travail. Convention, appliquée à **chaque** mise à jour ou modification
du projet, sans exception :

1. `releases/nexus-lab-<version>-sources.zip` — archive des sources **avec** le dépôt Git
   (`.git/`), **sans** `node_modules/`, `dist/`, `.vite/`, `dev-dist/`. Une version = une
   archive ; les archives précédentes ne sont pas supprimées.
2. `changelogs/NEXUS-LAB-CHANGELOG-<NNN>-<SUJET>.md` — un fichier numéroté par
   modification : date (UTC), version, fichiers touchés, commandes exécutées et résultats
   réels (typecheck, tests, build), ce qui est opérationnel, limites, prochaine étape.
3. `CHANGELOG.md` — copie à jour du présent fichier cumulatif.
4. `specifications/` — prompt maître et cahier des charges technique (versions de référence).
5. `00-LISEZ-MOI.md` — index du dossier et procédure de restauration (à mettre à jour si la
   structure change).

Restauration depuis l'archive : décompresser, puis `corepack enable && pnpm install
--frozen-lockfile && pnpm -r typecheck && pnpm -r test && pnpm build`.

