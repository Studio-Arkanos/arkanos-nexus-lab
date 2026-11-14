# SCIENTIFIC_MODELS — méthodes, hypothèses et limites (NEXUS LAB 0.1.0)

Chaque valeur affichée porte un **statut** :

| Statut | Signification dans NEXUS LAB |
|---|---|
| `measured` (Mesuré) | Valeur expérimentale avec conditions documentées. **Aucune valeur de cette version n'est marquée ainsi** : nous ne disposons pas des conditions de mesure originales. |
| `database` (Base de données) | Valeur reprise telle quelle d'une base externe (PubChem), avec date de récupération. Peut provenir de mesures ou de calculs de la base. |
| `computed` (Calculé) | Valeur calculée par NEXUS LAB avec un modèle versionné décrit ci-dessous. |
| `illustrative` (Illustratif) | Schéma pédagogique sans prétention quantitative. |
| `unknown` (Inconnu) | Donnée indisponible ou analyse non prise en charge. |

Rien n'est estimé par défaut : quand un calcul n'est pas pris en charge, l'adaptateur renvoie `Result.unsupported = true` et l'interface affiche « non pris en charge dans cette version ».

---

## 1. Propriétés élémentaires (statut `database`)

Source unique : table périodique PubChem (`/rest/pug/periodictable/JSON`, récupérée le 2026-11-14). Champs repris sans transformation numérique : masse atomique, électronégativité (Pauling), rayon atomique (pm), énergie d'ionisation (eV), affinité électronique (eV), états d'oxydation, état standard, points de fusion/ébullition (K), masse volumique (g/cm³), année de découverte, configuration électronique, famille (`GroupBlock`).

Hypothèses et limites :
- Une cellule vide chez PubChem devient `null` → « donnée indisponible ». Aucune valeur n'est complétée depuis une autre source.
- Les masses atomiques PubChem sont des valeurs conventionnelles ; pour les éléments sans isotope stable, PubChem donne la masse de l'isotope le plus stable (entier ou décimal) — nous l'affichons telle quelle, avec la chaîne brute (`atomicWeightRaw`).
- Les configurations suffixées « (predicted) » chez PubChem sont marquées *prédite* dans la fiche.
- Le rayon atomique PubChem est un rayon de van der Waals (pm) ; l'étiquette le précise.
- Les conditions (pression, allotrope) des points de changement d'état et des masses volumiques ne sont pas fournies par l'endpoint ; elles ne sont donc pas affichées et les valeurs restent `database`, jamais `measured`.

## 2. Groupe, période, bloc (statut `computed`, déterministe)

Calculés dans `scripts/fetch-elements.mjs` à partir du numéro atomique selon la convention IUPAC du tableau à 18 colonnes : La (57) et Ac (89) en groupe 3 ; Ce–Lu et Th–Lr en bloc f **sans numéro de groupe** (`group: null`). Ce choix est une convention d'affichage, pas une donnée mesurée.

## 3. Couches électroniques et modèle de Bohr (statut `illustrative`)

`src/scientific/electrons.ts` développe la configuration électronique publiée (cœurs de gaz nobles inclus) et somme les électrons par nombre quantique principal *n*. Le schéma `BohrModel` dessine ces effectifs sur des cercles concentriques.

Limites explicites (affichées sous le schéma) :
- il ne s'agit pas d'orbites réelles ni d'une représentation quantique ;
- le nombre de neutrons indiqué est `round(masse atomique) − Z`, valeur **indicative** (isotope moyen, pas un isotope réel) ;
- le nombre d'électrons de valence (`valenceElectronsApprox`) suit une règle simple par bloc (s/p : électrons de la couche externe ; d : ns + (n−1)d ; f : non calculé) et est marqué approximatif.

## 4. Analyse de formule brute (`formula-v1`, statut `computed`)

`parseFormula` accepte : symboles d'éléments, indices, parenthèses/crochets imbriqués, hydrates (`CuSO4·5H2O` ou `CuSO4.5H2O`), charges explicites sous les formes `X 3+`, `X^3+`, `X+3` (PubChem) ou `X+`/`X-`. La forme `NH4+` avec chiffre collé avant le signe (`SO42-`) est **refusée comme ambiguë** plutôt qu'interprétée.

## 5. Masse molaire (`mass-v1`, statut `computed`)

`M = Σ (n_i × A_i)` où `A_i` est la masse atomique PubChem de l'élément. Résultat arrondi à 3 décimales, unité g/mol, contributions détaillées affichées dans le calculateur.
- Si un élément n'a pas de masse atomique standard (`null`), le calcul renvoie « non pris en charge » — pas d'approximation.
- Les écarts avec la valeur PubChem (`MolecularWeight`) sont attendus à la 2ᵉ–3ᵉ décimale (conventions d'arrondi/d'incertitude). Les deux valeurs sont affichées avec leur statut respectif.
- Isotopes, masse exacte et monoisotopique : non calculés localement (affichés depuis PubChem en `database`).

## 6. Structures moléculaires

### 6.1 Analyse SDF (`parser-v1`)
`parseSdf` lit le bloc de connectivité MOL V2000 (premier enregistrement) : atomes (symbole, coordonnées, charge, avec priorité au bloc `M  CHG`), liaisons (ordre 1–3, 4 = aromatique selon la convention MOL). Non pris en charge : V3000, stéréo-parité, enregistrements multiples, formats SMILES/InChI/XYZ/PDB/MOL2/CML (→ `unsupported`).

### 6.2 Vue 2D (statut `database` pour les coordonnées)
`Viewer2D` projette les **coordonnées de dessin fournies par PubChem** : aucune géométrie n'est calculée. Conventions : hydrogènes portés par un carbone masqués, hydrogènes des hétéroatomes repliés dans l'étiquette (OH, NH₂), carbones implicites. Les liaisons sont dessinées selon l'ordre écrit dans le fichier (forme de Kekulé pour les aromatiques : alternance simple/double, pas de cercle aromatique).

### 6.3 Vue 3D (statut `computed`, par PubChem)
Le conformère 3D affiché est une **géométrie théorique calculée par PubChem** (pas une structure cristallographique ni spectroscopique). Quand PubChem n'en propose pas (sels ioniques, H₂…), la fiche l'indique et la 2D reste disponible. Rendu par 3Dmol.js ; styles boules-bâtons / espace rempli / filaire ; rayons et couleurs sont ceux de 3Dmol (conventions CPK), à visée visuelle.

### 6.4 Validation structurelle (`validator-v1`)
`validateStructure` vérifie la cohérence du fichier : présence d'atomes, symboles connus, indices de liaison valides, pas d'auto-liaison ni de doublon, ordres de liaison reconnus, nombre de fragments connexes. **Aucune règle de valence, d'aromaticité ou de stéréochimie n'est appliquée** : `validateValence` et `analyzeStereo` renvoient « non pris en charge » (moteur chimio-informatique prévu en phase 2).

### 6.5 Propriétés PubChem calculées (statut `database`)
XLogP, TPSA, donneurs/accepteurs de liaison H, liaisons rotatives, nombre d'atomes lourds sont des **descripteurs calculés par PubChem** ; NEXUS LAB ne les recalcule pas et les présente comme « base de données ». Ils ne sont pas des propriétés mesurées.

## 7. Ce que NEXUS LAB 0.1.0 ne fait pas

- Pas de prédiction de propriétés (solubilité, pKa, toxicité, réactivité), pas d'équilibrage d'équations, pas de thermodynamique, pas de cinétique, pas de simulation d'expérience, pas de données biologiques. Ces modules sont planifiés (ROADMAP.md) et seront documentés ici avec leurs modèles et versions le jour où ils existeront.
- Aucune information opératoire (quantités, conditions, procédures) n'est — ni ne sera — fournie ; voir SECURITY.md.

## 8. Versions de modèles

| Modèle | Version | Fichier |
|---|---|---|
| Analyse de formule | formula-v1 | `src/scientific/formula.ts` |
| Masse molaire | mass-v1 | `src/scientific/mass.ts` |
| Analyse SDF | parser-v1 | `src/scientific/sdf.ts`, `moleculeParser.ts` |
| Validation structurelle | validator-v1 | `src/scientific/moleculeValidator.ts` |
| Couches électroniques | déduites de la configuration PubChem | `src/scientific/electrons.ts` |

Toute modification d'un modèle doit incrémenter sa version et être consignée dans CHANGELOG.md.
