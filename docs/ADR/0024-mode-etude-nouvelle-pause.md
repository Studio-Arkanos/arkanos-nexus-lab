# 0024 — Étude : nouvelle pause, pour raison éditoriale et non technique

- **Statut** : acceptée
- **Date** : 2026-11-25
- **Révise** : [0023](0023-etude-contenu-separe-progression-locale.md) (le contenu reste, l'accès ferme)
- **Rétablit** : [0022](0022-mode-etude-en-pause.md) dans son principe (statut `paused`, aucune suppression)

## Contexte

Le mode Étude a été rouvert en 0.15.0 avec un contenu vérifié : paquet `@nexus-lab/study-content`
indépendant, exercices recalculés par les moteurs, progression locale. Le socle est solide et testé.

Un mois après, la mesure est sans ambiguïté :

| Ce qui existe | Volume |
| --- | --- |
| Leçons entièrement rédigées | **1** |
| Sections de cours | 3 |
| Exercices corrigés | 6 |
| Texte pédagogique (tous niveaux confondus) | **≈ 3 800 caractères** |
| Mots par niveau de lecture | 127 (≈ 40 secondes de lecture) |
| Tests pour vérifier cet ensemble | 50 |

Un élève qui ouvre le module en a pour deux minutes, puis lit « à venir ».

## Décision

**Le module repasse `paused`.** L'accès est retiré du menu et de l'accueil ; toutes les routes Étude
affichent l'écran d'explication.

La raison est **éditoriale, pas technique**, et il faut le dire ainsi. Le problème n'est pas que
l'architecture serait mauvaise — elle est meilleure que celle de la 0.13. Le problème est qu'on a
construit une usine à publier du contenu sans avoir de contenu. C'est rentable à 200 leçons, absurde à
une seule.

Un manuel scolaire est le produit lui-même. Sa valeur est du texte juste, progressif, relu. Ce volume
ne s'écrit pas en un palier de développement : il demande un référentiel vérifié, des exercices
calibrés, des relectures. Le brief d'origine promettait trois classes × trois niveaux × plusieurs
domaines — c'est une maison d'édition, pas un module.

## Ce que la pause ne fait pas

- Elle ne supprime **aucun** code : `StudyCurriculumPage`, `StudyLessonPage`, `StudyPage` et
  `StudyPausedNotice` restent dans le dépôt, compilés et testés.
- Elle ne supprime **aucun** contenu : `packages/study-content` reste intact.
- Elle n'efface **aucune** progression : le magasin IndexedDB `studyProgress` n'est pas touché, et un
  test vérifie explicitement qu'une réussite enregistrée survit à l'affichage de l'écran de pause.
- Elle n'ajoute **aucune** migration.

## Conséquences mesurées

- Bundle : les chunks `StudyCurriculumPage` (2,7 Ko) et `StudyLessonPage` (7,8 Ko) **disparaissent** du
  build. Ne reste que `StudyPausedNotice` (1,3 Ko). Précache : 141 → **134 entrées**.
- Le module reste déclaré dans `MODULES` avec ses capacités : la description du produit reste exacte,
  et le statut dit la vérité sur l'accès.

## Réactivation

Deux conditions cumulatives, et je les écris pour qu'on ne rouvre pas trop tôt :

1. **Au moins un chapitre complet** (≈ 8 à 10 leçons) écrit et relu, avec ses exercices — pas une
   leçon isolée présentée comme un programme.
2. **Une décision sur le périmètre** : les trois niveaux de lecture × trois classes sont-ils tenables,
   ou faut-il se limiter à un parcours unique bien fait ? Le brief dit tout ; la réalité dit moins.

Techniquement, la réactivation reste un **changement de statut** (`paused` → `available`), plus le
rétablissement des routes vers les composants réels. Rien d'autre.

## Alternative écartée

**Continuer à remplir le module.** Elle a été écartée par le commanditaire après constat du déséquilibre
entre l'infrastructure et le contenu. Le risque était de livrer un module qui *paraît* complet
(provenance, licences, tests, hors-ligne, accessibilité) mais n'apprend presque rien — exactement le
genre de produit que la règle « ne pas publier de contenu non vérifié » cherche à éviter.

## Ce que cette décision m'apprend

La 0.15.0 a été livrée parce que la faisabilité technique avait été vérifiée, pas parce que le contenu
existait. Ce sont deux questions différentes, et j'ai répondu à la première en laissant croire que la
seconde était réglée. La leçon est notée ici pour ne pas la refaire : *faisable* n'est pas *désirable*.
