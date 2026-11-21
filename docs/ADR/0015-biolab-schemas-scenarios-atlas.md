# ADR-0015 — BioLab 0.11.0 : schémas calculés, quatre scénarios supplémentaires et atlas cellulaire enrichi

- **Statut** : acceptée — 2026-11-15
- **Portée** : `packages/biolab-engine` (nouveau module `scenes`, `cellModels` enrichi, `biolabEngine` 1.1.0), module `/biolab` (`BioScenePlayer`, `BioCellSelector`, onglets Atlas et Simulations), dictionnaire `fr`, `docs/SCIENTIFIC_MODELS.md`
- **Complète** : [ADR-0011](0011-materials-lab-et-biolab-phase-4.md) (sans la remplacer)

## Contexte

1. Le BioLab livré en 0.4.0 (ADR-0011) proposait **quatre** scénarios (cinétique enzymatique, osmose, dogme central, respiration) et un atlas cellulaire de **quatre à six organites** décrits par un simple `role`. Le retour utilisateur de la session 2026-11-15 demande explicitement « des schémas, expériences et descriptions plus précises ».
2. Les schémas existants étaient soit absents, soit dessinés **dans les composants React** (`BioAtlasTab`), ce qui rendait impossible de tester leur contenu : une régression graphique ne pouvait être détectée que visuellement.
3. Trois contraintes structurantes restent intangibles : déterminisme strict (même entrée → même sortie), respect de `prefers-reduced-motion`, et périmètre strictement pédagogique (aucune donnée de toxicité, aucun protocole, aucune interprétation clinique).

## Décision

1. **Les schémas sont calculés par le moteur, pas dessinés par l'interface.**
   - Nouveau module `packages/biolab-engine/src/scenes.ts` (modèle **`bio-scene-v2`**) : huit constructeurs purs (`enzymeScene`, `membraneScene`, `dogmaScene`, `metabolismScene`, `photosynthesisScene`, `mitosisScene`, `dialysisScene`, `actionPotentialScene`).
   - Une scène est une suite finie de `BioSceneFrame` (primitives SVG + annotations + légende de trame). Le moteur reçoit **les valeurs déjà calculées** par chaque scénario : aucune physique n'est dupliquée dans la couche de rendu.
   - Canvas normalisé **460 × 280** avec trois zones : bandeau haut (titre et valeurs), zone de dessin, bandeau bas (légende). La légende **mesure** la largeur de chaque libellé et écarte les entrées qui ne tiennent pas, ce qui supprime les chevauchements par construction.
   - `dedupe` interdit deux trames identiques : une scène ne peut pas être « plate ».
2. **La mise en page devient une propriété testée, pas une intention.**
   - Test `garantit la mise en page des schémas` : sur les huit scénarios **et** des cas extrêmes (séquence de 90 nt, 100 cellules × 6 cycles, 1 000 mmol/L, température 45 °C), vérifie que chaque primitive et chaque libellé restent dans le cadre à ≥ 2 px des bords, qu'aucun texte n'en recouvre un autre et qu'aucune trame n'est dupliquée.
   - Les défauts réellement observés au rendu (légendes qui débordaient, libellés hors cadre, animations plates sur osmose et dialyse) ont été corrigés à la source, puis verrouillés par ce test.
3. **Quatre scénarios supplémentaires** dans `biolab-simulator 1.1.0`, chacun avec `BioModelDisclosure` complète, badge `pedagogicalModel` et références :
   - `photosynthesis` — produit de deux saturations michaéliennes et d'un facteur thermique en cloche, **facteur limitant nommé** dans le résumé et le schéma ;
   - `mitosis` — croissance discrète **2ⁿ** sur cinq phases, chronologie calculée, trame de bilan bornée à 32 cellules dessinées ;
   - `dialysis` — deux compartiments de volume égal, relaxation du premier ordre, **matière conservée** (vérifiée par test), constante dépendant du mode ;
   - `action-potential` — trace tout-ou-rien (repos −70 mV, seuil −55 mV, pic ≈ +30 mV), période réfractaire modulée par la température, pas de temps affiné pour éviter les artefacts de pointe.
4. **Atlas cellulaire enrichi** (`cell-atlas-v2`) : ordre de lecture, secteur, taille réelle indicative, fonctions, partenaires (intégrité vérifiée par test), `dimensionsNote`, `sizeComparisonFr` et parcours guidé pour les trois cellules. Les formes d'organites sont désormais rendues selon leur **type** (`reticulum`, `stack`, `chain`, `star`, `capsule`, `elongated`), et non plus comme des cercles génériques.
5. **Interface** : `BioScenePlayer` (lecture/pause, curseur de trame, annotations, légende, encart « Ce que ce schéma ne montre pas ») et `BioCellSelector` (sélecteur SVG accessible). La lecture automatique est **désactivée** lorsque `prefers-reduced-motion: reduce` est actif ; le curseur reste disponible.
6. **Périmètre maintenu** : aucun protocole de culture, aucune manipulation génétique, aucune donnée de toxicité, aucune valeur normative clinique. La dialyse est explicitement sans portée rénale ou thérapeutique, et les plasmides ne sont qu'une **mention schématique** (sans gène, sans séquence, sans procédure).

## Conséquences

- **Positives** : les schémas sont testables, reproductibles et identiques d'une session à l'autre ; la mise en page ne peut plus régresser silencieusement ; le catalogue passe de 4 à 8 scénarios et l'atlas de 6 à 9 compartiments par cellule.
- **Coûts** : `scenes.ts` ajoute ~0,9 kLOC au moteur (couvert par un test dédié) ; toute évolution de mise en page doit respecter le gabarit 460 × 280 sous peine d'échec de test ; la version du modèle de scène est exposée dans l'UI, donc un changement de géométrie exige une nouvelle version (`bio-scene-v3`) et une entrée de changelog.
- **Neutre** : les scénarios existants conservent leurs sorties numériques ; seule la présence d'un `scene` s'ajoute à leur résultat.

## Alternatives écartées

1. **Dessiner les schémas dans les composants React** (statu quo) : impossible à tester sans navigateur, duplication de la physique, régressions silencieuses. Écartée.
2. **Générer un SVG unique par scénario** plutôt que des trames : perd l'animation image par image, ne permet pas le curseur ni le respect de `prefers-reduced-motion`. Écartée.
3. **Ajouter un moteur de rendu externe (canvas/WebGL)** : dépendance lourde pour un besoin de schéma 2D, sans gain pédagogique. Écartée.
4. **Introduire un modèle pharmacocinétique pour le potentiel d'action** : hors périmètre pédagogique et à risque de glissement clinique. Écartée.
