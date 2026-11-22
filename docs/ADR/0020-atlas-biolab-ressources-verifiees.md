# ADR 0020 — Atlas biologique : catalogue de ressources vérifiées, placé dans l'application

- **Date** : 2026-11-15
- **Statut** : Accepté
- **Version** : 0.14 (BioLab Visual Atlas)

## Contexte

Le brief demande de transformer BioLab en atlas biologique documenté : illustrations 2D, modèles 3D,
microscopie, fiches d'organites, comparateur, recherche, avec **provenance et licences obligatoires**.
Il impose deux interdits : ne jamais affirmer qu'une licence a été vérifiée sans l'avoir fait, et
n'intégrer aucune ressource dont la licence est inconnue ou ambiguë.

Il ajoute une contrainte de poids : aucune dépendance lourde sans justification, la cible étant
Windows 8 / Chromium 109 sur un bundle déjà à 11 Mo.

## Décision 1 — Le catalogue et la galerie vivent dans `apps/web`, pas dans `biolab-engine`

`packages/biolab-engine` est un paquet de **calcul pur** : il n'y a ni système de fichiers, ni
`import.meta.glob`, ni alias `@data`. Y placer le chargement du catalogue a été tenté et a échoué
(`TS2307` sur `@data/biolab-atlas/index.json`, `TS2339` sur `import.meta.glob`). La tentative a été
annulée plutôt que de forcer un alias dans un paquet qui n'a aucune autre entrée de données.

Le précédent existe déjà pour les molécules : `apps/web/src/scientific/moleculeRepository.ts` charge
30 fiches par index JSON + `import.meta.glob`. L'atlas suit ce modèle à l'identique
(`apps/web/src/features/biolab/atlas/atlasCatalog.ts`).

**Conséquence** : le catalogue est propre au web. S'il devait un jour servir à un autre client, il
faudrait déplacer la lecture de fichiers, pas la logique de recherche — `searchAtlas` et
`normalizeAtlasText` sont déjà purs et indépendants du bundler.

## Décision 2 — Une ressource non vérifiée n'est pas embarquée ; elle est annoncée comme absente

Deux états distincts :

- **`pending`** : source examinée, licence pas encore vérifiable. Elle apparaît dans une section
  « Sources examinées mais non intégrées », avec **la raison** et **la prochaine étape**.
- **`restricted`** : licence vérifiée mais utilisation interdite dans ce contexte. Même traitement.

Le fichier lui-même n'existe pas pour ces sources : il n'y a donc rien à filtrer à l'exécution, ni
possibilité de fuite par oubli d'un filtre. La garantie est structurelle, pas comportementale.

**Pourquoi cet affichage et pas une simple omission** : quatre grandes sources (NIH BioArt, NIH 3D,
Cell Image Library, Allen Cell Explorer) ont été examinées, l'une d'elles a des conditions non
commerciales, une autre est la référence mondiale de microscopie. Les taire donnerait l'impression que
l'atlas les a écartées par oubli. Le brief demande d'expliquer ce qui manque, pas de le masquer.

## Décision 3 — Tout SVG externe est traité comme non fiable

`sanitizeSvg` retire, **avant insertion** : `<script>`, `<foreignObject>`, `<!ENTITY>`, `<!DOCTYPE>`,
les commentaires HTML, tout attribut commençant par `on`, et toute référence `http:`, `javascript:` ou
`data:`. L'insertion utilise `dangerouslySetInnerHTML` : le nettoyage est donc le seul rempart, et il
est appliqué sans exception, y compris aux fichiers déjà inspectés avant intégration.

**Liste noire, et non liste blanche** : un schéma biologique légitime utilise `path`, `circle`,
`ellipse`, `polygon`, `g`, `defs`, `linearGradient`, `clipPath`, `use`, `text`, `tspan`, `marker`…
Une liste blanche exigerait de la maintenir au gré des outils de dessin, avec un risque réel de casser
des ressources valides.

Le compteur d'éléments retirés est **affiché** quand il n'est pas nul : l'utilisateur voit que le
fichier a été modifié, plutôt que de comparer silencieusement à l'original.

**Point de vigilance pour les futurs tests** : un scan naïf de `on\w+=` produit des faux positifs sur
`standalone="no"`. Le contrôle correct exige un espace avant `on`, comme le font la fonction et ses
tests.

## Décision 4 — Pas de 3D GLB dans ce palier

Le brief demande un explorateur 3D (GLB/glTF/OBJ/STL). Aucune bibliothèque présente ne lit ces
formats : 3Dmol.js 2.5.5 est spécialisé en structures moléculaires. En ajouter une (three.js ≈ 600 Kio
minifié) représente ~5 % du bundle pour une fonction qui n'a **aucune ressource** à afficher — les
modèles 3D de NIH 3D n'ont pas pu être téléchargés ni leur licence vérifiée.

Le type `model_3d` existe dans le catalogue et le filtre fonctionne : le jour où une ressource 3D
vérifiée entre, l'interface saura la présenter. L'interface, en revanche, **ne promet pas** de 3D
qu'elle ne sait pas encore rendre.

## Décision 5 — Le schéma existant reste le mode par défaut

`BioAtlasTab` reçoit deux modes : « Schéma interactif (mode simplifié) », qui est le composant existant
inchangé, et « Atlas visuel ». Le premier reste par défaut.

Raison : le schéma calculé est interactif, piloté par les données du moteur, et cohérent avec les trois
modèles cellulaires. L'atlas apporte des illustrations externes **en complément**, pas en remplacement.
Supprimer le schéma aurait fait perdre la visite guidée et le lien avec les simulations.

## Conséquences

**Positives** : provenance vérifiable et affichée ; aucune ressource ne peut entrer sans licence
explicite ; le risque XSS d'un SVG tiers est neutralisé ; les sources écartées sont documentées pour
les futurs contributeurs ; rien n'a été retiré de l'existant.

**Négatives** : le catalogue contient **4 ressources**, ce qui est très loin d'un atlas. Aucune
microscopie, aucun modèle 3D, aucune annotation cliquable. L'environnement de développement n'ayant
aucun accès réseau sortant, seule une source hébergée sur GitHub a pu être vérifiée puis téléchargée.
Compléter le catalogue exige un poste avec accès réseau et une vérification licence par licence : c'est
un travail de contenu, pas de code.

**Neutres** : la galerie filtre par organite sélectionné, mais retombe sur le catalogue complet quand
ce filtre ne donne rien, avec une phrase d'explication — sans quoi l'onglet s'ouvrirait vide sur la
membrane, qui n'a aucune ressource.

## Addendum (2026-11-15) — le garde-fou de sécurité n'a pas été affaibli

Le blocage de « virus » gênait l'atlas, mais la cause n'était pas la règle : c'était son **usage**.
`checkBioLabSafety` s'appliquait au libellé libre d'une simulation (« Titre de l'exercice »), donc à
une chaîne qui ne sert qu'à nommer une production de l'utilisateur et n'est jamais exécutée.

Décision : deux fonctions distinctes (`checkBioLabSafety` pour les requêtes, `checkBioLabLabelSafety`
pour les libellés), et un durcissement au passage — le motif ne bloquait `plasmide` qu'en anglais.
Voir ADR 0021. Les agents infectieux nommés restent bloqués partout.
