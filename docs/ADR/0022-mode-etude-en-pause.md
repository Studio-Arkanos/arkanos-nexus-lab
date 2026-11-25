# ADR 0022 — Mode Étude mis en pause : un statut distinct, aucune suppression

- **Date** : 2026-11-15
- **Statut** : Acceptée
- **Version** : 0.14.1

## Contexte

Le mode Étude a été livré en 0.13 (PR #13, tag `v0.13.0`) : trois parcours guidés, trois niveaux de
lecture, des défis dont la correction est recalculée. Le code est complet, testé, et la CI est verte.

Décision produit du 2026-11-15 : **mettre la fonction en pause**. Le périmètre définitif n'est pas
arrêté, et mieux vaut suspendre l'accès que laisser croire que trois parcours couvrent le programme.

La question technique n'est donc pas « comment supprimer Étude » mais « comment suspendre sans rien
détruire, et sans mentir à l'utilisateur ».

## Décision 1 — Un statut `paused`, distinct de `disabled`

`ModuleStatus` gagne une cinquième valeur : `available | experimental | planned | disabled | paused`.

`disabled` signifie « présent mais indisponible **sur cet appareil** » : c'est un constat technique,
produit par `resolveModuleStatus` quand un moteur requis ne répond pas ou qu'une capacité manque.
Étude n'est pas dans ce cas : tout fonctionne, l'appareil n'y est pour rien.

Réutiliser `disabled` aurait produit deux mensonges :

- l'interface aurait affiché « Indisponible ici », laissant croire à un problème de matériel ;
- la résolution d'exécution aurait pu **écraser** la décision produit, puisqu'elle réévalue le statut
  à chaque chargement en fonction des moteurs détectés.

`paused` est donc traité comme `planned` : un état voulu, jamais recalculé.

## Décision 2 — L'entrée de navigation reste, l'accès part

`NAV_ITEMS` conserve `{ to: "/etude", key: "study" }` mais passe à `available: false`.

Supprimer l'entrée aurait été plus « propre » visuellement, mais aurait fait perdre l'information que
le module existe — et la réactivation aurait demandé de retrouver la ligne exacte, avec son icône et sa
clé de traduction. Laisser la ligne rend la réactivation littérale : `available: true`, et
`status: "available"` dans `MODULES`.

## Décision 3 — Les routes affichent une explication, pas une 404

Les trois routes (`/etude`, `/etude/:pathId`, `/etude/:pathId/:stepIndex`) montent `StudyPausedNotice`.

Pourquoi ne pas simplement laisser la route disparaître : un utilisateur qui a mis `/etude` en favori,
ou qui suit un lien ancien, tomberait sur une 404. Une 404 se lit comme une **panne**, pas comme une
décision. L'écran dit au contraire que la fonction existe, qu'elle fonctionne, et pourquoi elle est
suspendue.

`StudyPage` n'est plus monté par les routes, mais **n'est pas modifié** et reste exporté : les tests
qui le montent directement continuent de passer, ce qui prouve que la pause n'a rien cassé.

## Conséquences

**Positives** : aucune ligne de logique métier touchée ; réactivation en deux mots ; l'utilisateur
comprend ce qui se passe ; l'état est verrouillé par cinq tests qui échouent si la pause est levée par
inadvertance, si l'entrée de navigation disparaît, ou si les libellés du statut sont oubliés.

**Négatives** : un statut de plus à connaître, et une page qui occupe trois routes sans rien afficher
d'utile. C'est assumé : elle est temporaire par nature.

**Neutres** : les parcours restent dans le bundle. Leur code n'est plus atteignable par navigation,
mais il est toujours compilé et testé — ce qui est précisément ce qu'on veut si la pause est levée.
