# 0023 — Étude 0.15 : contenu pédagogique séparé, correction calculée, progression locale

- **Statut** : acceptée, puis **révisée par [0024](0024-mode-etude-nouvelle-pause.md)** le 2026-11-25 (accès refermé ; le contenu et l'architecture restent)
- **Date** : 2026-11-25
- **Remplace** : [0022](0022-mode-etude-en-pause.md) (la pause est levée)
- **Complète** : [0019](0019-mode-etude-parcours-guides.md) (les parcours guidés restent)

## Contexte

Le mode Étude a été mis en pause faute d'un contenu pédagogique de qualité suffisante : trois parcours
génériques, dont un de **physique** (`chute-libre`) hébergé dans un paquet de chimie. La pause a
préservé le code, pas la question de fond — quel contenu, dans quel paquet, corrigé comment.

Une demande externe a proposé de réécrire le module de zéro. Cette demande ne connaissait pas l'état
du dépôt : elle supposait des tables pédagogiques Supabase inexistantes et ignorait les moteurs
scientifiques déjà disponibles. L'audit préalable (`docs/AUDIT_ETUDE_PHASE0.md`) a confronté le
document au code réel avant toute écriture.

## Décision

### 1. Le contenu pédagogique sort du moteur de chimie

Nouveau paquet `@nexus-lab/study-content` : **zéro dépendance d'exécution**, aucune formule de
calcul, aucune dépendance à React. Il ne contient que des textes, des structures et des références.

Raison : un manuel scolaire n'est pas un moteur. Le placer dans `physics-engine` rendait la frontière
invisible et interdisait de tester le contenu sans charger un moteur. Le contenu peut désormais être
relu et corrigé par une personne non développeuse sans ouvrir un calcul.

### 2. Aucune réponse n'est stockée dans le contenu

Chaque exercice porte un énoncé, une méthode, une unité et une tolérance. La **réponse attendue est
recalculée** à la vérification par `expectedAnswer`, qui appelle les moteurs existants (`molarMass`,
`balanceChemicalEquation`) — jamais réimplémentés.

Un exercice de manuel imprimé contient sa réponse. Si le manuel se trompe, l'élève apprend l'erreur,
et personne ne le sait. Ici, si un exercice est incohérent avec le moteur, **un test échoue** avant
publication (`contentIntegrity.test.ts`).

Les réponses sont comparées avec une **tolérance relative**, pas absolue : une erreur de 1 % est
acceptée aussi bien sur 0,001 mol que sur 1 000 g. Une tolérance absolue aurait rendu le premier cas
impossible et le second trivial.

### 3. Pas de moteur de rendu mathématique

Ni KaTeX ni MathJax. Les formules sont du **texte structuré** (`<code>` dans un bloc défilable),
accompagné d'une légende qui nomme chaque symbole.

Trois raisons, dans l'ordre de poids :

1. **Poids** : KaTeX représente ~280 Ko de police et de JS. Le module s'adresse à un poste Windows 8
   sous Opera 109 ; ce budget est injustifiable pour afficher `n = m / M`.
2. **Accessibilité** : une formule image est invisible pour un lecteur d'écran. Une formule texte
   reste lisible, copiable et traduisible.
3. **Contenu** : la chimie de Seconde n'utilise ni intégrale ni matrice. Un rendu LaTeX serait un
   outil de confort, pas une nécessité.

Si un besoin réel apparaît (Terminale, structures développées), la décision se réexaminera sur des
exemples concrets, pas par principe.

### 4. La progression est locale, et le restera jusqu'à décision contraire

Nouveau magasin IndexedDB `studyProgress` (**v3 → v4, additif**), une entrée par leçon : sections
vues, exercices réussis, nombre de tentatives.

- Aucune migration destructive : le magasin est créé, les autres ne sont pas touchés.
- Aucune donnée personnelle : le modèle n'a **pas de champ** pour un nom, une note ou un classement.
  Ce n'est pas un oubli, c'est une contrainte qu'on s'impose — les utilisateurs sont des mineurs.
- Aucune synchronisation distante pour l'instant. Elle demanderait un compte, donc une connexion, donc
  la contradiction avec l'exigence de consultation hors ligne.

### 5. Un contenu partiel assumé, jamais rempli à vide

Une seule leçon est entièrement rédigée (*La mole*, Seconde). Les quatre autres domaines de Seconde
sont **déclarés** avec leur objectif pédagogique et affichés **« à venir »**. Première et Terminale
sont annoncées comme en préparation.

Le principe : une leçon publiée doit être complète, sourcée et corrigeable. Trente chapitres vides
donneraient l'illusion d'un programme couvert ; un chapitre honnêtement annoncé ne trompe personne.

## Alternatives écartées

| Alternative | Pourquoi non |
| --- | --- |
| Tables Supabase pédagogiques | Aucune n'existe ; en créer supposerait un compte utilisateur pour lire un cours, contraire à l'exigence hors ligne. |
| Réponses écrites en dur dans le contenu | Décorrèle contenu et moteur : une correction de moteur ne corrigerait plus les exercices. |
| KaTeX / MathJax | Poids et accessibilité, pour un besoin qui n'existe pas au niveau visé. |
| Garder le contenu dans `physics-engine` | Le manuel n'est pas un moteur, et la physique n'est pas la chimie. |
| Supprimer `StudyPage` (parcours historiques) | Interdit : la pause devait préserver le code, pas le détruire. Les parcours restent montés sous `/etude/parcours`. |

## Conséquences

- **Ajouté** : `packages/study-content` ; `ExerciseChecker` ; magasin `studyProgress` ; pages programme
  et leçon ; 22 tests (correction, intégrité du contenu, parcours élève).
- **Modifié** : `MODULES.study` repasse `available` ; navigation rouverte ; `DB_VERSION` 3 → 4.
- **Conservé** : `StudyPage`, `StudyPausedNotice` et leurs routes. L'écran de pause reste implémenté et
  testé : une future pause ne demanderait aucun code.
- **Risque assumé** : contenu partiel. Réponse : l'interface le dit, le module l'annonce dans ses
  limites, et la priorité est donnée à une leçon entièrement juste plutôt qu'à une couverture large.
- **Non vérifié** : rendu visuel et performances sur le PC cible. Le bac à sable n'offre pas de
  navigateur graphique ; ce point reste à valider sur machine.
