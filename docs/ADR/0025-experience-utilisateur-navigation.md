# 0025 — Expérience utilisateur : navigation, fluidité, compréhension

- **Statut** : acceptée
- **Date** : 2026-11-25
- **Version** : 0.15.3

## Contexte

Demande : « améliore l'application, navigation, fluidité, compréhension et meilleure expérience
visuelle et utilisateur ». Formulation large. Plutôt que d'ajouter des effets, un audit a été fait sur
ce qui **gêne réellement** dans l'application livrée. Cinq défauts mesurables en sont sortis, tous
corrigés ici. Aucun n'était visible dans les tests existants.

## Défaut 1 — les onglets étaient tous identiques

`document.title` n'était **jamais** mis à jour : dix pages ouvertes donnaient dix onglets
« NEXUS LAB — Explore Matter. Understand Science. ». Dans un navigateur avec plusieurs onglets — le
cas normal pour un outil scientifique — il devenait impossible de retrouver quoi que ce soit.

**Correction** : `routeMeta.ts`, source unique des libellés de route, et mise à jour du titre dans
`ScrollToTop`. Format `Page · NEXUS LAB` — le nom de l'application **en fin**, parce que la partie
visible d'un onglet étroit est son début.

## Défaut 2 — deux mots différents pour le même état

Le menu affichait « Bientôt » pour Étude (en pause), alors que la page d'accueil affichait « En
pause » pour le même module. L'utilisateur ne peut pas savoir si le module est à construire ou
volontairement fermé.

**Correction** : le libellé du menu est dérivé du **registre des modules** (résolution à l'exécution),
pas de la déclaration de navigation. Un seul statut fait foi. Un ton ambre distingue « en pause » de
« à venir » sans dépendre de la seule couleur — le texte du badge dit déjà l'état.

## Défaut 3 — le bouton « Précédent » ramenait en haut de page

`window.scrollTo(0, 0)` était appelé à chaque navigation, y compris en retour arrière. Quitter une
longue liste après avoir défilé puis revenir en arrière faisait perdre la position — le comportement
le plus unanimement détesté d'une application web.

**Correction** : positions mémorisées par clé d'historique, restaurées en navigation `POP`, remises à
zéro sinon. `useLayoutEffect` et non `useEffect` : sans cela, la page s'affiche brièvement à l'ancienne
hauteur puis saute. Le focus est déplacé sur `<main>` à chaque navigation (`preventScroll`), sauf si
l'utilisateur est dans un champ de saisie — voler le focus pendant une frappe est pire que l'absence
de repère.

## Défaut 4 — la feuille « Plus » était inutilisable au clavier

Sur mobile, la feuille de navigation secondaire ne réagissait pas à **Échap**, ne piégeait pas le
focus (tabulation dans la page masquée derrière) et ne le rendait pas à la fermeture.

**Correction** : dialogue complet — Échap ferme et rend le focus au bouton, focus piégé aux deux
extrémités, `aria-expanded` et `aria-controls` déjà présents conservés.

## Défaut 5 — les polices pesaient 335 Kio pour 57 Kio utiles

Les trois polices de la charte **sont** embarquées (via `@fontsource`, contrairement à ce que laissait
croire l'absence de `@font-face` locale), mais chaque import tire les sous-ensembles devanagari,
latin-ext **et** latin. Le plugin de build copie les trois.

| | Avant | Après |
| --- | --- | --- |
| Fichiers de police | 12 | **5** |
| Poids total | 335 Kio | **57 Kio** |
| Dont devanagari (jamais affiché) | 227 Kio (67 %) | 0 |

**Correction** : import explicite des fichiers `latin-*.css`, et poids réduits à ceux réellement
demandés par les feuilles de style, **mesurés et non supposés** : Orbitron 500/700, Rajdhani **600**
(19 sélecteurs) et 700 (9 sélecteurs + 109 `<strong>`). Charger 400/500 — utilisés nulle part —
était du poids mort ; charger 600 sans 700 aurait donné un faux-gras sur tous les `<strong>`.

## Ajouts de fluidité et de compréhension

- **Préchargement à l'intention** (`routePrefetch.ts`) : le chunk d'une page est chargé au
  `pointerenter`/`focus` du lien, pas au clic. Survoler un lien précède le clic de plusieurs centaines
  de millisecondes — largement assez pour 30 Ko en cache local. Ce qu'on ne fait **pas** : précharger
  tous les modules au démarrage, ce qui annulerait le découpage par page.
- **`Loading` silencieux 250 ms** : un module qui arrive en 40 ms (précache installé) produisait un
  clignotement de spinner. En différant, on distingue « instantané » de « ça charge vraiment ». Une
  réserve de hauteur évite le saut de mise en page.
- **Accueil hiérarchisé** : sept boutons identiques remplacés par **une action principale** (créer un
  projet, avec sa phrase d'explication) et des **tuiles de navigation** portant leur contexte
  (« 118 éléments », « 30 molécules »). La différence entre *faire* et *aller voir* devient lisible.
  Les compteurs sont dérivés des catalogues réels, jamais d'une constante.
- **Contraste** : `--mut2` servait au texte « non disponible » et plafonnait à **3,29:1**, sous le
  seuil AA de 4,5:1. Remonté à **5,18:1**. Le reste de la palette était déjà conforme (mesuré :
  `--tx` 17,5 ; `--mut` 6,5 ; `--cy` 12,8 ; `--am` 10,6 ; `--ok` 14,5).
- **Mouvement réduit** : sous `prefers-reduced-motion`, le spinner ne tourne plus (état statique
  visible au lieu d'une rotation lente, qui reste un mouvement imposé).
- **Onglet actif de la barre basse** : un trait en plus de la couleur — une différence de couleur
  seule est invisible pour une partie des utilisateurs.

## Mesures

| Indicateur | Avant | Après |
| --- | --- | --- |
| Polices | 12 fichiers / 335 Kio | **5 / 57 Kio** |
| Précache | 141 entrées / 13,2 Mio | **129 / 12,9 Mio** |
| Tests web | 225 | **237** |
| Contrastes sous AA | 1 (`--mut2`) | **0** |

## Non vérifié, et pourquoi

**Aucun rendu visuel n'a été observé.** L'environnement n'a pas de navigateur graphique : pas de
Chromium, pas de Playwright. Tout ce qui précède est vérifié par la mesure (tailles de fichiers,
ratios de contraste calculés, assertions DOM), **jamais par l'œil**. Le rendu réel des tuiles, des
polices et de la feuille mobile reste à valider sur la machine cible — Windows 8 / Opera 109.

C'est la limite constante de ce projet, et elle doit rester écrite plutôt que compensée par une
affirmation rassurante.

## Ce qu'on n'a pas fait, volontairement

- Pas de thème clair : la charte est nocturne, et un thème clair mal réglé empirerait la lisibilité.
- Pas d'animations de transition entre pages : elles coûtent des frames sur un poste modeste et
  n'apportent aucune information.
- Pas de refonte des pages métier : la demande porte sur la navigation et l'expérience générale, pas
  sur les outils scientifiques, qui fonctionnent.
