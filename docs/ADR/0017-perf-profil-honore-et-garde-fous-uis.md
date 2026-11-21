# ADR-0017 — Profil de performance réellement appliqué et garde-fous contre le gel de l'interface

- **Statut** : acceptée
- **Date** : 2026-11-15
- **Version** : 0.11.2
- **Complète** : [ADR-0016](0016-pwa-sous-chemin-et-exactitude-acido-basique.md) (retour d'usage de la 0.11.1)

## Contexte

Après la publication de la 0.11.1, le fondateur a précisé ce qu'il entendait par « mauvais
fonctionnement » : « des fois, le défilement ne fonctionne plus, les boutons sont inutilisables et on
peut pratiquement rien faire ». Deux précisions décisives : le blocage survient sur un **PC sous
Windows 8 avec Opera**, et **au changement de section**, « le plus souvent dans le BioLab ». Il
fallait alors recharger la page.

Un gel simultané du défilement *et* des boutons n'est pas un défaut d'ergonomie : c'est le **fil
principal du navigateur qui est saturé**. Sans navigateur disponible dans l'environnement de
développement (le téléchargement de Chromium échoue en `ECONNRESET`), le diagnostic a été conduit par
lecture du code et par mesures dans happy-dom.

Deux hypothèses largement répandues ont d'abord été écartées, mesures à l'appui :

- **Boucle de rendu au changement d'onglet** : comptage des mutations DOM sur l'atelier, le BioLab,
  Matériaux et les simulations — aucun emballement.
- **Fuite de nœuds DOM** : douze allers-retours sur tous les onglets du labo (435 nœuds stables) et du
  BioLab (458 nœuds stables) — aucune croissance.

Le gel provenait donc du **coût du rendu**, pas d'un défaut algorithmique.

## Décision

### 1. Le profil de performance est une contrainte, pas une suggestion

`services/capabilities.ts` calcule une recommandation (`essential`, `standard`, `advanced`) à partir
du WebGL, du WebAssembly, de la mémoire, du nombre de cœurs, de `saveData`, et expose
`PROFILE_EFFECTS` (`auto3d`, `antialias3d`, `effects3d`). Cette recommandation était **honorée par la
seule fiche molécule**. Le BioLab s'ouvre sur l'onglet *Atlas*, dont la vue B-ADN démarrait en `"3d"`,
et les Mailles cristallines démarraient de même : chaque visite de section créait donc un **contexte
WebGL** (3Dmol.js) sur un appareil que l'application avait elle-même jugé incapable de le porter. Les
contextes WebGL sont une ressource rare et mal récupérée par les navigateurs de l'époque de Windows 8.

Désormais `auto3d` gouverne **toutes** les ouvertures automatiques de vue 3D. La règle est explicite :
*le profil décide de ce qui se passe sans que l'utilisateur ait rien demandé ; il ne retire jamais un
choix.* Les boutons 2D/3D restent présents et actifs — sur un appareil modeste, l'utilisateur peut
toujours demander la 3D, mais l'application ne la lui impose pas.

### 2. Les effets coûteux sont conditionnés au profil

`backdrop-filter: blur(8px)` était appliqué en dur sur `.topbar` (collante) et `.bottombar` (fixe).
Sur du matériel modeste, cela force le compositeur à re-flouter toute la zone visible à chaque
défilement. Le flou est retiré du CSS inconditionnel et réservé aux profils non « essentiels », le
fond devenant opaque à la place : aucune information n'est perdue, seul l'aspect change.

De même, `animation-duration: 0.01ms` **n'arrêtait pas** les animations : une animation `infinite`
accélérée continue de repeindre indéfiniment. `animation-iteration-count: 1` et
`animation-fill-mode: both` sont maintenant appliqués pour le réglage « réduire les animations »
**et** pour le profil « essentiel ».

### 3. Aucun état d'attente sans issue

L'analyse de l'atelier de molécules pouvait rester affichée « en cours » indéfiniment si le moteur ne
répondait jamais (Web Worker tué par le navigateur, WebAssembly bloqué, onglet mis en veille). Le
moteur possède son propre délai de 20 s, mais celui-ci ne couvre que la promesse qui se règle. Un
**chien de garde de 30 s** déclare maintenant le calcul abandonné, passe l'état en erreur et explique
pourquoi. Le dernier résultat connu est **conservé** : aucune valeur n'est inventée.

## Conséquences

- Sur un appareil classé « essentiel », le BioLab et les Mailles s'ouvrent en 2D. C'est un changement
  visible assumé : la 3D reste accessible d'un clic, et la fiche molécule se comportait déjà ainsi.
- Le profil « essentiel » a enfin un effet visuel mesurable : il était calculé, stocké, exposé dans
  les paramètres — et n'était lu par aucune règle CSS.
- Les tests de non-régression ne peuvent pas prouver la disparition du gel (pas de navigateur dans
  l'environnement). Ils prouvent les **invariants** : profil correctement classé, 3D non imposée,
  règles CSS de repli présentes, atelier jamais dans une attente sans issue.
- Ce diagnostic reste **à confirmer sur le PC du fondateur**. Si le gel persistait, les suspects
  suivants sont déjà identifiés : sémantique de `checkVisibility()` antérieure à Chromium 117
  (`viewer3d/engine3dmol.ts`), gestion de `webglcontextlost`, et migration de base IndexedDB v1→v2
  sans gestionnaire `blocked`.
