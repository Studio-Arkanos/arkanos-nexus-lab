# CHANGELOG — NEXUS LAB

Format inspiré de *Keep a Changelog* ; versionnage sémantique. Les dates sont en UTC.

## [0.15.3] — 2026-11-25 — Expérience utilisateur : navigation, fluidité, lisibilité

### Corrigé — cinq défauts réels trouvés en audit

Aucun n'était visible dans les tests existants. Tous étaient perceptibles à l'usage.

1. **Les onglets étaient tous identiques.** `document.title` n'était jamais mis à jour : dix pages
   ouvertes donnaient dix onglets « NEXUS LAB — Explore Matter ». Nouveau `routeMeta.ts` (source unique
   des libellés) + titre au format `Page · NEXUS LAB`, le nom de l'app en fin pour rester visible dans
   un onglet étroit.
2. **Deux mots pour un même état.** Le menu disait « Bientôt » pour Étude, l'accueil « En pause ». Le
   libellé du menu dérive désormais du **registre des modules**, pas de la déclaration de navigation.
3. **« Précédent » ramenait en haut de page.** Positions mémorisées par clé d'historique et restaurées
   en navigation arrière — le comportement le plus unanimement détesté d'une application web.
4. **La feuille « Plus » ignorait Échap** et ne rendait pas le focus. Dialogue complet : Échap ferme et
   rend le focus, focus piégé aux deux extrémités.
5. **335 Kio de polices pour 57 Kio utiles.** Les trois polices de la charte sont bien embarquées, mais
   chaque import tirait **227 Kio de devanagari** (67 % du poids) qu'une application francophone
   n'affiche jamais. Imports `latin-*.css` explicites, et poids réduits à ceux réellement demandés —
   mesurés : Orbitron 500/700, Rajdhani 600 (19 sélecteurs) et 700 (9 + 109 `<strong>`).

### Ajouté — fluidité et compréhension

- **Préchargement à l'intention** : le chunk d'une page se charge au survol du lien, pas au clic.
  On ne précharge **pas** tous les modules au démarrage — cela annulerait le découpage par page.
- **`Loading` silencieux 250 ms** : un module qui répond en 40 ms ne fait plus clignoter un spinner.
- **Accueil hiérarchisé** : sept boutons identiques remplacés par une action principale (créer un
  projet, avec explication) et des tuiles portant leur contexte (« 118 éléments », « 30 molécules »).
  Les compteurs viennent des catalogues réels, jamais d'une constante.
- **Contraste** : `--mut2` (texte « non disponible ») passait de 3,29:1 à **5,18:1**. Le reste de la
  palette était déjà conforme — mesuré, pas supposé.
- **Mouvement réduit** : sous `prefers-reduced-motion`, le spinner ne tourne plus du tout.
- **Onglet actif (mobile)** : un trait en plus de la couleur, pour ne pas dépendre du seul daltonisme.

### Mesures

| Indicateur | Avant | Après |
| --- | --- | --- |
| Polices | 12 fichiers / 335 Kio | **5 / 57 Kio** |
| Précache | 141 entrées / 13,2 Mio | **129 / 12,9 Mio** |
| Tests web | 225 | **237** |
| Contrastes sous AA | 1 | **0** |

### Non vérifié

**Aucun rendu visuel observé** : l'environnement n'a pas de navigateur graphique. Tout est vérifié par
la mesure — tailles de fichiers, ratios calculés, assertions DOM — jamais par l'œil. Le rendu réel
reste à valider sur la machine cible (Windows 8 + Opera 109). Voir ADR 0025.

## [0.15.2] — 2026-11-25 — Étude remise en pause, pour raison éditoriale

### Décision

Le module repasse en pause. L'accès est retiré du menu et de l'accueil ; toutes les routes Étude
affichent l'écran d'explication, y compris les liens enregistrés vers une leçon précise.

**Ce n'est pas un échec technique.** Le socle livré en 0.15.0 fonctionne : paquet de contenu séparé,
exercices recalculés par les moteurs, progression locale, 50 tests. Le problème est ailleurs :

| Ce qui existe | Volume |
| --- | --- |
| Leçons entièrement rédigées | **1** |
| Exercices corrigés | 6 |
| Texte pédagogique (tous niveaux confondus) | ≈ 3 800 caractères |
| Mots par niveau de lecture | 127 — soit ~40 secondes de lecture |

Un élève en a pour deux minutes, puis lit « à venir ». On a construit une usine à publier du contenu
sans avoir de contenu : rentable à 200 leçons, absurde à une seule.

### Ce que la pause ne fait pas

- Aucun code supprimé : `StudyCurriculumPage`, `StudyLessonPage`, `StudyPage` restent dans le dépôt,
  compilés et testés.
- Aucun contenu supprimé : `packages/study-content` reste intact.
- **Aucune progression effacée** : un test vérifie explicitement qu'une réussite enregistrée survit à
  l'affichage de l'écran de pause.
- Aucune migration.

### Effet mesuré sur le bundle

Les chunks du programme (2,7 Ko) et de la leçon (7,8 Ko) **disparaissent** du build. Ne reste que
`StudyPausedNotice` (1,3 Ko). Précache : 141 → **134 entrées**.

### Réactivation

Deux conditions, écrites pour qu'on ne rouvre pas trop tôt : **un chapitre complet** (8 à 10 leçons
relues, avec exercices), et une **décision de périmètre** — les trois niveaux de lecture × trois
classes sont-ils tenables, ou faut-il un parcours unique bien fait ?

Techniquement : `paused` → `available`, plus le rétablissement des routes. Rien d'autre. Voir ADR 0024.

### Ce que cette décision m'apprend, et que je consigne

La 0.15.0 a été livrée parce que la **faisabilité technique** avait été vérifiée, pas parce que le
contenu existait. Ce sont deux questions différentes ; j'ai répondu à la première en laissant croire
que la seconde était réglée. *Faisable* n'est pas *désirable*.

### Tests

`typecheck` : 0 erreur. Web : **225** tests (les 6 tests de l'ancienne réactivation sont retournés en
tests de pause, avec un invariant supplémentaire sur la survie de la progression).

## [0.15.1] — 2026-11-25 — Atlas : cytosquelette renforcé, chiffres du projet corrigés

### Ajouté — 3 ressources au cytosquelette (20 → 23)

Le cytosquelette était le domaine le plus mal desservi : trois ressources, aucune montrant un type de
filament isolé. Trois fichiers le complètent :

| Ressource | Licence | Auteur |
| --- | --- | --- |
| F-actine — structure hélicoïdale | CC BY 4.0 | Hugo Wioland |
| Filament intermédiaire | CC BY 3.0 | Servier Medical Art |
| Filament d'actine simplifié | CC BY 3.0 | Servier Medical Art |

Chacun est vérifié **deux fois** dans le même dépôt : le fichier est rangé dans le dossier de licence
`static/icons/{licence}/` dont le `LICENSE` contient le texte intégral, **et** l'index du dépôt
`icons.json` associe au même nom la même licence et le même auteur. Les trois fichiers ont été
téléchargés et inspectés avant intégration : aucun script, aucun gestionnaire d'événement.

Aucune illustration générée par IA. Les trois proviennent d'Inkscape ou d'une suite vectorielle.

### Corrigé — trois erreurs factuelles dans mes propres documents

La vérification après merge a mis au jour des chiffres périmés, laissés par les passes successives
0.14.1 → 0.14.3 qui avaient mis à jour les titres sans l'intérieur :

1. **`docs/BIOLAB_VISUAL_ATLAS.md` §3.1** annonçait « 4 ressources » en documentant les 20.
2. **§5** annonçait « 16 ressources ».
3. **§6** annonçait 420 tests (le vrai total au moment de la rédaction était 404, et il est de 446
   aujourd'hui) et 117 entrées de précache (réellement 138 avant cet ajout, 141 après).

Le CHANGELOG de 0.15.0 annonçait par ailleurs « 192 → 249, 26 fichiers » en confondant le total du
dépôt avec le décompte du web. Corrigé aussi : web 192 → 227 sur 25 fichiers, plus 22 dans le nouveau
paquet `study-content`.

### Constat — quatre organites restent sans vue isolée

`lysosome`, `chloroplast`, `flagell*`, `peroxisome` et `nucleolus` renvoient **zéro** résultat sous
licence réutilisable dans BioIcons. Ces quatre organites ne sont visibles que dans les vues d'ensemble
(SwissBioPics), jamais isolés. Ce n'est pas un oubli : c'est une limite des sources disponibles depuis
cet environnement, et elle est désormais écrite dans le document de l'atlas.

### Tests

`typecheck` : 0 erreur. Web : **227** tests. `build` : **141 entrées de précache**, 13,2 Mio, un chunk
par SVG (`servier-f-actin` 51,7 Kio, `servier-actine-filament` 38,8 Kio,
`servier-intermediate-filament` 12,2 Kio).

## [0.15.0] — 2026-11-25 — Étude : le programme de chimie remplace la pause

### Décision

Le mode Étude sort de pause. Il n'est pas réécrit : il reçoit le contenu qui lui manquait. Une
demande externe proposait de reconstruire le module de zéro ; confrontée au code réel, elle supposait
des tables pédagogiques Supabase **inexistantes** et ignorait les moteurs déjà disponibles. L'audit
préalable (`docs/AUDIT_ETUDE_PHASE0.md`) a servi à trier l'intention utile du reste.

Le vrai problème n'était pas l'architecture : c'était qu'il n'y avait **rien à lire**. Trois parcours
génériques, dont un de physique, ne font pas un manuel.

### Ajouté — un paquet de contenu, sans dépendance

`@nexus-lab/study-content` : textes, structures et références, **zéro dépendance d'exécution**, aucun
calcul, aucun React. Le contenu pédagogique quitte `physics-engine`, où il n'avait rien à faire.

**Une leçon entièrement rédigée** : *Pourquoi les chimistes comptent en moles* (Seconde, domaine
*Quantité de matière*). Trois sections, trois niveaux de lecture (collège, lycée, adulte), trois
exercices. Le premier domaine est complet ; les quatre autres domaines de Seconde sont déclarés avec
leur objectif et affichés **« à venir »**.

Pourquoi une seule leçon : mieux vaut une leçon juste qui prouve toute la chaîne — texte → formule →
exercice corrigé → progression — que trente chapitres vides qui donnent l'illusion d'un programme.

### Ajouté — les exercices ne contiennent pas leur réponse

La réponse attendue est **recalculée** à la vérification, par les moteurs existants (`molarMass`,
`balanceChemicalEquation`) — aucun n'est dupliqué. Comparaison à **tolérance relative** : 1 % d'erreur
est accepté aussi bien sur 0,001 mol que sur 1 000 g.

Conséquence : si un moteur se corrige, les exercices se corrigent. Et si un exercice est incohérent,
un test échoue **avant** publication. Un manuel imprimé ne peut pas en dire autant.

La virgule décimale française (`18,0`) est acceptée : la refuser aurait été un bug de localisation.

### Ajouté — progression locale, sans compte

Magasin IndexedDB `studyProgress` — **migration v3 → v4 purement additive**, aucun magasin existant
touché. Une entrée par leçon : sections vues, exercices réussis, tentatives.

Le modèle n'a **aucun champ** pour un nom, une note ou un classement. Ce n'est pas un manque de
finition : les utilisateurs sont des mineurs, et une donnée qui n'existe pas ne peut pas fuir.

### Décision — pas de moteur de rendu mathématique

Ni KaTeX ni MathJax. Les formules sont du **texte structuré** avec une légende qui nomme chaque
symbole. ~280 Ko de polices et de JS pour afficher `n = m / M` sur un Windows 8 / Opera 109 serait
injustifiable ; une formule image serait de surcroît invisible pour un lecteur d'écran.

### Rétabli — l'accès, sans rien supprimer

`MODULES.study` repasse `available`, la navigation rouvre `/etude`. Les **parcours historiques**
(`StudyPage`) et l'**écran de pause** sont conservés et testés : les parcours restent montés sous
`/etude/parcours`. Le fichier de tests de la pause n'a pas été supprimé — il a été **retourné**, pour
protéger l'invariant inverse : l'état affiché doit correspondre à l'état réel, et aucun changement de
statut ne doit faire disparaître de code.

### Tests

**Web : 192 → 227** (25 fichiers, +35) ; **`@nexus-lab/study-content` : 22** (nouveau paquet).
Total du dépôt : **446 tests** sur 14 paquets.

Les 22 du paquet de contenu vérifient les invariants de structure et de sourçage **sans charger un
seul moteur** — c'est la preuve que le contenu est réellement indépendant du calcul. Les 35 autres,
dans `apps/web`, couvrent la correction (cas justes, faux, arrondis d'élève, virgule), l'intégrité du
contenu (références présentes, trois niveaux remplis, aucun exercice non corrigeable) et le parcours
complet d'un élève à travers le DOM : saisie, vérification, réussite enregistrée, leçon terminée à 3/3.

### Non vérifié

Rendu visuel et performances sur le PC cible (Windows 8 + Opera 109). Le bac à sable n'a pas de
navigateur graphique : ce point reste à valider sur machine, et il est annoncé comme tel.

## [0.14.3] — 2026-11-15 — Atlas : SwissBioPics comble les organites manquants, sans IA

### Décision

Le commanditaire a écarté tout contenu généré par IA. SciGlyph (3 090 SVG, CC BY 4.0, mais **générés
par IA** et l'auteur le déclare lui-même) est donc **exclu** du catalogue, malgré une licence
irréprochable. La justesse scientifique prime sur la licence.

### Trouvé : SwissBioPics

Bibliothèque de **schémas cellulaires dessinés** du Swiss-Prot group (SIB Swiss Institute of
Bioinformatics), utilisée par **UniProt** pour visualiser la localisation des protéines. Morphologie
réaliste, localisations identifiées par **identifiants Gene Ontology**, publication *Database* 2022
(DOI `10.1093/database/baac026`), Open Access CC BY 4.0.

Les fichiers sont accessibles via le dépôt GitHub de BioIcons — l'une des rares sources que cet
environnement peut réellement télécharger.

### Ajouté — 4 ressources, licence CC BY 4.0

| Ressource | Apport |
| --- | --- |
| **Cellule végétale annotée** | **chloroplaste**, vacuole, lysosome, peroxysome |
| **Cellule animale annotée** | vue de référence complète |
| **Chlamydomonas** | **chloroplaste ET flagelles** |
| **Trypanosome** | **flagelle** |

**Les trois organites qui manquaient — chloroplaste, lysosome, flagelle — sont comblés.** Les 12
organites du modèle cellulaire sont désormais couverts.

### Licence vérifiée par trois sources concordantes

1. fichier `LICENSE` du dossier `static/icons/cc-by-4.0/` (texte intégral) ;
2. page officielle `swissbiopics.org/help` : CC BY 4.0, crédit de SwissBioPics obligatoire ;
3. article de publication Open Access sous CC BY 4.0.

Crédit affiché : « SwissBioPics, SIB Swiss Institute of Bioinformatics, CC BY 4.0 ».

### Corrigé

- **`cc-by-4.0` manquait** dans le type `LicenseId` alors que la licence était déjà déclarée dans les
  données.
- **Deux tests figeaient l'état du catalogue** (quatre licences exactement, attribution contenant
  forcément « BioIcons »). Ils vérifient désormais des **propriétés** : toute licence déclarée doit
  correspondre à une ressource, et l'attribution doit nommer l'auteur réel — pas seulement la
  plateforme de transit.

### Mesures

- 20 ressources · 2,96 Mio brut · ~800 Kio compressés · 5 licences
- Précache : **131 entrées, 13,1 Mio** (contre 127 et 11,6 Mio)
- Les 4 fichiers SwissBioPics pèsent lourd (270 à 534 Kio) mais restent en **chunks séparés**

### Tests

Web : **192 tests**, `typecheck` 0 erreur.

## [0.14.2] — 2026-11-15 — Atlas BioLab : passage de 4 à 16 ressources vérifiées

### Contexte

Le catalogue de 0.14 ne comptait que 4 SVG, faute d'accès réseau dans l'environnement de
développement. Le commanditaire a recommandé six sources : Sciicons, SciDraw, BioIcons, NIH BioArt,
Bilogicons et BioDiorama.

Cet environnement n'atteint en téléchargement **que GitHub**. Cinq des six sources restent donc
inaccessibles — mais BioIcons contenait bien plus que le dossier `cc-0` déjà exploité.

### Ajouté — 12 ressources, toutes vérifiées

- **Collection Servier Medical Art** (`static/icons/cc-by-3.0/`), **86 SVG** disponibles, dont
  **noyau, appareil de Golgi, vacuole et membrane** — précisément les organites qui manquaient.
- 12 fichiers retenus : noyau, Golgi 2D et 3D, mitochondrie 3D, réticulum rugueux et 3D, vacuole,
  contour de membrane, cellule 3D, cellule complète, centriole, microtubule.
- **Licence CC BY 3.0 vérifiée** : fichier `LICENSE` du dossier (texte intégral), arborescence classée
  par licence, et mention d'attribution de Servier (`smart.servier.com`) dans le README du dépôt.
- **Chaque ressource porte son crédit** : « Servier Medical Art, via BioIcons — CC BY 3.0 ».
- Les 12 fichiers ont été **téléchargés et inspectés** : aucun script, aucun gestionnaire
  d'événements, aucune référence externe.

### Ajouté — 4 sources en attente, avec leur marche à suivre

Sciicons, SciDraw, Bilogicons et BioDiorama sont déclarées en `pending`, avec la raison exacte (site
non joignable en téléchargement ici) et l'étape suivante pour un poste connecté. Aucune n'est
intégrée à l'aveugle : une consultation gratuite n'implique pas un droit de réutilisation.

### Performance

- **1,5 Mio brut, 218 Kio compressés** pour les 12 SVG.
- **Chargement à la demande** : un chunk distinct par SVG, chunk BioLab à 66 Kio. Ouvrir BioLab ne
  télécharge pas 1,5 Mio.
- Précache : **127 entrées, 11,6 Mio** (contre 117 et 10,0 Mio).

### Tests

- **+2 tests** de conformité juridique : toute licence à attribution obligatoire **doit** avoir auteur,
  crédit et URL source renseignés ; toute ressource doit citer une licence déclarée et sa méthode de
  vérification.
- Le test « filtre par licence » ne fige plus le catalogue à CC0 : il vérifie que chaque filtre
  correspond exactement aux ressources qui portent la licence.
- Web : **192 tests**. `typecheck` 0 erreur.

### Limites connues

Trois organites restent sans illustration : **chloroplaste, flagelle, lysosome**. Aucun SVG de ces
organites n'existe dans les 2 830 fichiers de BioIcons — ce n'est pas un oubli.

## [0.14.1] — 2026-11-15 — Mode Étude mis en pause (réversible)

### Contexte

Décision produit : suspendre l'accès au mode Étude le temps d'arrêter son périmètre définitif. Le code
livré en 0.13 est complet et fonctionnel — il n'a **pas** été supprimé.

### Modifié

- **Nouveau statut de module `paused`**, distinct de `disabled`. `disabled` est un constat technique
  (« indisponible sur cet appareil ») ; `paused` est un choix éditorial, jamais écrasé par la
  résolution d'exécution.
- **Entrée de navigation conservée**, `available: false` : la réactivation tient en un mot.
- **Les trois routes `/etude`** affichent un écran d'explication. Pas de 404 : un lien qui échoue sans
  explication se lit comme une panne.
- **`StudyPage` intact et toujours exporté** : les tests qui le montent directement passent, ce qui
  prouve que rien n'a été cassé.

### Tests

- **+5 tests** (`studyPaused.test.tsx`) qui échouent si la pause est levée par inadvertance, si
  l'entrée de navigation est supprimée, ou si les libellés du statut disparaissent.
- Web : 166 tests / 20 fichiers. `typecheck` 0 erreur, build vert.

## [0.14] — 2026-11-15 — BioLab Visual Atlas : catalogue de ressources vérifiées, provenance visible

### Contexte

Brief « Biolab Visual Atlas » : transformer les schémas de BioLab en atlas biologique documenté
(illustrations 2D, modèles 3D, microscopie, fiches, licences vérifiables). Le brief impose un audit
préalable et interdit de prétendre avoir vérifié une licence sans l'avoir fait.

### Contrainte majeure rencontrée

L'environnement de développement **n'a aucun accès réseau sortant** : je peux lire le texte d'une page
web, mais pas télécharger un fichier. NIH BioArt, Cell Image Library, NIH 3D et Allen Cell Explorer ne
publient leurs fichiers que sur leurs propres sites : **aucune ressource n'a donc pu en être extraite
ni vérifiée**, et aucune n'a été intégrée. Ce n'est pas un choix esthétique, c'est une impossibilité
technique documentée dans `docs/BIOLAB_VISUAL_ATLAS.md` §2.

Une seule source s'est révélée exploitable : **BioIcons**, dont les fichiers vivent dans un dépôt
GitHub public, où un fichier `LICENSE` déclare la licence par dossier.

### Ajouté

- **Catalogue de ressources** `scientific-data/biolab-atlas/index.json` : licences typées, ressources
  avec provenance complète, et liste des sources **examinées mais non intégrées** avec la raison.
- **4 SVG réellement vérifiés**, tous sous **CC0 1.0** (auteur jaiganesh, via BioIcons) —
  mitochondrie, réticulum endoplasmique, ribosome, protéasome. 32,3 Kio au total.
  Vérification : fichier `LICENSE` du dossier `static/icons/cc-0/`, arborescence classée par licence,
  puis inspection du fichier téléchargé (aucun script, aucun gestionnaire d'événements).
- **Galerie dans BioLab** : bascule « Schéma interactif (mode simplifié) » / « Atlas visuel ».
  Le mode existant est **conservé à l'identique** et reste le mode par défaut.
- **Visionneuse SVG sans dépendance** : zoom 50–400 %, déplacement à la souris et au doigt, remise à
  zéro. Aucun canvas, aucun WebGL, donc aucun contexte graphique à libérer.
- **Provenance au même niveau que l'image** : licence, auteur, source, date de vérification, statut
  scientifique, taille, crédit à afficher, limites, et **méthode de vérification** repliable.
- **Panneau « sources examinées mais non intégrées »** : NIH BioArt, NIH 3D, Cell Image Library,
  Allen Cell Explorer, avec la raison exacte et la prochaine étape. Un futur contributeur ne refait
  pas l'analyse.
- **Recherche et filtres** : texte (insensible aux accents et à la casse) et filtre de licence, plus
  rattachement facultatif à l'organite sélectionné dans le schéma.

### Sécurité

- **`sanitizeSvg`** traite tout SVG externe comme non fiable : retrait de `<script>`,
  `<foreignObject>`, `<!ENTITY>`, `<!DOCTYPE>`, commentaires, attributs `on*`, et références
  `http:` / `javascript:` / `data:`. Un compteur signale à l'utilisateur si le fichier a été modifié.
- Aucune ressource n'est servie si sa licence est `pending` ou `restricted` : le fichier n'existe
  simplement pas dans le catalogue redistribuable.

### Corrigé

- **La galerie s'ouvrait vide** sur l'organite sélectionné par défaut (« membrane », sans ressource).
  Le filtre ne s'applique plus que s'il donne au moins un résultat, avec une phrase de repli explicite.
- **`activeOrganelle` ne correspondait pas toujours à l'organite affiché** : le repli se faisait sur
  `organelles[0]` au lieu du premier organite de la visite guidée de la cellule courante.

### Tests

- **22 nouveaux tests** : 17 sur le catalogue (intégrité de la provenance, sécurité SVG, chargement
  réel, recherche) et 5 sur l'intégration dans BioLab.
- **Total : 420 tests / 40 fichiers** (contre 394 / 38). `typecheck` 14/14.
- Build : 11 Mo, **117 entrées de précache** (+4, exactement les 4 SVG), +6 Kio.

### Non réalisé, et pourquoi

- **Aucun modèle 3D GLB** : le brief demande un explorateur glTF/GLB. Aucune bibliothèque adaptée
  n'est présente ; en ajouter une (three.js ≈ 600 Kio) sur un bundle de 11 Mo pour une cible
  Chromium 109 est une décision structurante qui mérite votre accord, pas une décision unilatérale.
- **Aucune microscopie** : licences non vérifiables dans cet environnement.
- **Aucune annotation cliquable** : elle exigerait des coordonnées relevées à la main sur chaque SVG ;
  les inventer produirait des étiquettes fausses.
### Sécurité BioLab — deux défauts corrigés

- **Le garde-fou de requête était appliqué au libellé libre d'une simulation.** Le champ « Titre de
  l'exercice » refusait le mot « virus » : impossible de nommer un exercice « comparaison des virus et
  des bactéries ». Or un titre n'est jamais exécuté — le bloquer n'apporte aucune sécurité et donne
  l'impression que le module entier est hors sujet. Deux fonctions existent désormais :
  `checkBioLabSafety` (requêtes, strict et inchangé) et `checkBioLabLabelSafety` (libellés, mêmes
  interdictions de fond). Voir ADR 0021.
- **« plasmide » n'était jamais bloqué en français.** Le motif ne contenait que le mot anglais
  `plasmid`, entouré de limites de mot : `\bplasmid\b` échoue entre « d » et « e ». Le garde-fou
  annonçait bloquer les plasmides sans le faire. Corrigé en `plasmide?s?`.

Les agents infectieux **nommés** (Ebola, variole, VIH, anthrax) restent bloqués dans les deux
fonctions : la catégorie « Viruses » de BioArt n'est donc pas intégrable en l'état, et la rouvrir
relève d'une décision produit.

## [0.13] — 2026-11-15 — Mode Étude : parcours guidés, trois niveaux de lecture et défis vérifiés par calcul

### Contexte

Retour d'usage après la 0.12 : « le site est incompréhensible pour quelqu'un de normal ». Le constat
est fondé et il ne visait pas le contenu scientifique, mais la **façade** : un élève ou un visiteur
curieux rencontrait « L1 », « propagation GUM », « RREF BigInt », « CIP », « nexus-mass 1.1.0 » et
une empreinte SHA-256 avant d'avoir compris à quoi servait la page.

Un système à trois niveaux de lecture (`discovery` / `lycée` / `supérieur`) existait déjà dans le
moteur de l'assistant, mais **il était enfermé dans la page Assistant** : les autres modules n'en
profitaient pas. Le mode Étude étend donc l'existant plutôt que d'ajouter une couche parallèle.

### Ajouté

- **Trois parcours guidés** (`study-path-v1`, dans `physics-engine`), 11 étapes au total :
  - *D'où vient le 18 de l'eau ?* — lire une fiche d'atome, compter les atomes d'une formule,
    additionner les masses molaires, en déduire une proportion massique (4 étapes) ;
  - *Pourquoi la combustion du méthane « équilibrée » ne l'est pas toujours* — compter des deux
    côtés, résoudre le système, et comprendre ce qu'équilibrer **ne prouve pas** (3 étapes) ;
  - *Une plume et un marteau tombent-ils en même temps ?* — la formule de chute libre, l'absence de
    la masse, et le changement de gravité (Terre 9,81 → Lune 1,62) (3 étapes).
- **Trois niveaux de lecture** (`collège`, `lycée`, `adulte`), choisis au premier passage et mémorisés
  dans les préférences. Chaque étape est rédigée **distinctement** dans les trois niveaux — un test
  vérifie que les trois textes diffèrent réellement, faute de quoi le réglage ne serait que décoratif.
- **Défis vérifiés par calcul**, pas par comparaison de texte : la fonction `check` recalcule l'écart
  et l'affiche en pourcentage. On ne peut pas réussir en devinant, et un élève qui se trompe
  apprend *de combien* il se trompe. Indice immédiat, correction complète après deux échecs.
- **Liens vers l'outil réel** : chaque étape ouvre le module concerné avec les bonnes valeurs
  pré-remplies (`/physique?exp=free-fall&h=20&g=1.62`). L'élève manipule l'outil, il ne lit pas une
  capture d'écran.
- **Mode Étude global** (Paramètres → Mode Étude) : le bloc « méthode et limites » de **tous** les
  moteurs affiche une explication en clair (« Comment c'est calculé ») au lieu du nom du moteur, de
  son niveau de modèle et de l'empreinte SHA-256. Aucune fonction n'est retirée : la traçabilité
  complète reste accessible en désactivant le mode, car elle est une exigence du cahier des charges.
- **Aucune trace** : ni score, ni prénom, ni progression, ni réponse enregistrée. C'est un choix
  explicite pour un usage scolaire — rien ne quitte l'appareil, rien ne compare les élèves.

### Tests

- **11 nouveaux tests dans `physics-engine`** (`studyPath.test.ts`) : cohérence du contenu (trois
  niveaux réellement distincts, routes cibles réelles, identifiants uniques) et surtout **exactitude
  des corrections** — chaque défi est vérifié avec la bonne réponse (acceptée) et une mauvaise
  (refusée). Un parcours pédagogique faux serait le pire défaut possible ici : il enseignerait une
  erreur.
- **7 nouveaux tests d'interface** (`study.test.tsx`) : choix du niveau, affichage des parcours, défi
  juste, défi faux avec écart chiffré, déblocage indice → correction, présence du lien pré-rempli
  vers l'outil, parcours inexistant.
- **Total : 394 tests / 38 fichiers** (contre 373 / 36). `typecheck` 14/14 sans erreur.
- Références analytiques recontrôlées indépendamment : `2 × 1,008 + 15,999 = 18,015` ;
  `w(O) = 88,81 %` ; `√(40/9,81) = 2,019 s` ; `√(40/1,62) = 4,969 s`.

### Mesures

- Bundle : **11 Mo**, **113 entrées de précache** (+4), soit **+30 Kio** pour les trois parcours.
- Toujours aucune dépendance d'exécution ajoutée.

### Limites assumées

- **Trois parcours seulement** : les autres modules (matériaux, BioLab, laboratoire de chimie)
  n'ont pas encore de parcours guidé.
- **Le mode Étude ne réécrit pas tous les textes** de l'application. Il neutralise le jargon des
  blocs de calcul, mais plusieurs pages restent rédigées pour un public initié. C'est un premier
  pas honnête, pas une traduction complète.
- **Non vérifié** : le rendu et la lisibilité réelle sur le PC du fondateur et sur un vidéoprojecteur
  de classe.

## [0.12] — 2026-11-15 — Palier 4 : moteur de simulation physique (mécanique, unités, incertitudes)

### Contexte

Quatrième palier de la mise à jour majeure. Le brief demandait un **moteur de simulation physique**
parmi les huit capacités encore absentes ; le palier 4 est celui qui le livre. Le sous-domaine a été
laissé ouvert : plutôt que d'ouvrir quatre domaines à moitié (mécanique, électricité,
thermodynamique, optique), le palier livre d'abord les **briques transversales** dont tout domaine
aura besoin — dimensions, incertitudes — puis un premier domaine complet, la **mécanique**.

### Nouveau paquet — `@nexus-lab/physics-engine`

Paquet de calcul pur, sans dépendance d'exécution hors workspace, sans aléatoire, sans horloge.
Trois modules :

| Module | Identifiant | Contenu |
| --- | --- | --- |
| `units/dimensions.ts` | `dimension-v1` | 7 dimensions SI de base, table exhaustive de 36 unités nommées, conversions vérifiées dimensionnellement |
| `units/uncertainty.ts` | `uncertainty-v1` | propagation GUM au premier ordre, incertitude élargie, écriture normalisée des mesures |
| `mechanics/mechanicsEngine.ts` | `physics-mechanics 1.0.0` | 3 expériences : chute libre, tir balistique, pendule simple |

### Ajouté

- **`dimension-v1` — cohérence dimensionnelle vérifiée.** Une grandeur porte un nombre, une unité et
  ses dimensions. `add`/`subtract` **refusent** d'additionner des mètres et des secondes, avec un
  message explicite. Les conversions passent par l'unité SI de base, ce qui rend les facteurs exacts
  (1 in = 0,0254 m ; 1 atm = 101 325 Pa ; 1 kWh = 3,6 × 10⁶ J) et gère les deux seules unités à
  décalage additif (K / °C).
- **`uncertainty-v1` — propagation des incertitudes (GUM).** Somme en quadrature, produit en
  incertitude relative, propagation par dérivée, facteur d'élargissement *k* = 2 (≈ 95 %). L'écriture
  des mesures suit la convention GUM §7.2.6 (deux chiffres significatifs sur *u* quand son premier
  chiffre est 1 ou 2, un seul sinon).
- **`physics-mechanics` — trois expériences résolues analytiquement.** Aucune intégration à pas de
  temps : les solutions sont **exactes dans le modèle choisi**, donc reproductibles au bit près et
  vérifiables à la main par un élève.
  - Chute libre : `t = (√(v₀² + 2gh) − v₀)/g`, `v = √(v₀² + 2gh)`, vitesse initiale signée.
  - Tir balistique : `R = v²sin(2θ)/g`, `H = v²sin²θ/(2g)`, `T = 2v sinθ/g`.
  - Pendule simple : `T = 2π√(L/g)`, avec l'écart du modèle linéarisé **θ₀²/16** affiché et un
    avertissement au-delà de 15° d'amplitude.
- **Gravité en paramètre d'entrée, jamais en constante cachée** : `g` est saisissable (1,62 m/s²
  Lune … 24,79 m/s² Jupiter) et son incertitude est propagée jusqu'au résultat au même titre que
  celle de la hauteur ou de la longueur.
- **Trajectoires échantillonnées** (40 pas fixes) renvoyées par le moteur et tracées en SVG pur,
  sans bibliothèque graphique.
- **Page Physique** (`/physique`) : deux onglets — *Mécanique (L1)* et *Convertisseur d'unités* —,
  export CSV/JSON des trajectoires, compte rendu enregistrable dans le journal local (nouveau type
  `physics`).
- **Convertisseur d'unités** (`dimension-v1` exposé) : 14 grandeurs, les unités cibles étant
  restreintes à la grandeur sélectionnée. Une conversion incohérente affiche le refus du moteur, pas
  un tiret muet.
- **Module et moteur déclarés** dans le registre (`MODULES`, `engineRegistry`, `OPERATIONAL_ENGINE_IDS`)
  et **carte d'accueil** mise à jour : le module apparaît « disponible » parce que son moteur est
  réellement instancié, pas parce qu'il est déclaré.

### Corrigé

- **`formatNumber` produisait des sorties illisibles** (décimales de la représentation binaire) et
  n'était pas exporté. Il est désormais exporté, borné à 6 chiffres significatifs, avec bascule en
  notation scientifique hors plage lisible et `—` pour les valeurs non finies.
- **`formatMeasurement` arrondissait à la baisse** : `(0.35).toFixed(1)` renvoie `"0.3"` (0,35 n'est
  pas représentable en binaire). Une incertitude sous-annoncée est une faute scientifique ; l'arrondi
  passe par `Math.round(scaled ± 1e-9·scale)/factor`.
- **Bug de période du pendule trouvé par les tests** : la propagation utilisait `propagateUnary` avec
  une fonction de transformation au lieu d'une dérivée, et divisait la période par π. Corrigé et
  couvert par un test analytique (`T = 2,0061 s` pour `L = 1 m`).

### Tests

- **50 tests** dans `physics-engine` (26 sur les unités et incertitudes, 24 sur la mécanique), dont
  des références analytiques indépendantes du code : `T = 2π√(1/9,81) = 2,0061 s`,
  `R = v²/g = 40,774 m` à 45°, `t = √(2h/g) = 2,0188 s` pour 20 m, et la propriété d'angle
  complémentaire (30° et 60° donnent la même portée).
- **Total : 373 tests / 36 fichiers** (contre 284 / 34 en 0.11.2). `typecheck` 14/14 sans erreur.
- **Nouveaux tests d'interface** : rendu de la page, présence du tracé SVG calculé, bascule vers le
  convertisseur, et non-régression de la carte d'accueil.

### Mesures

- Bundle de production : **11 Mo**, **109 entrées de précache** (contre 107), soit **+39 Kio** de
  JavaScript pour la section entière — le moteur de mécanique n'ajoute aucune dépendance.
- Aucune nouvelle dépendance d'exécution dans tout le dépôt.

### Non vérifié

- Le rendu réel sur le PC du fondateur (Windows 8 + Opera) : aucun navigateur n'est disponible dans
  l'environnement de développement. Les tracés sont du SVG statique, sans animation ni WebGL, ce qui
  est le cas le moins coûteux pour ce matériel — mais cela reste une analyse, pas une mesure.

## [0.11.2] — 2026-11-15 — Interface figée au changement de section : 3D imposée, flou des barres, animations en boucle

### Contexte

Signalement du fondateur, après la 0.11.1 : « quand j'ai parlé de mauvais fonctionnement, je parlais
des boutons… des fois, le défilement ne fonctionne plus, les boutons sont inutilisables et on peut
pratiquement rien faire. » Précisions recueillies : **PC sous Windows 8, Opera**, et le blocage
survient **au changement de section**, « le plus souvent dans le BioLab ».

### Diagnostic

Un gel du défilement *et* des boutons sur un ordinateur n'est pas un défaut tactile : c'est le fil
principal du navigateur qui est saturé. Trois causes distinctes ont été établies dans le code, et
chacune suffisait à produire le symptôme sur un PC modeste.

- **La 3D s'ouvrait d'office, y compris sur un appareil classé « essentiel ».** Le BioLab s'ouvre sur
  l'onglet *Atlas* (`BioLabPage`), dont la vue B-ADN démarrait en `"3d"` ; la section Mailles
  cristallines démarrait de même en `"3d"`. Or chaque vue 3D crée un **contexte WebGL** (3Dmol.js)
  et le logiciel de rendu peut bloquer le fil principal sur matériel modeste. Surtout, la
  recommandation de performance calculée par l'application (`PROFILE_EFFECTS[...].auto3d`) était
  **ignorée** partout sauf sur la fiche molécule : un appareil détecté comme faible recevait quand
  même la 3D la plus coûteuse, à chaque changement de section.
- **Deux calques de flou permanents.** `backdrop-filter: blur(8px)` restait appliqué sur la barre
  supérieure **collante** et sur la barre de navigation **fixe**. Sur un PC modeste, cela impose au
  compositeur de re-flouter toute la zone à chaque défilement et à chaque repeint.
- **Les animations en boucle ne s'arrêtaient jamais.** Le réglage « réduire les animations »
  appliquait `animation-duration: 0.01ms`, ce qui accélère une animation mais ne l'arrête pas :
  `animation-iteration-count: infinite` continuait de repeindre indéfiniment (bulles, agitation,
  flamme, pouls d'activité du labo).

### Corrigé

- **Profil de performance réellement honoré** : `BioAtlasTab` (vue B-ADN) et `CrystalLatticeTab`
  (Mailles) n'ouvrent la 3D que si `PROFILE_EFFECTS[profile].auto3d` est vrai. Sur un appareil
  « essentiel », la section s'ouvre en 2D ; les boutons 2D/3D restent disponibles, rien n'est
  retiré à l'utilisateur.
- **Flou conditionné au profil** : `backdrop-filter` n'est plus appliqué en dur sur `.topbar` et
  `.bottombar` ; il est réservé aux profils non « essentiels`. Le fond est rendu opaque à la place,
  aucune information n'est perdue.
- **Animations réellement arrêtées** : `animation-iteration-count: 1` et `animation-fill-mode: both`
  pour le réglage « réduire les animations » **et** pour le profil « essentiel ».
- **Chien de garde sur l'analyse de l'atelier de molécules** (`MoleculeStudioPage`) : si le moteur
  n'a pas répondu au bout de **30 s** (Web Worker tué par le navigateur, WebAssembly bloqué, onglet
  mis en veille), le calcul est abandonné, l'état passe en erreur et un message l'explique. Le
  dernier résultat connu est conservé — **aucune valeur n'est inventée**. Le bouton « Annuler le
  calcul » existait déjà et reste le premier recours.

### Amélioré — vue 2D des structures

- **Nouveau modèle `projection-2d-v1`** (`packages/chemistry/src/projection2d.ts`) : projection orthographique déterministe d'une structure 3D, avec choix automatique du point de vue.
- **Défaut corrigé, visible sur la fiche NaCl** : la maille cristalline (27 atomes en 3 × 3 × 3) se projetait intégralement sur elle-même dans les trois vues axiales — **27 atomes confondus à l'écran**, dessin illisible. L'algorithme minimise désormais d'abord le nombre d'atomes indiscernables, ce qui sélectionne la vue oblique et ramène le recouvrement à **zéro**. Aucune donnée scientifique n'est modifiée : la projection est une isométrie, vérifiée par test (Pythagore entre distance projetée et écart de profondeur).
- **Sélecteur de point de vue et zoom** sur les structures 3D projetées (Mailles cristallines, B-ADN) : huit points de vue dont une vue oblique, zoom de 50 % à 400 %, retour à la taille réelle.
- **Recouvrements signalés, jamais masqués** : quand des atomes restent indiscernables dans le point de vue choisi, l'interface le dit et invite à en changer. Seuls les atomes réellement dessinés sont comptés.
- **Liaisons plus lisibles** : doubles liaisons dessinées avec le décalage perpendiculaire correct quelle que soit l'orientation (l'ancien code utilisait une normale non normalisée), triples liaisons et traits aromatiques pointillés harmonisés, raccourcissement des traits sous les étiquettes calculé par étiquette.
- **Charges en exposant Unicode** (`⁺`, `⁻`, `²⁻`) au lieu d'un `tspan` dont l'alignement dépendait de la police.
- **Étiquettes sans chevauchement** : ordre de dessin par profondeur, liaisons du fond vers l'avant.
- **Accessibilité** : le dessin est annoncé par un `<title>` relié par `aria-labelledby` plutôt que par un `aria-label` concaténé ; les contrôles ont des libellés explicites.

### Vérifications

- `typecheck` : 13 paquets, aucune erreur.
- `test` : **284 tests, 34 fichiers, tous passants** (contre 254 consignés en 0.11.1). Trente nouveaux tests depuis la 0.11.1 : cinq dans `apps/web/src/tests/performanceProfile.test.ts` (classement d'un appareil modeste,
  BioLab et Mailles sans 3D imposée, barres sans flou en dur, animations réellement arrêtées) et
  trois dans `pages.smoke.test.tsx` (profil « essentiel », règles CSS de repli présentes, atelier
  jamais figé sans issue), douze pour `projection-2d-v1` (isométrie sur les huit points de vue,
  déterminisme, séparation des empilements périodiques, recouvrements, structure vide) et quatre sur
  le modèle de scène 2D (hydrogènes repliés, CH₄ étiqueté, structure plane non annoncée comme
  projetée, recouvrement calculé sur les seuls atomes dessinés).
- `build` : OK dans les deux configurations (`/` et `/nexus-lab/app/`), PWA 107 entrées précachées.
- **Non vérifié** : la disparition du gel sur le PC du fondateur. Aucun navigateur n'est disponible
  dans l'environnement de développement (téléchargement de Chromium bloqué : `ECONNRESET`). Le
  diagnostic repose sur la lecture du code et sur des mesures dans happy-dom (aucune boucle de
  rendu, aucune fuite de nœuds au changement d'onglet), pas sur une reproduction du gel.

## [0.11.1] — 2026-11-15 — Révision complète du laboratoire : pH, conductivité, assistant, exports, PWA et journal d'expériences

### Corrigé — exactitude scientifique du labo de chimie
- **pH des électrolytes forts faux de 0,30 unité** (`packages/wetlab-engine/src/reactions.ts`). L'ion spectateur d'une espèce forte (Cl⁻ de HCl, Na⁺ de NaOH) était compté **deux fois** : une fois par la table des charges fixes, une fois par la boucle « espèce forte ». Résultat : HCl 0,1 mol/L affichait **pH 0,70 au lieu de 1,00**, NaOH 0,1 mol/L **13,30 au lieu de 13,00**, NaOH 0,001 mol/L **11,30 au lieu de 11,00**. Les acides et bases faibles (acétique 2,88 ; ammoniac 11,12) étaient justes, ce qui masquait le défaut. Le bilan de charge est désormais construit une seule fois, et un **avertissement explicite** est produit si une espèce forte n'a pas d'ion spectateur déclaré (aucune charge n'est inventée).
- **Conductivité divisée par 100** (même fichier). Un facteur `0,1` parasite s'ajoutait au facteur 10 des mobilités : HCl 0,1 mol/L affichait **0,78 mS/cm au lieu de ≈ 42,6**, NaCl 0,1 mol/L **0,13 au lieu de 12,6**. La loi de Kohlrausch est désormais appliquée en unités SI cohérentes (Λ° = 350 pour H₃O⁺, 199 pour HO⁻, 76,1 pour Cl⁻, 50,1 pour Na⁺…), et les ions des **couples faibles sont pondérés par leur fraction dissociée** au lieu d'être comptés comme totalement dissociés (acétique 0,1 M : 0,51 mS/cm au lieu de 42).
- **Métrique « Solvant » mensongère** : un mélange de solutions aqueuses sans eau versée explicitement (HCl + NaOH) affichait « aucun solvant aqueux versé ». Le message ne s'affiche plus que si aucun contenu n'est aqueux.

### Corrigé — application publiée (PWA et chemins)
- **Service worker enregistré hors périmètre** (`apps/web/vite.config.ts`) : le portail publie l'application sous `/nexus-lab/app/`, mais Workbox générait un enregistrement sur **`/sw.js`** avec `scope: "/"`. Conséquence en production : mode hors ligne inopérant, installation PWA instable et mises à jour jamais détectées. `base` et `scope` suivent maintenant `VITE_BASE` — vérifié dans les deux configurations (`/nexus-lab/app/sw.js` en production, `/sw.js` en build racine).

### Corrigé — interface et exports
- **Comparaison d'éléments** : le bouton « Comparer » sous deux éléments était un lien `aria-disabled` **toujours cliquable**, qui menait à une page vide. C'est désormais un vrai bouton `disabled` tant que la sélection est insuffisante, remplacé par un lien actif dès deux éléments.
- **Journal d'expériences figé** : les comptes rendus enregistrés (équilibrages, labo virtuel, matériaux, BioLab, assistant) s'affichaient sur l'accueil **sans aucun moyen de les supprimer ni de les rouvrir** — ils s'accumulaient jusqu'à la limite de 25. Chaque entrée renvoie maintenant vers son module et dispose d'une suppression accessible (`aria-label` explicite, message de confirmation).
- **Types MIME des exports faux** : le PDB du B-ADN, le CSV des simulations BioLab et le MOL des mailles cristallines étaient téléchargés en `application/json`. Ils sortent désormais en `chemical/x-pdb`, `text/csv` et `chemical/x-mdl-molfile`, comme les autres exports.

### Corrigé — assistant pédagogique (routage des intentions)
- **N'importe quel mot capitalisé était pris pour une formule chimique** (`packages/assistant-engine/src/assistantEngine.ts`). « Photosynthèse » satisfaisait le test « P + minuscules » et recevait une réponse de **masse molaire hors sujet** au lieu du modèle photosynthétique. `extractFormulaCandidate` exige désormais une vraie formule (chiffre, parenthèse ou second symbole élémentaire), tout en continuant d'honorer une intention explicite (« masse molaire de … », « composition de … »).
- **Noms d'éléments reconnus par simple sous-chaîne** : « photosynthèse » contient « phosphore », « atome » contient « Ce » (césium) ; la recherche de fiche élément renvoyait donc une fiche hors sujet. La correspondance exige maintenant un **mot entier** (pluriel toléré sur les formes longues).
- **Alias courts cherchés en sous-chaîne dans le glossaire** : « photosynthèse » contient « ph » et recevait la fiche pH. Un alias de moins de 4 caractères (`ph`, `apf`, `l2`…) doit être un mot entier de la requête.
- **Trois notions du programme n'avaient aucune entrée** : « atome » (stabilité électronique), « titrage » (équivalence, saut de pH) et « photosynthèse » (facteur limitant) répondaient « information non vérifiable » alors que les modules existent. Quatre entrées ajoutées au glossaire (photosynthèse, titrage, atome/ion, acide fort / acide faible / tampon), chacune aux trois niveaux, avec source et limites.
- **« Copier Markdown » levait une TypeError muette** quand `navigator.clipboard` est absent (contexte non sécurisé, navigateur ancien) : `.then()` était appelé sur `undefined`, sans aucun retour utilisateur. La copie dispose maintenant d'un repli explicite qui renvoie vers « Exporter .md ».
- Libellé de développement « Fiche Diamant (null transparent) » remplacé par « Fiche Diamant (matériau) » dans les exemples de l'assistant.

### Corrigé — téléchargements (Safari / iOS)
- Trois exports créaient une ancre **détachée du document** avant de cliquer dessus : le compte rendu Markdown de l'assistant, le PNG du Molecule Studio et le PNG du visualiseur 3D. Sur Safari/iOS, un `<a>` non inséré dans le DOM ne déclenche pas le téléchargement. L'ancre est désormais ajoutée puis retirée, et le compte rendu réutilise le composant partagé `downloadText`.

### Modifié — cohérence éditoriale
- **BioLab annoncé « 4 simulations » alors que 8 scénarios existent** (0.11.0) : sous-titre du module, carte d'accueil et description du moteur dans le registre corrigés ; capacités déclarées mises à jour (`educational-simulations-8`, `computed-scene-diagrams`, `cell-atlas-3-models-v2`) et limites énumérant les huit modèles.
- `docs/SCIENTIFIC_MODELS.md` : encadrés de correction pour le pH (double comptage des charges fortes) et la conductivité (facteur 100, pondération des couples faibles), avec les valeurs de référence attendues.
- Version applicative **0.11.1** (`package.json`, `apps/web/package.json`).

### Tests
- Nouveau test moteur **« ne double pas la charge des électrolytes forts »** : pH exacts à 0,01 près pour HCl, NaOH, acide acétique, NaCl et l'équivalence acide fort / base forte, plus des bornes de conductivité physiquement réalistes (HCl 35–50 mS/cm, NaOH 20–30 mS/cm, NaCl 10–15 mS/cm, acétique < 2 mS/cm).
- Deux tests d'interface 0.11.1 dans `pages.smoke.test.tsx` : comparaison désactivée sous deux éléments puis active, et suppression effective d'une expérience enregistrée du journal.
- Les deux assertions de pH qui toléraient l'erreur (`toBeCloseTo(1, 1)` et `toBeCloseTo(13, 1)`) sont resserrées à 0,01 près : la régression ne peut plus passer inaperçue.
- Cinq tests de routage de l'assistant : mot capitalisé ordinaire refusé comme formule, formules réelles reconnues (dont hydrates et parenthèses), noms d'éléments non confondus avec des sous-chaînes, alias courts non cherchés en sous-chaîne, et couverture des intentions du programme (titrage, acide faible, photosynthèse).
- `typecheck` sans erreur dans les 13 paquets ; **260 tests** (31 fichiers) tous passants ; `build` OK (PWA, 107 entrées précachées).

### Non vérifié (inchangé)
- Vérification manuelle sur téléphone et ordinateur réels (installation, hors ligne, gestes 3D, lecteur d'écran) : aucun navigateur n'est disponible dans l'environnement de développement, l'audit de cette version s'appuie sur le rendu happy-dom, les tests moteurs et l'inspection du build publié.

## [0.11.0] — 2026-11-15 — BioLab enrichi : schémas calculés, quatre expériences supplémentaires et atlas cellulaire approfondi

### Ajouté
- **`packages/biolab-engine/src/scenes.ts`** — **schémas calculés par le moteur** (modèle **`bio-scene-v2`**) : huit constructeurs purs (`enzymeScene`, `membraneScene`, `dogmaScene`, `metabolismScene`, `photosynthesisScene`, `mitosisScene`, `dialysisScene`, `actionPotentialScene`) produisant des trames de primitives SVG (`path`, `circle`, `ellipse`, `rect`, `line`, `polygon`, `text`, `arrow`) + annotations. Canvas normalisé **460 × 280** en trois zones (titre et valeurs, dessin, légende), **légende mesurée** qui écarte les entrées trop larges, et **trames dédupliquées** (aucune animation plate). Aucun aléatoire, aucune horloge : la même entrée produit la même scène sérialisée.
- **Quatre scénarios BioLab supplémentaires** (`biolab-simulator 1.1.0`, catalogue 4 → 8) :
  - **`photosynthesis`** — produit de deux saturations michaéliennes (lumière K = 0,35 ; CO₂ K = 0,40) et d'un facteur thermique en cloche (optimum 25 °C) ; le **facteur limitant est nommé** dans le résumé, les métriques et le schéma ;
  - **`mitosis`** — croissance discrète **2ⁿ** sur cinq phases (prophase, métaphase, anaphase, télophase, cytodiérèse), chronologie calculée par cycle, trame de bilan bornée à 32 cellules dessinées ;
  - **`dialysis`** — deux compartiments de volume égal, relaxation du premier ordre (k = 0,05 / 0,09 / 0,14 min⁻¹ pour diffusion simple / dialyse / filtration), **matière conservée** (vérifiée par test) ;
  - **`action-potential`** — trace **tout-ou-rien** (repos −70 mV, seuil −55 mV à 35 % de stimulus, pic ≈ +30 mV), période réfractaire modulée par la température, pas de temps affiné pour éviter les artefacts de pointe.
  - Chaque scénario porte sa `BioModelDisclosure` complète, le badge `pedagogicalModel` et des références ; `validateBioLabInput` couvre les nouvelles bornes.
- **`packages/biolab-engine/src/cellModels.ts`** — **atlas cellulaire enrichi (`cell-atlas-v2`)** : pour chaque compartiment, `order` (lecture), `sector` (`membrane`, `cytosol`, `noyau`, `endosymbiote`, `paroi`), `realSizeNote`, `functions[]` et `partners[]` (intégrité vérifiée par test). Nouvelles formes d'organites (`reticulum`, `stack`, `chain`, `star`, `elongated`). Chaque cellule expose `dimensionsNote`, `sizeComparisonFr` et un `guidedTour`. Compartiments ajoutés : lysosome, cytosquelette, dictyosomes, ribosomes 70S, mention schématique des plasmides (sans gène, sans séquence), pili. Cellule végétale : membrane distincte de la paroi.
- **`apps/web/src/features/biolab/BioScenePlayer.tsx`** — lecteur de schéma : lecture/pause, curseur de trame, bascule des annotations, légende permanente, encart « **Ce que ce schéma ne montre pas** » et version de modèle affichée. La **lecture automatique est désactivée** lorsque `prefers-reduced-motion: reduce` est actif (le curseur reste utilisable).
- **`apps/web/src/features/biolab/BioCellSelector.tsx`** — sélecteur SVG d'organites **accessible** (rôles `button`, `aria-pressed`, navigation clavier) qui dessine chaque compartiment selon sa forme réelle, numéroté dans l'ordre de lecture.
- **Atlas `/biolab`** : fiches d'organites détaillées (fonctions, taille réelle, abstraction, partenaires, secteur), **visite guidée** pas à pas, **comparaison de deux cellules** listant les compartiments réellement absents de l'autre modèle, ordre de grandeur par cellule.
- **Simulations `/biolab`** : panneaux de paramètres et contrôles pour les quatre nouveaux scénarios (éclairement, CO₂, température, durée ; cellules initiales, cycles, temps de doublement ; mode de séparation, concentrations, durée ; stimulus, température, fenêtre d'observation) et schéma animé en tête du panneau de résultats.
- **Tests** : `garantit la mise en page des schémas` vérifie, sur les 8 scénarios **et** 5 cas extrêmes (séquence de 90 nt, 100 cellules × 6 cycles, 1 000 mmol/L, 45 °C…), que toute primitive et tout libellé restent dans le cadre à ≥ 2 px des bords, qu'aucun texte n'en recouvre un autre et qu'aucune trame n'est dupliquée ; tests dédiés pour les 8 scénarios (déterminisme, facteur limitant, 2ⁿ, conservation de la matière, tout-ou-rien) et pour l'intégrité de l'atlas (partenaires, parcours guidé).

### Modifié
- `BIOLAB_ENGINE_VERSION` → **`1.1.0`** ; `BIO_SCENARIO_MODEL` → `bio-scene-v2` ; capacités du moteur étendues (`photosynthesis-limiting-factor`, `mitosis-cell-count`, `dialysis-two-compartment`, `action-potential-threshold`, `bio-scene-v2`).
- `AppBioLabEngine` (Web Worker) résout désormais les métadonnées sur le **catalogue complet** (`ALL_BIO_SCENARIOS`), y compris les quatre nouveaux scénarios.
- Dictionnaire `fr` : blocs `atlas` (visite guidée, tailles, secteurs, comparaison) et `sims` (libellés des nouveaux paramètres et du lecteur de schéma).
- Documentation : [ADR-0015](docs/ADR/0015-biolab-schemas-scenarios-atlas.md), `docs/SCIENTIFIC_MODELS.md` (§11 ter), `docs/ROADMAP.md` (Phase 6 ter), `README.md`.

### Corrections de mise en page (détectées au rendu réel des schémas)
- Légendes qui se chevauchaient sur les huit scénarios → bandeau mesuré, entrées écartées si trop larges.
- Libellés hors cadre dans la mitose et la dialyse → zone de dessin normalisée et textes repositionnés.
- Animations plates sur l'osmose et la dialyse (trames dupliquées) → `dedupe` et échantillonnage linéaire de la série.
- Texte de métabolisme superposé au bandeau de légende → titres alignés sur le gabarit.
- Pic du potentiel d'action tronqué par un pas de temps trop grossier (affiché 15,1 mV au lieu de ≈ 26 mV) → pas affiné.

### Notes
- `typecheck` sans erreur dans les 13 paquets ; **251 tests** (29 fichiers) tous passants ; `build` inchangé (PWA, 107 entrées précachées).
- Périmètre inchangé : **aucun protocole**, aucun contenu pathogène, toxinique, de dosage ou de diagnostic. La dialyse est explicitement sans portée rénale ou thérapeutique ; les plasmides ne sont qu'une mention schématique ; la mitose ne décrit aucune culture.

## [0.10.0] — 2026-11-22 — Laboratoire étendu : structure connectée, zone de test d'effet, compartiments sanguins et parité des modules

### Ajouté
- **`packages/wetlab-engine/src/structure.ts`** — **structure connectée** (`structure-topology-v1`) : graphe atomes/liaisons (simple, double, triple) borné à **120 atomes / 200 liaisons**, normalisation et **validation de valence** ; hydrogènes implicites calculés, formule de Hill et masse molaire reconstruites depuis la connectivité ; **détection de groupes fonctionnels par motifs topologiques** (alcool, éther, carboxyle, ester, cétone, aldéhyde, amine, amide, nitrile, halogénure, alcène, alcyne, cycle aromatique) ; cycles par formule d'Euler, atomes en cycle, RDBE ; **13 squelettes de référence** (`STRUCTURE_TEMPLATES`) exposés comme identités chimiques publiques.
- **`packages/wetlab-engine/src/blood.ts`** — **compartiments sanguins modèles** (`blood-response-v1`) : érythrocytes, thrombocytes, leucocytes et plasma en **indices relatifs base 100**, pH plasmatique par **Henderson–Hasselbalch** (pKa′ 6,10 ; HCO₃⁻ 24 mmol/L ; pCO₂ 40 mmHg), **fragilisation osmotique** en `smoothstep` autour de 290 mOsm/L (bande morte ±18 mOsm/L), indice de perturbation borné 0–100, explications et avertissement systématique, plus la chronologie `buildBloodTimeline` (12 trames déterministes).
- **`packages/wetlab-engine/src/exposure.ts`** — **exposition d'un composé assemblé** (`compound-exposure-v1`) : descripteurs bornés (indice de polarité, groupes acides/basiques, fraction ionisée par Henderson–Hasselbalch avec pKa pédagogique 4,76, particules par molécule, charge d'échantillon **≤ 500 mg/L**) et ponts `toOrganismInput()` / `toBloodInput()`. **Aucune constante toxicologique, aucune dose, aucune pharmacocinétique.**
- **Interface `/labo` — 2 nouveaux onglets (5 → 7)** :
  - **Éditeur de structure** (`LabStructureEditor.tsx`) : pose d'atomes parmi les 118 éléments, tracé de liaisons avec ordre, changement d'élément, suppression, zoom, chargement d'un squelette, analyse (formule, masse molaire, groupes, propriétés, avertissements), export **MOL V2000**, envoi vers Molecule Studio, enregistrement au journal ;
  - **Sang & composantes** (`LabBloodTest.tsx`) : prélèvement modèle dérivé du mélange de la paillasse, quatre compartiments détaillés, indice de perturbation, **animation image par image** (lecture, pause, curseur), lecture pédagogique et compte rendu.
- **`LabCompoundEffect.tsx`** — **zone de test d'effet** intégrée à l'éditeur : charge d'échantillon réglable, descripteurs du composé, choix parmi les 4 organismes modèles, réponse des 4 compartiments sanguins, rappel explicite « sans toxicité ni dose ».
- **Parité des autres sections** :
  - **Atomes** (`/elements/:z`) — `AtomAnimationPanel` : remplissage des couches (2 · 8 · 18 · 32) puis ionisation vers la charge la plus courante, dérivée de la catégorie PubChem ;
  - **Matériaux** (`/materiaux`) — `CrystalAnimationPanel` : croissance de maille, dilatation thermique illustrée, relaxation, paramètre/compacité/densité issus de `crystal-lattice-solver` ;
  - **Assistant** — `LAB_GLOSSARY` (compartiments sanguins, animation simulée déterministe, test d'effet d'un composé assemblé) exposé via `SCIENTIFIC_GLOSSARY_ALL` dans l'onglet Glossaire, et garde-fou de sécurité étendu (`effet pharmacolog`, `pharmacolog`).
- **Icônes** : `link`, `cell` (`apps/web/src/components/Icon.tsx`).
- **`docs/ADR/0014-structure-connectee-compartiments-et-parite.md`** (nouvelle ADR) et entrée correspondante dans `docs/ADR/README.md`.

### Modifié
- **`wetlab-simulator`** passe en **1.1.0** : l'enveloppe déclare `structure-topology-v1`, `blood-response-v1` et `compound-exposure-v1` en plus des modèles 1.0.0.
- **`apps/web/src/i18n/fr.ts`** : libellés `lab.tabs.structure` et `lab.tabs.blood`.
- **`apps/web/src/features/lab/{LabPage,LabStructureEditor,LabCompoundEffect,LabBloodTest}.tsx`** et `lab.css` : nouvelles classes (plan moléculaire, atomes rapides, scène de prélèvement, indice de perturbation, zone d'exposition) avec respect de `prefers-reduced-motion`.
- **`apps/web/src/features/materials/{CrystalLatticeTab.tsx,CrystalAnimationPanel.tsx,materials.css}`**, **`apps/web/src/features/atoms/{ElementDetailPage.tsx,AtomAnimationPanel.tsx,atoms.css}`**.
- **`packages/assistant-engine/src/{glossary.ts,assistantEngine.ts,safety.ts}`** et **`apps/web/src/features/assistant/AssistantPage.tsx`**.
- **Versions** : racine (`nexus-lab`), `@nexus-lab/web` → **0.10.0** ; `@nexus-lab/wetlab-engine` reste `0.1.0` (moteur `wetlab-simulator` 1.1.0).
- **Documentation** : `README.md`, `docs/ARCHITECTURE.md`, `docs/SCIENTIFIC_MODELS.md` (§10, §11 bis, §12), `docs/ROADMAP.md` (Phase 6 bis).

### Vérifié dans cet environnement
- `pnpm -r typecheck` : **13/13** paquets sans erreur.
- `pnpm -r test` : **230/230** tests passants dans **29 fichiers** (`wetlab-engine` 47 tests / 5 fichiers dont `structure` (20) et `blood` (17) et `exposure` (11) ; `assistant-engine` 11 tests / 1 fichier ; `apps/web` **135 tests / 16 fichiers**, dont les onglets `structure` et `blood` du Labo, la lecture animée d'un élément et l'animation de maille).
- `pnpm --filter @nexus-lab/web build` : succès (Vite 8.3.8, `PWA v2.0.0`, **107 entrées** précachées, chunks dédiés `LabPage`/`LabStructureEditor`/`LabBloodTest`).
- Tests de sécurité renforcés : aucune chaîne `dl50`, `dose létale`, `posologie`, `mg/kg`, `dose recommandée` dans les sorties d'exposition ; la demande « effet pharmacologique » est refusée par le garde-fou de l'assistant.

## [0.9.0] — 2026-11-21 — Labo de chimie : paillasse virtuelle complète (verrerie, mélanges, molécules, organismes, animations)

### Ajouté
- **Nouveau paquet `@nexus-lab/wetlab-engine`** (moteur `wetlab-simulator 1.0.0`, niveau **L1**, sans dépendance d'exécution hors workspace) :
  - **`acidBase.ts`** : pH par **électroneutralité exacte** en [H₃O⁺] (bissection jusqu'à 80 itérations, convention « électrolyte fort » : pKa < −1 totalement dissocié, base de pKa > 13,5 totalement protonée), couleur d'indicateur par interpolation de la zone de virage.
  - **`reactions.ts`** : stœchiométrie exacte et réactions documentées — précipitation Cu(OH)₂ (Ks ≈ 2,2·10⁻²⁰), oxydoréduction Fe + Cu²⁺ (E° = −0,44 V / +0,34 V), dégagement de CO₂ carbonate + acide, **estérification d'équilibre (K ≈ 4)**, neutralisation forte (≈ −56 kJ/mol), conductivité de Kohlrausch simplifiée, turbidité, effervescence, température après mélange.
  - **`moleculeBuilder.ts`** : atelier de synthèse — formule de **Hill**, masse molaire et composition massique calculées, **degré d'insaturation (RDBE)**, contrôle de valence (excès d'hydrogène signalé), reconnaissance de **familles fonctionnelles** (correspondance exacte avec 17 composés de référence, sinon heuristique de composition explicitement signalée), code d'identification déterministe `NX-#####` et motif schématique par famille.
  - **`organism.ts`** : **effet sur organismes modèles** (paramécie, daphnie, levure, plantule) par fonction de pénalité quadratique bornée (pH, température, osmolarité, charge organique), **sans aucune donnée de toxicité, dose létale ni DL50**, avertissement systématique.
  - **`animation.ts`** : 12 images déterministes (mulberry32, aucun `Math.random`) — niveau de remplissage, bulles, couleur, turbidité, tourbillons, légendes ; schéma réactionnel en 3 étapes.
  - **`labware.ts`** : export **MOL V2000** du motif pédagogique (hydrogènes implicites bornés à la formule cible, avertissement si le motif est partiel).
  - **`catalog.ts`** : 5 verreries (bécher, erlenmeyer, tube, fiole jaugée, cristallisoir), 7 instruments (pipette, burette, thermomètre, pH-mètre, conductimètre, agitateur, plaque chauffante), **22 espèces** manipulables (aucune substance dangereuse), 3 indicateurs colorés (hélianthine, BBT, phénolphtaléine), **5 familles de molécules** et **7 protocoles pédagogiques prêts à charger**.
- **Nouveau module applicatif `Labo` (`/labo`, phase 6)** — 5 onglets partageant un même état scientifique : **Paillasse & mélanges** (verrerie, instruments, versements, pH-mètre/conductimètre/thermomètre, bilan de matière en mmol, électroneutralité, échelle de pH, protocoles, exports CSV/JSON, journal), **Réactions & animations** (verrerie SVG animée pilotée par le moteur, réactions, courbe de titrage avec équivalence interpolée, schéma de transfert d'électrons Fe/Cu, compte rendu), **Atelier de molécules** (assemblage d'atomes parmi les 118 éléments, formule/masse/familles/propriétés, schéma animé, export MOL, envoi vers Molecule Studio via `?atoms=`), **Effets sur organismes** (4 organismes modèles, fraction prélevée, indicateur d'activité, explicabilité), **Familles & schémas** (atlas des familles, verrerie, instruments).
- **Composants** : `apps/web/src/features/lab/{LabPage,LabControls,LabBench,LabReactions,LabCharts,LabMoleculeBuilder,LabSchematic→MoleculeSchematic,LabOrganisms,LabAtlas}.tsx` + `lab.css` (verrerie SVG avec clip-path, bulles, tourbillons, flamme, agitateur, courbe de titrage, échelle de pH, respect de `prefers-reduced-motion`).
- **Icônes** : ajout de `drop`, `beaker`, `gauge`, `wave`, `flame`, `thermometer` (`apps/web/src/components/Icon.tsx`).
- **Pont moteur** : `apps/web/src/scientific/wetLabClient.ts` (masses atomiques et symboles injectés depuis le jeu des 118 éléments), enregistrement dans `engineRegistry` (`wetlab-simulator`, 9ᵉ moteur opérationnel) et dans le registre des modules.
- **Molecule Studio** : prise en charge du paramètre `?atoms=<formule de Hill>` pour ouvrir un composé préparé dans le Labo (gabarit de chaîne explicite, aucune connectivité inventée).

### Modifié
- **`apps/web/src/i18n/fr.ts`** : nouvelle section `lab` complète (≈ 120 libellés), entrée de navigation `nav.lab`.
- **`apps/web/src/app/{routes.tsx,AppShell.tsx,modules.ts}`**, **`apps/web/src/features/home/HomePage.tsx`** : route `/labo`, entrée de navigation et fiche module (phase 6, moteur `wetlab-simulator` requis).
- **BioLab** : le bandeau de sécurité et les limites du module distinguent désormais explicitement BioLab (aucun test sur organisme) du Labo de chimie (modèle mathématique borné, sans donnée de toxicité).
- **Versions** : racine (`nexus-lab`), `@nexus-lab/web` → `0.9.0` ; nouveau paquet `@nexus-lab/wetlab-engine@0.1.0`.

### Vérifié dans cet environnement
- `pnpm install` (mise à jour du lockfile pour le nouveau workspace) : OK
- `pnpm -r typecheck` : **13/13** paquets sans erreur.
- `pnpm -r test` : **214/214** tests passants dans **28 fichiers** (`wetlab-engine` 25 tests / 2 fichiers + `apps/web` 133 tests / 16 fichiers, dont le test de page `/labo` dans `pages.smoke.test.tsx`).
- `pnpm --filter @nexus-lab/web build` : succès dans les deux bases (`VITE_BASE=/nexus-lab/app/` et `/`), Vite 8.3.8, `PWA v2.0.0`, **107 entrées** précachées (≈ 9,74 Mio), chunk `LabPage` dédié (JS + CSS).
- Aperçu local (`vite preview`, `0.0.0.0:4173`) : HTTP 200 sur `/`, `/labo`, `/molecules/atelier`, `/assistant` et sur le chunk `LabPage` ; rendu SVG de la verrerie vérifié (liquide teinté par l'indicateur, graduations, pH-mètre 3,13, thermomètre, burette, agitateur).

### Documentation
- **`docs/ADR/0013-labo-de-chimie-virtuel.md`** (nouvelle ADR) : contexte, modèle scientifique borné, exception motivée « thread principal », conditions d'usage des organismes modèles, conséquences.
- **`docs/SCIENTIFIC_MODELS.md`** : nouvelle §9 complète (électroneutralité, tableau des 5 réactions, atelier de molécules, `organism-response-v1`), moteurs enregistrés en 0.9.0, nouvelles lignes de versionnage, limites du labo.
- **`docs/SECURITY.md`** : §1 « Labo de chimie (Phase 6) » (liste fermée de 22 espèces, aucun protocole, aucun organisme vivant) et §3 validations d'entrées du `/labo`.
- **`README.md`**, **`docs/ARCHITECTURE.md`**, **`TECHNICAL_SPEC.md`**, **`docs/ROADMAP.md`** : module `/labo`, **9 modules / 9 moteurs**, `packages/wetlab-engine`, **214 tests / 28 fichiers**, compteurs PWA.

## [0.8.3] — 2026-11-19 — Lien permanent « ← Site Arkanos » dans la barre haute

### Ajouté
- **`apps/web/src/app/AppShell.tsx`**, **`apps/web/src/app/shell.css`**, **`apps/web/src/i18n/fr.ts`** : ajout dans la barre haute permanente (`.topbar`, visible sur desktop et mobile) d'un lien HTML classique **`← Site Arkanos`** (`<a href="/index.html" class="topbar__back">`, sans routage React ni `target="_blank"`) permettant de quitter `/nexus-lab/app/` vers la racine du portail Arkanos en remplaçant durablement le bouton flottant intérimaire du site.
- **`apps/web/src/app/AppShell.test.tsx`** : 3 tests vérifiant la présence d'un unique lien `← Site Arkanos` vers `/index.html`, la conservation du chemin absolu même sous `basename="/nexus-lab/app"`, et l'affichage de la version et du statut réseau dans `.topbar`.

### Modifié
- **Versions** : racine (`nexus-lab`) et `@nexus-lab/web` → `0.8.3`.

### Vérifié dans cet environnement
- `pnpm install --frozen-lockfile` : OK
- `pnpm -r typecheck` : **12/12** paquets sans erreur.
- `pnpm -r test` : **188/188** tests passants dans 26 fichiers (`56` dans les paquets partagés + `132` dans `apps/web`, dont 3 dans `AppShell.test.tsx`).
- `VITE_BASE=/nexus-lab/app/ pnpm --filter @nexus-lab/web... build` : succès (Vite 8.3.8, `PWA v2.0.0`, `103` entrées précachées / `9 625,90 KiB`, Service Worker scopé à `/nexus-lab/app/`).
- `pnpm --filter @nexus-lab/web... build` (base `/`) : succès (`103` entrées précachées / `9 625,36 KiB`).

## [0.8.2] — 2026-11-19 — Intégration portail Arkanos, publication automatique et correctifs 3D

### Ajouté
- **Workflow de publication automatique** (`.github/workflows/nexus-publish.yml`) : sur chaque tag `v*.*.*`, exécute `pnpm install --frozen-lockfile`, `pnpm -r typecheck`, `pnpm -r test`, compile l'application avec `VITE_BASE=/nexus-lab/app/` et la configuration Supabase publique, puis met à jour `nexus-lab/app/` et `assets/data/nexus-lab.json` sur `main` du dépôt `Studio-Arkanos/Arkanos-sites` via le secret `ARKANOS_SITES_DISPATCH_TOKEN`.
- **Correctif WebGL1/WebGL2 pour `3dmol@2.5.5`** (`apps/web/src/features/molecules/viewer3d/patch3dmol.ts`, `patch3dmol.test.ts`) : réécriture des shaders GLSL incompatibles (suppression des affectations sur `varying` `vColor *=` en `vec4`/`vec3` et repli vers les attributs, suppression des gardes `EXT_frag_depth`, suppression de `OES_texture_float` / `WEBGL_color_buffer_float` pour le rendu FBO/SSAO et protection de la projection orthographique / FBO).

### Modifié
- **`apps/web/vite.config.ts`** : ajout de `base: process.env.VITE_BASE || "/"` et configuration du manifeste PWA (`id: "/nexus-lab/app/"`, `start_url: "."`, `scope: "."`) pour rester scopé au sous-chemin du portail Arkanos.
- **`apps/web/src/app/App.tsx`** : `BrowserRouter` reçoit `basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}`.
- **`apps/web/src/services/oneid.ts`**, **`apps/web/src/services/oneid.test.ts`** : repli **en lecture seule** dans `localStorageTokenStore().get()` sur la session portail Supabase (`sb-pjphcxjjgdtefnkodgdx-auth-token`, avec conversion `expires_at` secondes → millisecondes) sans jamais modifier cette clé.
- **`apps/web/src/features/molecules/viewer3d/engine3dmol.ts`**, **`apps/web/src/features/molecules/Viewer3D.tsx`**, **`apps/web/src/features/biolab/BioAtlasTab.tsx`**, **`apps/web/src/features/molecules/molecules.css`**, **`apps/web/src/features/biolab/biolab.css`**, **`apps/web/src/features/materials/materials.css`**, **`apps/web/src/styles/base.css`** : amélioration du cadrage 3D (`computeFitZoomFactor`), canvas dédié avec cycle de vie/redimensionnement `dispose()` et RAF plein écran, respect de `reduceMotion` sur l'auto-rotation, export PNG durci, correction des `z-index`/`.v3d`, et correction des jetons CSS et `min-width: 0` en grille.
- **Versions** : racine (`nexus-lab`) et `@nexus-lab/web` → `0.8.2`.

### Vérifié dans cet environnement
- `pnpm install --frozen-lockfile` : OK
- `pnpm -r typecheck` : **12/12** paquets sans erreur.
- `pnpm -r test` : **185/185** tests passants dans 25 fichiers (`56` dans les paquets partagés + `129` dans `apps/web`).
- `VITE_BASE=/nexus-lab/app/ pnpm --filter @nexus-lab/web... build` : succès (`dist/index.html` référence `/nexus-lab/app/assets/...` et `/nexus-lab/app/manifest.webmanifest` avec `start_url: "."`, `scope: "."`, `id: "/nexus-lab/app/"`).
- `pnpm build` (base `/`) : succès (Vite 8.3.8, `PWA v2.0.0`, 103 entrées précachées).

## [0.8.1] — 2026-11-19 — Correctif d'affichage Modules / barre haute et rafraîchissement PWA

### Modifié
- **`apps/web/src/features/home/HomePage.tsx`**, **`apps/web/src/styles/base.css`**, **`apps/web/src/app/shell.css`** : remplacement de `.row.between` par `.module-row` pour maintenir les badges `Disponible` alignés à droite sans retour à la ligne sur les libellés multi-mots, et ajout de `white-space: nowrap; flex: none` sur `.navlink__soon`.
- **`apps/web/src/app/AppShell.tsx`** : affichage discret de la version courante (`v0.8.1`) dans la barre supérieure (`.topbar`) à côté du statut réseau.
- **`apps/web/src/app/pwa.tsx`**, **`apps/web/vite.config.ts`**, **`apps/web/src/storage/settings.ts`** : unification du suivi `useRegisterSW()` (`PwaUpdateBanner` + `usePwaStatus` sans double enregistrement), vérification proactive `registration.update()` au retour sur l'onglet et à la reconnexion, `cleanupOutdatedCaches: true` dans Workbox, et désinscription des Service Workers obsolètes dans `clearAppCaches()`.
- **Versions** : racine (`nexus-lab`) et `@nexus-lab/web` → `0.8.1`.

### Vérifié dans cet environnement
- `pnpm install --frozen-lockfile` : OK
- `pnpm -r typecheck` : **12/12** paquets sans erreur.
- `pnpm -r test` : **175/175** tests passants dans 24 fichiers (`simulation-contracts` 8, `one-id-client` 4, `chemistry` 9, `test-fixtures` 2, `data-sources` 3, `molecular-engine` 5, `reaction-engine` 7, `materials-engine` 5, `biolab-engine` 6, `assistant-engine` 7, `web` 119).
- `pnpm build` : succès (Vite 8.3.8, `PWA v2.0.0`, 103 entrées précachées).

## [0.8.0] — 2026-11-15 — Phase 5 NEXUS AI : assistant scientifique pédagogique local-d'abord

### Ajouté
- **Paquet `@nexus-lab/assistant-engine`** (`0.1.0`, ADR-0012) :
  - **Garde-fou unifié (`safety.ts`)** : applique à toute requête en langage naturel les filtres de sécurité de `@nexus-lab/reaction-engine` et `@nexus-lab/biolab-engine`, complétés par le refus strict des diagnostics médicaux, ordonnances, posologies, protocoles opératoires et tentatives de contournement.
  - **Moteur `nexus-assistant 1.0.0` (niveau `L1`, `ScientificEngine`)** :
    - Délégation déterministe automatique des équations chimiques à `balanceChemicalEquation` (`equation-balancer`, `BigInt`) et des formules/masses molaires à `molarMass` (`nexus-mass`, composition massique `%`), avec `CalculationMetadata` et empreinte SHA-256 complètes.
    - Interrogation directe des jeux embarqués sourcés (`118` éléments PubChem, `30` molécules, `12` matériaux `CURATED_MATERIALS`, `14` réactions curées, `3` modèles cellulaires BioLab) en conservant visibles les grandeurs indisponibles (`null`).
    - Glossaire scientifique multi-niveaux (`SCIENTIFIC_GLOSSARY` : Découverte / Lycée / Supérieur) avec formules, unités, limites et liens vers les modules associés, et repli honnête `out-of-scope` (« information non vérifiable sans inventer de valeur »).
    - Banque d'entraînement sourcée (`QUIZ_BANK`) et générateur de trame structurée de compte rendu Markdown (`buildReportDraft`).
- **Interface `/assistant` (`apps/web/src/features/assistant/AssistantPage.tsx`) et client (`assistantClient.ts`)** :
  - **3 onglets** : *Assistant & Interprétation* (exemples cliquables, historique local, citations internes cliquables, `<CalculationMeta />`, journalisation), *Glossaire & Limites* (recherche et filtre par domaine/niveau 100 % hors ligne), et *Entraînement & Compte rendu* (quiz sourcé avec correction, export `.md`, copie et création de projet local).
  - **Connecteur IA rédactionnel distant facultatif** (`optionalRemoteReformulate`) : strictement **désactivé par défaut**, indisponible hors ligne, à clé API conservée uniquement en mémoire de session (jamais enregistrée sur disque) et alimenté uniquement par un contexte pré-filtré et sourcé localement.
- **Documentation & ADR** : **ADR-0012**, mise à jour de `CHANGELOG.md`, `README.md`, `TECHNICAL_SPEC.md` et `docs/{ARCHITECTURE,SCIENTIFIC_MODELS,SECURITY,ROADMAP}.md`.

### Modifié
- **`apps/web/src/app/{AppShell,routes,modules}.ts`**, **`HomePage.tsx`**, **`LibraryPage.tsx`**, **`labReports.ts`** : activation du module `assistant` (`1.0.0`, phase 5) et extension de `labReportsStore` (`assistant`).
- **`apps/web/src/scientific/engines/registry.ts`** : **8 moteurs opérationnels** enregistrés (`nexus-assistant 1.0.0` promu disponible).
- **Versions** : racine (`nexus-lab`) et `@nexus-lab/web` → `0.8.0` ; `@nexus-lab/assistant-engine` → `0.1.0`.

### Limites explicites conservées
- Coques natives Android / bureau toujours différées sous ADR-0005 ; API serveur FastAPI et locale `en` non construites dans cet environnement.
- NEXUS AI ne remplace aucun moteur de calcul spécialisé (`rdkit-js`, `virtual-lab`, `crystal-lattice-solver`, `biolab-simulator`), n'invente aucune valeur absente et exclut tout conseil médical ou protocole expérimental.

### Vérifié dans cet environnement
- `pnpm install --frozen-lockfile` : OK
- `pnpm -r typecheck` : **12/12** paquets sans erreur.
- `pnpm -r test` : **175/175** tests passants dans 24 fichiers (`simulation-contracts` 8, `one-id-client` 4, `chemistry` 9, `test-fixtures` 2, `data-sources` 3, `molecular-engine` 5, `reaction-engine` 7, `materials-engine` 5, `biolab-engine` 6, `assistant-engine` 7, `web` 119).
- `pnpm build` : succès (Vite 8.3.8, `PWA v2.0.0`, 103 entrées précachées / 9 612,14 KiB).

## [0.7.0] — 2026-11-15 — Phase 4 Materials Lab & BioLab éducatif abstrait

### Ajouté
- **Paquet `@nexus-lab/materials-engine`** (`0.1.0`, ADR-0011) :
  - **Référentiel sourcé de 12 matériaux (`CURATED_MATERIALS`)** : métaux (`cuivre`, `fer-alpha`, `aluminium`, `titane-alpha`), semi-conducteur (`silicium`), céramiques (`diamant`, `nacl-halite`, `oxyde-magnesium`, `silice-vitreuse`), polymères (`pehd`, `ptfe`) et composite (`cfrp-epoxy`). Chaque propriété affiche unité, conditions de mesure, statut (`measured | database | unknown`) et sources bibliographiques (`CRC Handbook`, `CODATA 2022`, `COD`, `NIST WebBook`, `ASM/ASTM`). Les grandeurs non définies (fusion du diamant à 1 atm, résistivité/dureté isotrope du CFRP) et les mailles des solides amorphes/composites restent explicitement `null` / indisponibles.
  - **Moteur `crystal-lattice-solver 1.0.0` (niveau `L2`)** : modélisation déterministe des 6 systèmes (`sc`, `bcc`, `fcc`, `diamond`, `hcp`, `rocksalt`), calcul exact du volume de maille, motifs par maille `Z`, coordinence, distance premier voisin, rayon de sphère dure, facteur de compacité atomique (APF), masse volumique cristallographique théorique (CODATA 2022 `N_A = 6,02214076×10²³ mol⁻¹`), génération 3D SDF V2000 et projection 2D. Refus explicite d'extrapoler des propriétés macroscopiques (module d'Young, conductivité, dureté) à partir de la maille seule.
- **Paquet `@nexus-lab/biolab-engine`** (`0.1.0`, ADR-0011) :
  - **Garde-fou sécurité par conception (`safety.ts`)** : bloque avant exécution toute requête impliquant agents pathogènes, toxines, édition génétique (`CRISPR`, clonage, vecteurs), culture cellulaire, diagnostics cliniques ou posologies.
  - **Atlas cellulaire & modèles structuraux (`cellModels.ts`)** : 3 schémas interactifs de cellules (`eukaryote-animal`, `eukaryote-plant`, `prokaryote`) accompagnés chacun de leur fiche de transparence normalisée (`BioModelDisclosure` en 7 champs), générateur d'hélice B-ADN canonique idéalisée 10 pb (`buildCanonicalBdnaPdb` + `buildCanonicalBdnaSdf`), et renvois vers 5 biomolécules de référence PubChem vérifiées (`glucose`, `glycine`, `acide-ascorbique`, `cholesterol`, `uree`).
  - **Moteur `biolab-simulator 1.0.0` (niveau `L3`)** : 4 scénarios pédagogiques abstraits et déterministes (`enzyme-kinetics` Michaelis-Menten + inhibition compétitive, `membrane-osmosis` van 't Hoff, `central-dogma` ADN → ARNm → peptide sur les 64 codons, `cellular-respiration` bilan ATP/NADH/CO₂ aérobie vs fermentations) et export CSV (`biolabToCsv`).
- **Web Worker Phase 4** (`apps/web/src/scientific/phase4.worker.ts` + `phase4WorkerClient.ts`) isolant `crystal-lattice-solver` et `biolab-simulator` hors fil principal avec `AbortSignal` et repli Node/Vitest.
- **Page `MaterialsPage` (`/materiaux`)** : onglet *Référentiel & Comparateur* (filtres, fiche sourcée complète, comparateur côte à côte jusqu'à 3 matériaux, export JSON, passerelle « Explorer la maille en 3D ») et onglet *Mailles cristallines 3D* (préréglages sourcés, paramètres personnalisés avec masses PubChem, visualisation 3Dmol.js / repli SVG 2D, export `.mol`, journalisation).
- **Page `BioLabPage` (`/biolab`)** : onglet *Atlas cellulaire & Biomolécules* (SVG interactif des organites, double hélice B-ADN 3D/2D + export `.pdb`, galerie biomolécules) et onglet *Simulations éducatives (L3)* (curseurs interactifs, graphiques SVG, tableaux, fiche `BioDisclosureCard` systématique, export CSV, journalisation).
- **Documentation & ADR** : **ADR-0011**, mise à jour de `TECHNICAL_SPEC.md`, `README.md`, `CHANGELOG.md` et `docs/{ARCHITECTURE,SCIENTIFIC_MODELS,DATA_SOURCES,SECURITY,ROADMAP}.md`.

### Modifié
- **`Viewer3D.tsx`** : prise en charge des badges d'origine personnalisables (`originBadgeText`, `originTitleText`) pour les mailles calculées et le modèle éducatif B-ADN.
- **`apps/web/src/app/{AppShell,routes,modules}.ts`**, **`HomePage.tsx`**, **`LibraryPage.tsx`**, **`labReports.ts`** : activation de `materials` et `biolab` (`1.0.0`, phase 4), accès rapide depuis l'accueil, extension de `labReportsStore` (`materials` / `biolab`).
- **`apps/web/src/scientific/engines/registry.ts`** : 7 moteurs opérationnels enregistrés (`crystal-lattice-solver` et `biolab-simulator` promus disponibles).
- **Versions** : racine (`nexus-lab`) et `@nexus-lab/web` → `0.7.0` ; nouveaux paquets `@nexus-lab/materials-engine` et `@nexus-lab/biolab-engine` → `0.1.0`.

### Limites explicites conservées
- Coques natives **Android (Capacitor)** et **bureau (Tauri 2)** non construites dans cet environnement faute d'outillage Rust/Android SDK (ADR-0005 toujours en vigueur).
- Aucune extrapolation de propriétés macroscopiques depuis la maille cristalline ; aucune prédiction biologique clinique, pharmacologique ou expérimentale dans BioLab.

### Vérifié dans cet environnement
- `pnpm -r typecheck` : **11/11** paquets sans erreur.
- `pnpm -r test` : **164/164** tests passants dans 23 fichiers (`simulation-contracts` 8, `one-id-client` 4, `chemistry` 9, `test-fixtures` 2, `data-sources` 3, `molecular-engine` 5, `reaction-engine` 7, `materials-engine` 5, `biolab-engine` 6, `web` 117).
- `pnpm build` : succès (Vite 8.3.8, `PWA v2.0.0`, 100 entrées précachées / 9 553,69 KiB dont `phase4.worker`, `reaction.worker`, `rdkit.worker` et `RDKit_minimal.wasm`).

## [0.6.0] — 2026-11-15 — Phase 3 Reaction Engine & Virtual Lab : équilibrage matriciel exact (BigInt) et laboratoire virtuel

### Ajouté
- **Paquet `@nexus-lab/reaction-engine`** (`0.1.0`, ADR-0010) :
  - **Garde-fou sécurité par conception (`safety.ts`)** : bloque avant tout calcul les requêtes à caractère opératoire (`synthèse`, `recette`, `protocole`, `purifier`, `concentrer`, …) ainsi que les substances dangereuses ou réglementées.
  - **Parseur d'équations chimiques (`equationParser.ts`)** : flèches `->`, `→`, `<->`, `=`, états `(s)/(l)/(g)/(aq)`, espèces neutres, ioniques (`Fe^2+`, `MnO4^-`, `SO4^2-`) et électrons (`e-`), borné à 500 caractères et 12 espèces.
  - **Moteur `equation-balancer 1.0.0` (niveau `L1`)** : équilibrage matriciel exact par élimination de Gauss-Jordan rationnelle (`BigInt`, sans arrondi flottant), vérification indépendante élément par élément et de la charge électrique totale, calcul des masses molaires stœchiométriques sur les 118 éléments, explication étape par étape, refus explicite des équations impossibles ou sous-déterminées (`nullité ≠ 1`) et **distinction explicite équilibre mathématique ≠ faisabilité thermodynamique/expérimentale**.
  - **Répertoire pédagogique (`CURATED_REACTIONS`)** : 14 transformations scolaires sûres et sourcées (combinaison, décomposition, acido-basique, oxydoréduction, précipitation, combustion théorique, changement d'état physique).
  - **Moteur `virtual-lab 1.0.0` (niveaux `L1` / `L3`)** : 5 expériences virtuelles reproductibles et sûres (`density-identification`, `aqueous-dilution`, `ph-pedagogical`, `phase-change-water`, `mass-conservation`) avec génération de séries XY, tableaux de mesures et export CSV (`virtualLabToCsv`).
- **Web Worker Phase 3** (`apps/web/src/scientific/reaction.worker.ts` + `reactionWorkerClient.ts`) : exécution isolée hors fil principal navigateur avec support d'`AbortSignal` et repli direct sans Worker pour Vitest/Node.
- **Page `SimulationsPage` (`/simulations`)** :
  - **Onglet Équilibreur & Réactions** : saisie d'équation, catalogue filtrable par catégorie, tableau de conservation atomes/charges, calculateur stœchiométrique théorique (`ξ`), étapes de résolution, historique de session, `CalculationMeta` et enregistrement dans le journal.
  - **Onglet Laboratoire Virtuel** : 5 expériences avec objectifs/modèle/limites visibles, schémas vectoriels SVG des instruments (`VirtualApparatusSvg`), graphique SVG `VirtualChartSvg`, tableau de mesures, observations personnelles, exports **CSV** et **JSON** et enregistrement dans le journal (`labReportsStore`).
- **Journal local `labReportsStore`** (`apps/web/src/storage/labReports.ts`) persisté dans IndexedDB v3 (`settings.lab_reports_v1`), affiché sur l'accueil (`HomePage`) et effacé proprement lors de la réinitialisation complète dans Paramètres.
- **Documentation & ADR** : **ADR-0010**, refonte complète de **`TECHNICAL_SPEC.md` (`0.3.0 → 0.6.0`)**, mise à jour de `docs/{ARCHITECTURE,SCIENTIFIC_MODELS,SECURITY,ROADMAP}.md`, `README.md`, `CHANGELOG.md`.

### Modifié
- **`apps/web/src/app/{AppShell,routes,modules}.ts`** : module `simulations` promu `available` (`1.0.0`, phase 3) dans la navigation et le registre des modules.
- **`apps/web/src/scientific/engines/registry.ts`** : `equation-balancer 1.0.0` et `virtual-lab 1.0.0` enregistrés comme opérationnels ; `crystal-lattice-solver` (Phase 4 — Materials Lab) enregistré comme moteur `planned`.
- **Versions** : racine (`nexus-lab`) et `@nexus-lab/web` → `0.6.0` ; nouveau paquet `@nexus-lab/reaction-engine` → `0.1.0`.

### Limites explicites conservées
- L'équilibreur ne détermine ni la spontanéité thermodynamique (`ΔG°`) ni la cinétique chimique.
- Les expériences du laboratoire virtuel reposent sur des modèles pédagogiques idéalisés (aucune consigne opératoire ni transposition à une manipulation réelle).

### Vérifié dans cet environnement
- `pnpm -r typecheck` : 9/9 paquets sans erreur.
- `pnpm -r test` : **151/151** tests passants dans 21 fichiers (`simulation-contracts` 8, `one-id-client` 4, `chemistry` 9, `test-fixtures` 2, `data-sources` 3, `molecular-engine` 5, `reaction-engine` 7, `web` 113).
- `pnpm build` : succès (Vite 8.3.8, `PWA v2.0.0`, 94 entrées précachées / 9 361,47 KiB dont `reaction.worker`, `rdkit.worker` et `RDKit_minimal.wasm`).

## [0.5.0] — 2026-11-15 — Phase 2 Molecule Studio : RDKit.js en Web Worker, éditeur 2D, imports/exports, PubChem optionnel

### Ajouté
- **Paquets extraits du socle Phase 2** (ADR-0009) :
  - `@nexus-lab/chemistry` (`0.1.0`) : analyse de formule (`formula-v1`), masse molaire & **composition massique (%)** (`mass-v1`, `mass-composition-v1`), couches électroniques, parseur + sérialiseur SDF/MOL V2000 (`serializeSdfV2000`), géométrie 3D et palette partagée `elementColors` (9 tests).
  - `@nexus-lab/test-fixtures` (`0.1.0`) : jeux de référence sourcés PubChem / NIST / COD (masses molaires, masses exactes, MOL V3000, cas d'erreur structurels, géométries expérimentales) (2 tests).
  - `@nexus-lab/data-sources` (`0.1.0`) : contrat `ScientificDataProvider`, cache en mémoire et **`PubChemDataProvider`** (pause ≥ 250 ms entre requêtes, timeout 9 s, `AbortSignal`, cache local daté 30 jours, mode hors ligne strict) (3 tests).
  - `@nexus-lab/molecular-engine` (`0.1.0`) : moteur **`rdkit-js 1.0.0`** (niveau `L2`, adossé à `@rdkit/rdkit@2026.9.2` BSD-3-Clause), `nexus-mass 1.1.0` (pourcentages massiques), `nexus-structure-check 1.0.0` (`parser-v2`, `validator-v2`), exécuteurs Worker / direct avec annulation (`AbortSignal`) et adaptation du thème SVG (`themeRdkitSvgDark`) (5 tests).
- **Web Worker RDKit.js + précache PWA** : `apps/web/src/scientific/rdkit.worker.ts` exécute RDKit WASM hors du fil principal (aucun code JS RDKit sur le thread UI navigateur) ; `RDKit_minimal.wasm` pré-caché dans Workbox (`maximumFileSizeToCacheInBytes: 10 Mio`).
- **Molecule Studio (`/molecules/atelier`)** :
  - **Éditeur moléculaire 2D interactif** (`MoleculeEditor.tsx`) utilisable au clavier, à la souris et au tactile (cibles ≥ 44 px) : atomes (accès rapide 10 éléments + liste des 118 éléments), liaisons (simple/double/triple/aromatique), charges formelles, sélection/déplacement, gomme, annuler/rétablir, alignement 2D CoordGen RDKit, modèles de départ (Éthanol, Benzène, Acide acétique, Acide (S)-lactique, Eau).
  - **Analyse en continu** (L1 + L2 en Worker avec debounce et bouton d'annulation) : formule brute (notation de Hill), masse molaire conventionnelle, **masse exacte monoisotopique** (`CalcExactMolWt`), **composition massique (%)**, stéréochimie CIP `(R)/(S)` et `(E)/(Z)`, descripteurs 2D RDKit (TPSA, CLogP, HBD/HBA, liaisons rotatives, cycles, fraction sp³), identifiants canoniques (SMILES, InChI, InChIKey) et prévisualisation SVG sécurisée (`<img src="data:image/svg+xml;charset=utf-8,...">`, zéro `dangerouslySetInnerHTML`).
  - **Import & Exports** : import texte ou fichier (`.mol`, `.sdf`, `.smi`, `.smiles`, ≤ 2 Mio) aux formats SMILES et MOL/SDF (V2000 et V3000) avec refus explicite d'InChI ; exports locaux **`.mol` (V2000)**, **`.svg`** et **`.png`** ; sauvegarde directe dans les notes d'un projet local.
  - **Recherche PubChem en ligne optionnelle** : recherche manuelle par nom ou CID, respect du mode hors ligne, enregistrement dans IndexedDB `v3` (`pubchemCache`) avec date de récupération et chargement dans l'atelier.
- **Documentation & déploiement** : [`docs/DEPLOYMENT_CSP.md`](docs/DEPLOYMENT_CSP.md) (politique CSP avec `'wasm-unsafe-eval'`, `worker-src 'self'`, `img-src 'self' data: blob:`, note explicite sur `3Dmol.js` et Nginx/statique) et **ADR-0009**.

### Modifié
- **`MolarMassCalculator`** : colonne `% massique` alimentée par `nexus-mass 1.1.0`.
- **`MoleculeDetailPage`** : bouton « Ouvrir dans l'atelier », ligne « Composition massique (%) » calculée (`mass-composition-v1`), et stéréochimie CIP `(R)/(S)` / `(E)/(Z)` calculée en direct via `rdkit-js` (L2).
- **`MoleculeLibraryPage`, `HomePage`, `LibraryPage`, `SettingsPage`, `app/modules.ts`** : activation de `/molecules/atelier`, `molecules` promu `2.0.0` (phase 2), `rdkit-js` vérifié opérationnel à l'exécution, licences RDKit MinimalLib affichées.
- **IndexedDB `v3`** (`apps/web/src/storage/db.ts`) : ajout non destructif du store `pubchemCache` (`by-query`, `by-cachedAt`), migration testée.
- **Versions** : racine (`nexus-lab`) et `@nexus-lab/web` → `0.5.0` ; nouveaux paquets `chemistry`, `data-sources`, `molecular-engine`, `test-fixtures` → `0.1.0`.

### Limites explicites conservées
- Entrée `InChI=...` non prise en charge (RDKit MinimalLib ne parse pas InChI ; sortie `InChI` / `InChIKey` produite) ; aucune génération locale de conformères 3D (ETKDG/MMFF absents de MinimalLib).

### Vérifié dans cet environnement
- `pnpm -r typecheck` : 8/8 paquets sans erreur.
- `pnpm -r test` : **141/141** tests passants dans 20 fichiers (`simulation-contracts` 8, `one-id-client` 4, `chemistry` 9, `test-fixtures` 2, `data-sources` 3, `molecular-engine` 5, `web` 110).
- `pnpm build` : succès (Vite 8.3.8, `PWA v2.0.0`, 90 entrées précachées / 9 251,72 KiB dont `RDKit_minimal.wasm` et `rdkit.worker`).

## [0.4.1] — 2026-11-15 — Dépôt GitHub, intégration continue et régularisation des ADR

Lot de régularisation documentaire et d'intégration continue suite à la mise sur GitHub de l'historique complet `0.1.0 → 0.4.0` (PR #1 sur `main`, tags `v0.3.0` et `v0.4.0`). Aucun changement fonctionnel dans l'application.

### Ajouté
- **Workflow CI GitHub Actions** (`.github/workflows/ci.yml`) : sur `push` / `pull_request` vers `main` et déclenchement manuel, vérification sur Node 20 avec pnpm `10.34.9` (`pnpm install --frozen-lockfile`, `pnpm -r typecheck`, `pnpm -r test`, `pnpm build`).
- **ADR-0008** (`docs/ADR/0008-gouvernance-adr-ci-et-versions-correctives.md`) : consigne les décisions de régularisation des ADR, d'intégration continue, de versionnement SemVer obligatoire pour chaque lot Drive et d'adoption de `main` comme branche principale unique.

### Modifié
- **Registre `docs/ADR/README.md`** : ajout de l'ADR-0007 et de l'ADR-0008, mention du remplacement partiel de l'ADR-0006.
- **ADR-0006 (`docs/ADR/0006-profils-de-performance.md`)** : texte d'origine du point 3 rétabli (conformément à la règle d'immutabilité du registre) avec mention de traçabilité en en-tête vers l'ADR-0007.
- **`README.md`** : mise à jour vers la version `0.4.1` (URL du dépôt GitHub, mention de la synchronisation optionnelle Arkanos ONE ID, chiffres de vérification actualisés).
- **Versions** : racine (`nexus-lab`) et `@nexus-lab/web` → `0.4.1` (`@nexus-lab/domain` `0.3.0`, `@nexus-lab/simulation-contracts` `0.2.0`, `@nexus-lab/one-id-client` `0.1.0` inchangés).

### Vérifié dans cet environnement
- `pnpm install --frozen-lockfile` : 5 projets du workspace, 394 paquets, verrou intact.
- `pnpm -r typecheck` : 4/4 paquets sans erreur (`domain`, `one-id-client`, `simulation-contracts`, `web`).
- `pnpm -r test` : **118/118** tests passants dans 16 fichiers (`simulation-contracts` 8, `one-id-client` 4, `web` 106).
- `pnpm build` : succès (Vite 8.3.8, 130 modules, `PWA v2.0.0`, 86 entrées précachées / 1834,01 KiB).

## [0.4.0] — 2026-11-15 — Arkanos ONE ID : compte commun et synchronisation explicite des projets

### Ajouté
- **Paquet `@nexus-lab/one-id-client`** (sans dépendance d'exécution, `fetch` et magasin de session injectables) : connexion / inscription Supabase Auth, session rafraîchie automatiquement, appels RPC `one_id_*` et `nexus_*` avec déballage de l'enveloppe `{ ok, data, error }`. 4 tests.
- **Panneau « Compte Arkanos ONE ID »** dans les Paramètres : connexion / création de compte, synchronisation manuelle des projets avec bilan (envoyés / reçus / conflits / ignorés). Sans configuration (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — voir `apps/web/.env.example`) ou sans compte, l'application reste intégralement locale et hors ligne.
- **Synchronisation explicite** (`apps/web/src/services/oneid.ts`) : à la première utilisation, `one_id_touch_app('nexus_lab')` crée l'accès `user` ; envoi des projets modifiés, réception des projets distants, **conflit = copie locale conservée, jamais d'écrasement**. Les projets d'un autre compte ne sont jamais touchés.
- **Base IndexedDB v2** (non destructive) : `ownerId` et `syncedClientUpdatedAt` sur les projets ; les projets v1 existants sont conservés et marqués « non rattachés » (test de migration dédié).
- Tests : conversion projet ⇄ payload (2), migration v1 → v2 (1) — total **118 tests**.

### Base de données (projet Supabase Arkanos)
- Migrations `nexus_lab_0001_projects` + `nexus_lab_0002_sync_result` : schéma `nexus_lab` non exposé à PostgREST, table `projects` avec RLS propriétaire, RPC `nexus_projects_list`, `nexus_project_sync` (détection de conflit par horodatage client), `nexus_project_delete` — toutes gardées par `identity.has_app_access('nexus_lab')` et journalisées dans `identity.audit_logs`.

### Modifié
- Versions : racine, `@nexus-lab/web` → 0.4.0.

## [0.3.0] — 2026-11-14 — Studio 3D : visualiseur refondu, structures construites à partir de mesures

Réponse à l'audit du visualiseur 3D (repli « 2D de secours » abusif, rendu pauvre, diatomiques affichées comme un trait, H₂ et NaCl sans 3D). Aucune fonctionnalité retirée ; toutes les pages, données et tests existants conservés. ADR-0007.

### Ajouté
- **Adaptateur 3Dmol.js** `apps/web/src/features/molecules/viewer3d/engine3dmol.ts` : chargement différé avec 3 tentatives, sondage WebGL non destructif, styles (boules-bâtons / espace rempli avec rayons imposés / filaire), palette NEXUS LAB, surbrillance de sélection, superposition de mesures (cylindres pointillés + étiquette), rotation automatique, projection perspective/orthographique, vue « maison » déterministe (`framing()`, inclinaison initiale par origine), retour de vue animé (slerp), export PNG, redimensionnement gardé, libération du contexte WebGL à la destruction.
- **`Viewer3D` refondu** : états démarrage / prêt / échec avec raison et bouton « Réessayer » (le repli 2D n'est plus jamais permanent) ; bandeau d'informations au survol (symbole, nom français, numéro d'atome) ; **mesures** par clic (2 atomes → distance, 3 → angle) ; étiquettes d'éléments ; rotation automatique (désactivée si « réduire les animations ») ; plein écran (API ou repli CSS) ; aide intégrée ; raccourcis clavier (flèches, Maj + flèches, +/−, R, L, S, Échap) ; légende par élément ; cibles tactiles ≥ 44 px ; message adapté aux écrans tactiles.
- **Schéma 2 des fiches molécules** (`@nexus-lab/domain`) : `structures.sdf3dOrigin` (`pubchem-conformer` | `nexus-diatomic-from-measured-re` | `nexus-unit-cell-from-measured-lattice`), bloc `geometry` (`MoleculeGeometryInfo`), `MoleculeSummary.sdf3dOrigin`.
- **Structures 3D construites à partir de mesures** (`scripts/build-3d-structures.mjs`, paramètres sourcés dans `scripts/experimental-geometries.json`) : H₂ (re = 0,74144 Å, NIST WebBook) et NaCl (bloc 3×3×3 de la structure halite, a = 5,6401 Å, COD 9003308 ; rayons ioniques Shannon 1976). Géométries expérimentales annotées sur HCl, N₂, O₂, CO (re NIST) avec la longueur de liaison du conformère affichée en regard.
- Fiche molécule : bloc **« Géométrie expérimentale »** (statuts `measured` / `computed` / `database`, sources), notes d'origine sous la vue 3D ; bibliothèque : badge « 3D construite ».
- `src/scientific/geometry3d.ts` (étendue, distance, angle, `measure`, `bondLengths`, `framing`) et `src/scientific/elementColors.ts` (palette partagée 2D/3D, contraste ≥ 3:1 vérifié).
- Icônes : expand, compress, ruler, camera, play, pause, target, tag, help.
- Tests : `structures3d.test.ts` (5), `geometry3d.test.ts` (5), `elementColors.test.ts` (4) ; tests de rendu réécrits pour le nouveau comportement (eau : 2D par défaut sans WebGL, 3D à la demande avec repli expliqué et « Réessayer » ; NaCl : 3D construite, géométrie sourcée) ; `datasets.test.ts` : concordance `recordsWithout3dConformer` ↔ `sdf3dOrigin`. Total : **111 tests** (8 contrats + 103 application).
- Documentation : ADR-0007, `SCIENTIFIC_MODELS.md` §6.3 réécrite (trois origines, mesures interactives), `DATA_SOURCES.md` §2 bis (NIST, COD, Shannon : valeurs, URL, dates, conditions d'usage), `TECHNICAL_SPEC.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `README.md`.

### Modifié
- `PROFILE_EFFECTS` : `auto3d` et `effects3d` (occlusion ambiante + contours) vrais en Standard/Avancé, faux en Essentiel ; `MoleculeDetailPage` ouvre la 3D automatiquement hors profil Essentiel et ne verrouille plus la 2D ; texte du panneau Performance mis à jour (ADR-0006 amendée).
- Manifestes : `recordsWith3dConstructed`, `recordsWithExperimentalGeometry`, schéma 2 ; `scripts/build-manifests.mjs` patché en conséquence.
- `Viewer2D` utilise la palette partagée `elementColors.ts` ; `Badge` accepte `title`.
- `CONTRIBUTING.md` §7 : convention de publication et de journal des modifications dans le dossier Google Drive « Nexus Lab » (archive par version, changelog numéroté par modification, copie du `CHANGELOG.md`, spécifications, index).
- Versions : racine, `@nexus-lab/web`, `@nexus-lab/domain` → 0.3.0 (`@nexus-lab/simulation-contracts` inchangé, 0.2.0).

### Évalué puis non retenu
- `openchemlib` 9.26.0 (génération de conformères locale : MMFF94 ne type pas H₂, ressources de 1,3 Mo, aucun usage visible) et `three`/`@types/three` (aucun rendu personnalisé dans cette version) : installés pour évaluation, **retirés** avant publication — aucune nouvelle dépendance d'exécution.

### Vérifié dans cet environnement
- `pnpm -r typecheck` : 3/3 ; `pnpm -r test` : 111/111 ; `pnpm build` : OK (3Dmol 574 Ko / 164 Ko gzip différé ; précache 86 entrées ≈ 1,82 Mo).
- Sondage automatisé (Chromium sans écran, WebGL logiciel, hors dépôt) : 30/30 fiches rendues en 3D, 0 repli, 0 erreur console, en profil Essentiel comme en profil Standard (effets) ; tas JS stable sur 12 fiches ; survol, mesures (H₂ : 0,741 Å ; benzène C–C : 1,395 Å), étiquettes, rotation, projection, clavier, retour de vue, export PNG, plein écran et rotation tactile vérifiés par script.

### Non vérifié dans cet environnement
- Rendu sur GPU réel, gestes multipoints (pincement) sur téléphone, lecteur d'écran, perte de contexte WebGL réelle (le chemin est testé par construction : message + « Réessayer », sans simulation possible ici).

## [0.2.0] — 2026-11-14 — Monorepo, contrats de calcul, registre de modules

Alignement sur le cahier des charges technique v1.0 (étapes A–D de sa §20). Aucune fonctionnalité de 0.1.0 retirée ; toutes les pages, données et tests existants conservés.

### Ajouté
- **Monorepo pnpm** (`pnpm@10.34.9`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.npmrc` engine-strict/save-exact, `tsconfig.base.json`) — ADR-0001.
- **`@nexus-lab/domain`** (`packages/domain`) : types partagés issus de `src/scientific/types.ts`, plus `VerificationStatus`, `ScientificSource.transformations/verification`, `ModuleManifest`, `ModuleStatus`, `PlatformRequirement`.
- **`@nexus-lab/simulation-contracts`** (`packages/simulation-contracts`) : `ModelLevel` L0–L4, `CalculationStatus`, `CalculationMetadata` (§6.1), `ScientificEngine` (§6.2), `EngineResult`, `EngineRegistry`, `plannedEngine`, `stableStringify`/`sha256Hex` (Web Crypto, sentinelle `sha256-unavailable`), `startMetadata`/`finishMetadata`/`isCompleteMetadata` ; 8 tests — ADR-0003.
- **Moteurs** (`apps/web/src/scientific/engines/`) : `nexus-mass 1.0.0` (L1, enveloppe formula-v1 + mass-v1, avertissements charge ignorée / éléments sans masse atomique standard IUPAC) ; `nexus-structure-check 1.0.0` (L1, enveloppe parser-v1 + validator-v1) ; registre applicatif avec `rdkit-js` et `equation-balancer` déclarés **prévus** (indisponibles) ; `OPERATIONAL_ENGINE_IDS` vérifié par test.
- **Registre des modules** (`apps/web/src/app/modules.ts`, `useModules`) : manifestes §3.3, statut effectif résolu à l'exécution (moteurs + capacités), affiché sur l'accueil et dans les Paramètres — ADR-0004.
- **Profils de performance** (`services/capabilities.ts`) : détection des capacités, recommandation Essentiel/Standard/Avancé, choix manuel persistant, effets réels documentés (3D jamais automatique, anticrénelage désactivé en Essentiel) — ADR-0006.
- **Bloc « Méthode et limites »** (`components/CalculationMeta.tsx`) sous le calculateur de masse molaire : moteur, version, niveau, méthode, unités, hypothèses, limites, avertissements, statut, durée, empreinte SHA-256.
- **Manifestes de données** : `scripts/build-manifests.mjs` → `scientific-data/manifests/{index,periodic-table.manifest,reference-compounds.manifest}.json` (provenance, transformations, vérification, politique de débit, SHA-256) ; test de concordance des empreintes — ADR-0002.
- Paramètres : panneau **Performance** (profil, recommandation motivée, capacités détectées) et panneau **Modules et moteurs** ; vue « Automatique » du tableau périodique (liste sous 720 px).
- `normalizePreferences()` : lecture tolérante des préférences stockées (migration douce 0.1.0 → 0.2.0).
- Documentation : `TECHNICAL_SPEC.md`, `CONTRIBUTING.md`, `docs/ADR/0001`–`0006`, `docs/ARCHITECTURE.md` réécrit pour le monorepo, `SCIENTIFIC_MODELS` §7–§10, `DATA_SOURCES` (manifestes), `ROADMAP` alignée sur §16.
- Tests : 97 au total (8 contrats + 89 application), dont `engines.test.ts` (11), `modules.test.ts` (10), `datasets.test.ts` (4), 2 tests de rendu supplémentaires.

### Modifié
- Application déplacée dans `apps/web/` (`git mv`, sans réécriture) ; `package.json` → `@nexus-lab/web` 0.2.0 ; scripts à la racine (`pnpm dev/build/preview/typecheck/test/data:*`).
- Données déplacées dans `scientific-data/` (alias `@data/*`) ; scripts de récupération et d'icônes mis à jour en conséquence.
- Imports `@/scientific/types` → `@nexus-lab/domain`.
- Dépendance explicite `workbox-window 7.4.1` (requise par `virtual:pwa-register/react`, révélée par la résolution stricte de pnpm).
- `Viewer3D` : anticrénelage piloté par le profil.

### Supprimé
- `package-lock.json` (remplacé par `pnpm-lock.yaml`).

### Non vérifié dans cet environnement (inchangé)
- Installation PWA, service worker hors ligne, rendu WebGL, gestes tactiles, lecteurs d'écran : aucun navigateur disponible — procédure manuelle dans `README.md` §6.
- Android (Capacitor) et bureau (Tauri 2) : **non construits, non testés** (ADR-0005).

## [0.1.0] — 2026-11-14 — MVP (Phase 0 + Phase 1)

### Ajouté
- **Socle** : Vite 8 + React 19 + TypeScript 5.9 (strict), react-router 7, PWA (vite-plugin-pwa 2, Workbox, mise à jour sur demande), IndexedDB via idb 8, Vitest 4 + happy-dom + fake-indexeddb, polices Orbitron/Rajdhani/Share Tech Mono auto-hébergées, design tokens Arkanos (`tokens.css`), composants UI de base, icônes SVG inline, i18n (dictionnaire `fr` complet, `en` déclaré non disponible).
- **Données** : `scripts/fetch-elements.mjs` → `src/data/elements.json` (118 éléments PubChem, récupérés le 2026-11-14T14:32:54Z, noms français curés, groupe/période/bloc déterministes) ; `scripts/fetch-molecules.mjs` → bibliothèque de 30 molécules (propriétés, SDF 2D, conformère 3D quand disponible, 2026-11-14T14:33:57Z) ; `scripts/make-icons.py` → icônes PWA.
- **Moteur scientifique** (`src/scientific/`) : types avec statuts de provenance, `parseFormula` (formula-v1), `molarMass` (mass-v1), `parseSdf` V2000 (parser-v1), `electronShells`, `ElementRepository`, `MoleculeRepository`, `MoleculeParser` (SDF/MOL uniquement), `MoleculeValidator` (structurel ; valence/stéréo non pris en charge), `PropertyCalculator` (masse molaire, comptages).
- **Module 01 — Atomes** : tableau périodique 18 colonnes + vue liste, recherche (accents ignorés), filtres famille/état/période/groupe/bloc, légende, comparateur (max 4, `sessionStorage`), fiche élément complète (identité, physique, atomique, électronique, configuration, modèle de Bohr pédagogique, provenance), navigation précédent/suivant.
- **Module 02 — Molécules** : bibliothèque (cartes, catégories, recherche locale), fiche molécule (identité, identifiants copiables, propriétés PubChem, structure 2D SVG, 3D 3Dmol.js chargée à la demande avec repli 2D automatique, provenance), calculateur de masse molaire.
- **Module 09 — Projets** : création, édition avec sauvegarde automatique (900 ms, état affiché), ajout d'éléments/molécules depuis les fiches, notes, journal, archivage, duplication, suppression confirmée, export JSON/Markdown, export groupé, import validé (fichier unique ou groupé).
- **Module 08 — Bibliothèque** : provenance des jeux de données, références, historique de consultation.
- **Accueil** : modules disponibles / à venir, projets récents, derniers éléments et molécules consultés, stockage, connexion, mises à jour.
- **Paramètres** : taille du texte, animations réduites, vue par défaut du tableau, style 3D, langue (anglais désactivé), stockage et caches, diagnostic (service worker, WebGL, IndexedDB, navigateur, versions des données), confidentialité, à propos/licences, suppression des données locales.
- **Pages « À venir »** pour Simulations, Matériaux, BioLab, Assistant (sans bouton factice) ; page 404 ; ErrorBoundary.
- **Tests** : 62 tests dans 7 fichiers (formule, masse, éléments, SDF, adaptateurs, projets, rendu de toutes les pages).
- **Documentation** : README, ARCHITECTURE, SCIENTIFIC_MODELS, DATA_SOURCES, SECURITY, ROADMAP, CHANGELOG, LICENSE (MIT).

### Décisions
- Vitest 4 et happy-dom retenus car vitest 5 / jsdom 31 exigent Node ≥ 22 (environnement : Node 20.20.2).
- RDKit.js, Three.js, recherche PubChem en ligne, éditeur moléculaire, réactions, laboratoire virtuel, matériaux, BioLab, assistant, backend : **reportés** (voir ROADMAP.md).
- `parseFormula` refuse les charges ambiguës du type `SO42-` (chiffre collé au signe) plutôt que de deviner.
- Vite 8 (Rolldown) : regroupement des chunks via `advancedChunks` (l'ancienne forme objet de `manualChunks` n'est plus acceptée).

### Résultats de vérification (2026-11-14)
- `npm run typecheck` : 0 erreur.
- `npm test` : 7 fichiers, 62 tests passants (durée ≈ 7 s).
- `npm run build` : réussi ; 83 entrées précachées (1 758 Kio) ; avertissement Rolldown sur un `eval` interne à 3Dmol.js (documenté dans SECURITY.md).
- `npm run dev` : serveur opérationnel sur 0.0.0.0:5173 ; toutes les routes et modules servis (HTTP 200).

### Non vérifié dans cet environnement (aucun navigateur disponible)
- Installation PWA réelle, fonctionnement hors ligne du service worker, rendu WebGL/3Dmol, gestes tactiles, lecteurs d'écran, affichage sur appareil physique. Commandes pour vérifier : `npm run build && npm run preview`, puis ouvrir http://localhost:4173 dans Chrome/Edge (installation), couper le réseau (hors ligne), ouvrir `/molecules/eau` (3D).
