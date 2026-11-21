# ADR 0021 — BioLab : le garde-fou de sécurité distingue la requête du libellé

- **Date** : 2026-11-15
- **Statut** : Acceptée
- **Version** : 0.14

## Contexte

Le garde-fou `checkBioLabSafety` (cahier des charges §5.5, §10.2) bloque les requêtes portant sur des
agents pathogènes, des toxines, des protocoles de culture ou de modification, et des questions
cliniques. C'est une règle de sécurité assumée, et elle n'est pas en cause ici.

Le problème est son **périmètre d'application**. Il était appliqué à `params.label` de la simulation
« dogme central », c'est-à-dire au champ affiché à l'utilisateur comme **« Titre de l'exercice »**
(80 caractères). Conséquence : impossible de nommer un exercice « comparaison des virus et des
bactéries » ou « rôle du plasmide chez la bactérie ». Or le programme de biologie porte précisément
sur ces objets.

Bloquer un titre n'apporte **aucune sécurité** : un titre n'est jamais interprété, jamais exécuté, il
est seulement stocké et affiché. En revanche, cela donne à l'utilisateur l'impression que le module
entier est hors sujet.

Un second défaut a été découvert en écrivant les tests : le motif de la règle « ingénierie génétique »
contenait `plasmid`, mot **anglais**, entouré de limites de mot. En français, `\bplasmid\b` ne
correspond pas à « plasmide », parce que la limite échoue entre « d » et « e ». Le garde-fou annonçait
donc bloquer les plasmides sans jamais le faire hors anglais.

## Décision

Deux fonctions, deux usages, jamais interchangeables.

| Fonction | S'applique à | Comportement |
| --- | --- | --- |
| `checkBioLabSafety` | une **demande** : question à l'assistant, recherche libre | strict, inchangé, y compris sur « virus » et « plasmide » |
| `checkBioLabLabelSafety` | un **libellé** que l'utilisateur écrit pour nommer sa production | mêmes interdictions de fond, vocabulaire biologique neutre autorisé |

Le mécanisme est un masquage : `checkBioLabLabelSafety` remplace les termes neutres (`virus`,
`virion`, `plasmide`) par un jeton inerte **avant** d'appliquer les règles inchangées.

Cette approche a été préférée à deux alternatives :

- **retirer « virus » de la liste** : aurait affaibli le garde-fou de requête, où le mot doit rester
  bloquant ;
- **dupliquer la liste de règles avec des variantes** : deux listes divergentes à maintenir, donc à
  terme incohérentes.

Le masquage garde **une seule** liste de règles, et rend la divergence explicite et testée.

Durcissement au passage : `plasmid` devient `plasmide?s?`, ce qui bloque enfin le mot français.

## Conséquences

**Positives** : un exercice peut être nommé avec du vocabulaire scolaire ; les interdictions réelles
sont conservées et désormais effectives en français ; les deux fonctions sont distinguées par un test
qui vérifie qu'elles **divergent** sur le vocabulaire neutre et **convergent** sur tout le reste.

**Négatives** : une fonction de plus à connaître. Le nom `checkBioLabLabelSafety` doit rester
explicite pour qu'on ne l'utilise pas par facilité là où une requête est analysée.

**Neutres** : les agents infectieux **nommés** (Ebola, variole, VIH, anthrax) restent bloqués dans les
deux fonctions. La catégorie « Viruses » de NIH BioArt n'est donc pas intégrable en l'état : c'est une
règle du cahier des charges, et la rouvrir relève d'une décision produit, pas technique.
