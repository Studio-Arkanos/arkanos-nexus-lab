# ADR-0019 — Mode Étude : parcours guidés et jargon masqué, sans nouvelle couche scientifique

- **Statut** : acceptée
- **Date** : 2026-11-15
- **Version** : 0.13
- **Remplace** : rien (complète [ADR-0018](0018-physique-briques-transversales-et-solutions-analytiques.md)
  sur l'exigence d'afficher hypothèses et limites)

## Contexte

Après la publication de la 0.12, le fondateur a formulé le retour suivant : « jusque-là, le site est
incompréhensible pour quelqu'un de normal ». La demande : une « version Étude » plus accessible, pour
des écoles ou des personnes qui veulent apprendre.

Un audit de la façade a montré que le problème n'était **pas** le contenu scientifique, mais l'ordre
dans lequel il était présenté. Avant d'avoir compris à quoi servait une page, l'utilisateur
rencontrait :

- `L1`, `L2`, `L3` — niveaux de modèle internes, jamais définis à l'écran ;
- `nexus-mass 1.1.0`, `physics-mechanics 1.0.0` — identifiants de moteurs ;
- `propagation GUM`, `RREF BigInt`, `CIP`, `VSEPR` — jargon de spécialiste ;
- `sha256 3f9a…` — une empreinte de calcul destinée à la traçabilité, pas à la lecture ;
- des limites exprimées en négations techniques (« pas de modèle thermodynamique »).

Or un système à **trois niveaux de lecture** existait déjà : le glossaire de l'assistant propose
chaque notion en `discovery`, `lycée` et `supérieur`. Il était simplement **enfermé dans la page
Assistant**, sans effet ailleurs.

## Décision

### 1. Étendre le système de niveaux existant, ne pas en créer un second

Les trois niveaux du glossaire sont réutilisés et renommés pour un public scolaire : `college`,
`lycee`, `adulte`. Le choix est stocké dans les préférences (`studyLevel`), comme le profil de
performance ou la taille de police. Aucune nouvelle infrastructure.

Un test vérifie que les trois textes de chaque étape **diffèrent réellement**. Sans ce test, il suffit
d'un copier-coller pour que la fonctionnalité devienne un décor à trois boutons.

### 2. Un parcours est un geste, pas un cours

Chaque étape suit le même schéma : une question concrète → une observation à faire **dans l'outil
réel** (lien avec valeurs pré-remplies) → un défi dont la réponse se lit dans le résultat du calcul.

L'élève ne lit pas « la masse molaire de l'eau est 18,015 g/mol ». Il lit une consigne, ouvre la fiche
de l'oxygène, note 15,999, puis additionne. Le savoir est reconstruit, pas récité.

### 3. Les défis sont vérifiés par calcul, pas par comparaison de texte

Une question à choix multiples peut être devinée. Un défi demande d'**obtenir** une valeur ; le
verdict est recalculé par une fonction pure, et un échec affiche l'écart en pourcentage
(« vous êtes à +11 % de la réponse attendue »). Se tromper devient informatif.

Corollaire : **chaque défi est testé contre la bonne et une mauvaise réponse**. C'est le test le plus
important de cette version. Un parcours dont la correction est fausse n'est pas un bug d'affichage :
c'est une erreur enseignée à un élève.

### 4. Le mode Étude masque le jargon, il ne retire aucune fonction

Dans `CalculationMeta` — le composant qui affiche méthode, hypothèses et limites sur **toutes** les
pages de calcul — le mode Étude remplace le nom du moteur, le niveau de modèle et l'empreinte par un
libellé en clair : « Comment c'est calculé ». Les hypothèses et les limites **restent affichées** :
ce sont elles qui apprennent quelque chose.

La traçabilité technique complète reste accessible en désactivant le mode. Elle est une exigence du
cahier des charges (§0.2, §6.1) : la masquer par défaut pour un public scolaire est un choix
d'ergonomie, l'effacer définitivement serait une régression.

### 5. Aucune trace, aucun score

Le mode Étude n'enregistre ni prénom, ni réponse, ni progression, et ne transmet rien. C'est un choix
explicite : un enseignant doit pouvoir l'ouvrir en classe sans créer de données personnelles sur des
mineurs, et sans que l'outil devienne un dispositif d'évaluation.

## Conséquences

### Positives

- La barrière d'entrée baisse sans que la rigueur baisse : les mêmes moteurs, les mêmes valeurs, les
  mêmes limites — présentés dans un autre ordre.
- Le système à trois niveaux, jusque-là inutilisé hors de l'assistant, devient réellement transversal.
- Le jargon masqué profite aussi aux adultes non spécialistes, qui n'osaient pas demander.
- Coût mesuré : **+30 Kio** de bundle, aucune dépendance, +4 entrées de précache.

### Négatives / dettes assumées

- **Trois parcours seulement.** Les matériaux, le BioLab et le laboratoire de chimie n'en ont pas.
- **Le mode Étude ne réécrit pas toutes les pages.** Il neutralise le jargon des blocs de calcul ; des
  pages entières restent rédigées pour un public initié. C'est un premier pas, pas une traduction.
- **Aucune notion de progression.** On ne sait pas où l'élève s'est arrêté, et c'est volontaire — mais
  un enseignant pourrait le souhaiter. Le choix serait alors à rouvrir explicitement.
- **Rien n'est validé en situation de classe.** La lisibilité sur vidéoprojecteur, la durée réelle des
  parcours et le niveau des défis sont des estimations, pas des mesures.

## Alternatives écartées

| Alternative | Pourquoi écartée |
| --- | --- |
| Créer une seconde application « junior » | Duplication complète des pages et des moteurs, donc deux fois la maintenance et deux fois les bugs |
| Un simple changement de vocabulaire dans les textes | Ne résout pas le problème : le jargon vient des identifiants de moteurs et des niveaux, pas des phrases |
| Un quiz à choix multiples classique | Devinable ; le moteur de quiz de l'assistant existait déjà et ne répond pas au besoin « apprendre en manipulant » |
| Stocker la progression pour « gamifier » | Crée des données personnelles sur des mineurs sans nécessité, et transforme l'outil en dispositif d'évaluation |
| Masquer complètement les limites en mode Étude | Contraire à l'exigence de transparence : les limites sont précisément ce qui apprend quelque chose |

## Références

- `packages/physics-engine/src/study/studyPath.ts` — `study-path-v1`
- `packages/physics-engine/src/studyPath.test.ts` — exactitude des corrections
- `apps/web/src/features/study/StudyPage.tsx` — parcours, défis, verdicts
- `apps/web/src/tests/study.test.tsx` — sept tests d'interface
- `apps/web/src/components/CalculationMeta.tsx` — masquage du jargon en mode Étude
- `docs/SCIENTIFIC_MODELS.md` §11 sexies — description du modèle
- [ADR-0018](0018-physique-briques-transversales-et-solutions-analytiques.md) — moteurs déterministes
  et exigence d'afficher les limites
