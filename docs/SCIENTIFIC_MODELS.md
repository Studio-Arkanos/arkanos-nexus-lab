# SCIENTIFIC_MODELS — méthodes, hypothèses et limites (NEXUS LAB 0.10.0)

Chaque valeur affichée porte un **statut** :

| Statut | Signification dans NEXUS LAB |
|---|---|
| `measured` (Mesuré) | Valeur expérimentale avec conditions documentées. **Aucune valeur de cette version n'est marquée ainsi** : nous ne disposons pas des conditions de mesure originales. |
| `database` (Base de données) | Valeur reprise telle quelle d'une base externe (PubChem), avec date de récupération. Peut provenir de mesures ou de calculs de la base. |
| `computed` (Calculé) | Valeur calculée par NEXUS LAB avec un modèle versionné décrit ci-dessous. |
| `illustrative` (Illustratif) | Schéma pédagogique sans prétention quantitative. |
| `unknown` (Inconnu) | Donnée indisponible ou analyse non prise en charge. |

Rien n'est estimé par défaut : quand un calcul n'est pas pris en charge, l'adaptateur renvoie `Result.unsupported = true` (ou le moteur un `EngineResult` de statut `unsupported`) et l'interface affiche « non pris en charge dans cette version ».

Depuis 0.2.0, tout calcul visible passe par un **moteur** conforme au contrat `ScientificEngine` (`@nexus-lab/simulation-contracts`) et porte un **niveau** : `L0` visualisation/illustration, `L1` calcul déterministe simple, `L2` chimio-informatique, `L3` modèle physique simplifié, `L4` calcul avancé ou distant. Le résultat est accompagné de métadonnées (moteur, version, méthode, unités, hypothèses, limites, avertissements, empreinte SHA-256 de l'entrée, durée) affichées dans le bloc « Méthode et limites ».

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

## 5. Masse molaire (`mass-v1`) et composition massique (`mass-composition-v1`, statut `computed`)

`M = Σ (n_i × A_i)` où `A_i` est la masse atomique PubChem de l'élément. Résultat arrondi à 3 décimales, unité g/mol, contributions et **pourcentages massiques** (`% massique_i = 100 × (n_i × A_i) / M`, arrondis à 2 décimales) affichés dans le calculateur, les fiches molécules et Molecule Studio (`nexus-mass 1.1.0`).
- Si la masse atomique d'un élément est absente du jeu de données (`null`), le calcul renvoie « non pris en charge » — pas d'approximation.
- Éléments **sans masse atomique standard IUPAC** (Tc, Pm, Po, At, Rn, Fr, Ra, Ac, et Z ≥ 93) : PubChem fournit la masse d'un isotope particulier (ex. Tc 96,906 ; Og 295,216). Le moteur `nexus-mass` utilise cette valeur **et émet un avertissement** : le résultat n'est pas une masse molaire moyenne d'une composition isotopique naturelle.
- La charge éventuelle (ex. `SO4 2-`) est ignorée (masse des électrons négligée) et signalée dans les avertissements.
- Les écarts avec la valeur PubChem (`MolecularWeight`) sont attendus à la 2ᵉ–3ᵉ décimale (conventions d'arrondi/d'incertitude). Les deux valeurs sont affichées avec leur statut respectif.
- Au niveau `L2` (`rdkit-js 1.0.0`), la **masse exacte monoisotopique** (`CalcExactMolWt`, masse de l'isotope le plus abondant de chaque élément) est calculée localement en Web Worker ; sans RDKit disponible, la fiche de bibliothèque conserve la valeur PubChem en statut `database`.

## 6. Structures moléculaires

### 6.1 Analyse SDF (`parser-v1`)
`parseSdf` lit le bloc de connectivité MOL V2000 (premier enregistrement) : atomes (symbole, coordonnées, charge, avec priorité au bloc `M  CHG`), liaisons (ordre 1–3, 4 = aromatique selon la convention MOL). Non pris en charge : V3000, stéréo-parité, enregistrements multiples, formats SMILES/InChI/XYZ/PDB/MOL2/CML (→ `unsupported`).

### 6.2 Vue 2D (statut `database` pour les coordonnées)
`Viewer2D` projette les **coordonnées de dessin fournies par PubChem** : aucune géométrie n'est calculée. Conventions : hydrogènes portés par un carbone masqués, hydrogènes des hétéroatomes repliés dans l'étiquette (OH, NH₂), carbones implicites. Les liaisons sont dessinées selon l'ordre écrit dans le fichier (forme de Kekulé pour les aromatiques : alternance simple/double, pas de cercle aromatique).

### 6.3 Vue 3D — trois origines de structure (`structures.sdf3dOrigin`, schéma 2)
- **`pubchem-conformer`** (28 fiches, statut `computed`) : géométrie théorique **calculée par PubChem** (ni cristallographique ni spectroscopique).
- **`nexus-diatomic-from-measured-re`** (H₂, statut `measured` pour re, `computed` pour la structure) : deux atomes placés sur l'axe x à ±re/2, re = 0,74144 Å (NIST Chemistry WebBook, « Constants of diatomic molecules », Huber & Herzberg 1979, état fondamental X ¹Σg⁺). Géométrie idéale à l'équilibre : pas de vibration, pas d'incertitude propagée.
- **`nexus-unit-cell-from-measured-lattice`** (NaCl) : bloc 3×3×3 sites (27 ions : 14 Na⁺, 13 Cl⁻) de la structure halite, construit à partir de a = 5,6401 Å mesuré par diffraction (COD 9003308, Fm‑3m, 298,15 K, pression ambiante). Les 54 traits relient les premiers voisins Na⁺–Cl⁻ à a/2 = 2,82005 Å ; **ce ne sont pas des liaisons covalentes**. À l'état solide, NaCl n'existe pas sous forme de molécules : le bloc affiché est un extrait de réseau, pas une « molécule ». Rayons ioniques de Shannon (1976, coordinence VI : Na⁺ 1,02 Å, Cl⁻ 1,81 Å) pour le style « espace rempli ».

Les structures construites sont générées par `scripts/build-3d-structures.mjs` (paramètres sourcés dans `scripts/experimental-geometries.json`), annoncées comme telles (badge, note, bloc « Géométrie expérimentale ») et tracées dans `provenance`. Quatre diatomiques (HCl, N₂, O₂, CO) gardent leur conformère PubChem et affichent, en regard, la distance internucléaire mesurée (NIST) et la longueur de liaison du conformère (statut `computed`).

Rendu par 3Dmol.js (BSD‑3) : styles boules-bâtons / espace rempli / filaire ; rayons de van der Waals de 3Dmol.js, palette NEXUS LAB (`elementColors.ts`, dérivée des conventions CPK, contraste ≥ 3:1 vérifié par test, partagée avec la vue 2D). **Mesures interactives** : distance entre 2 atomes et angle entre 3 atomes, calculées sur les coordonnées affichées (`geometry3d.ts`) — elles portent donc le statut de la structure (calculée pour un conformère, idéale pour une structure construite) et ne sont pas des mesures expérimentales. Cadrage : facteur de zoom déterministe (`framing()`) corrigeant la demi-hauteur minimale de 5 Å imposée par 3Dmol.js. Effets visuels (occlusion ambiante, contours) purement esthétiques, sans signification physique.

### 6.4 Validation structurelle (`validator-v2`, L1) et chimio-informatique RDKit.js (`rdkit-js 1.0.0`, L2)

Deux niveaux distincts coexistent et ne sont jamais confondus :
- **Niveau L1 (`nexus-structure-check 1.0.0` / `validator-v2`)** : contrôle purement syntaxique et topologique d'un bloc MOL/SDF V2000 (présence d'atomes, symboles connus, indices de liaison valides, pas d'auto-liaison ni de doublon, ordres de liaison 1–4, nombre de fragments connexes). Les fonctions synchrones historiques `validateValence` et `analyzeStereo` conservent leur comportement explicite `unsupported: true`.
- **Niveau L2 (`rdkit-js 1.0.0` via `@rdkit/rdkit@2026.9.2` en Web Worker)** :
  - **Formats acceptés** : SMILES, MOL/SDF V2000 et MOL/SDF V3000 (`parser-v2`, `get_mol(..., '{"removeHs":false}')`). **Entrée InChI non prise en charge** (`unsupported: true` — MinimalLib ne parse pas `InChI=...`, mais produit `InChI` et `InChIKey` en sortie).
  - **Validation chimique** : sanitization RDKit (valence, aromaticité, cycles, charge formelle) avec capture directe des journaux d'erreur (`rdApp.error`).
  - **Géométrie 2D** : génération et alignement de coordonnées 2D par **CoordGen** (`prefer_coordgen(true)` + `set_new_coords()`) ; exports MOL V2000 (`serializeSdfV2000` ou `get_v2Kmolblock`), SVG et PNG.
  - **Stéréochimie CIP (L2)** : identification des centres chiraux `(R)/(S)` et des doubles liaisons `(E)/(Z)` (`get_stereo_tags`), plus le décompte des centres stéréogènes non spécifiés.
  - **Descripteurs 2D RDKit (L2)** : TPSA, Crippen CLogP, donneurs/accepteurs H (Lipinski), liaisons rotatives, cycles et cycles aromatiques, fraction sp³, masse exacte monoisotopique (`CalcExactMolWt`) et composition massique (`mass-composition-v1`).
  - **Limite 3D** : RDKit MinimalLib ne fournit ni ETKDG ni champs de force MMFF94 ; **aucun conformère 3D local n'est généré** pour les structures dessinées ou importées.

### 6.5 Propriétés PubChem calculées (statut `database`)
Sur les fiches de la bibliothèque embarquée et lors d'une recherche PubChem optionnelle, XLogP, TPSA, donneurs/accepteurs H, liaisons rotatives et atomes lourds affichés depuis PubChem restent marqués `database`. Dans Molecule Studio, les descripteurs calculés en temps réel par RDKit.js portent le statut `computed` (niveau L2) avec les métadonnées du calcul.

## 7. Réactions chimiques (`equation-balancer 1.0.0`, L1) et laboratoire virtuel (`virtual-lab 1.0.0`, L1/L3)

### 7.1 Équilibrage matriciel exact (`equation-balancer`, niveau L1)
- **Méthode** : résolution du système linéaire homogène de conservation `A · x = 0` par élimination de Gauss-Jordan (RREF) sur les rationnels exacts **`Q(BigInt)`**, suivi d'une réduction aux plus petits entiers strictement positifs via PPCM/PGCD `BigInt`. Les lignes couvrent chaque élément présent ainsi que la charge électrique globale dès qu'une espèce ionique (ou `e-`) est présente.
- **Garanties** : vérification indépendante post-calcul (`avant === après` pour chaque élément et pour la charge totale) ; calcul de la masse molaire stœchiométrique par mole d'avancement `ξ = 1 mol`.
- **Limites explicites** : vérifie **uniquement** la conservation algébrique ; une équation équilibrée ne prouve ni la faisabilité expérimentale, ni la spontanéité thermodynamique (`ΔG°`), ni la cinétique. Les systèmes impossibles (`nullité = 0`), sous-déterminés (`nullité > 1`) ou mal orientés (coefficient négatif) renvoient une erreur explicite ; aucune heuristique hasardeuse n'est utilisée.

### 7.2 Laboratoire virtuel (`virtual-lab`, niveaux L1 / L3)
Cinq expériences prédéfinies et déterministes (aucune consigne opératoire ni préparation réelle) :
1. **`density-identification` (L1)** : `m = ρ × V` avec constantes à 20 °C (eau `0,9982`, éthanol `0,789`, glycérol `1,261`, huile modèle `0,920` g/mL ; sources CRC/PubChem). Sans dilatation thermique.
2. **`aqueous-dilution` (L1)** : `C₂ = C₁ × (V₁ / V₂)` sur un traceur coloré abstrait inoffensif. Suppose l'additivité idéale des volumes.
3. **`ph-pedagogical` (L3)** : `pH = -log₁₀([H₃O⁺])` ou `14 + log₁₀([OH⁻])` à `25 °C` (`Ke = 10⁻¹⁴`). Restreint au domaine dilué `[10⁻⁶ ; 10⁻¹] mol/L`, coefficient d'activité `γ = 1` ; non applicable aux acides/bases faibles sans `pKa`.
4. **`phase-change-water` (L3)** : courbe `T = f(Q)` isobare à `1 atm` (`c_glace = 2,09 J/g·K`, `L_fus = 333,5 J/g`, `c_eau = 4,184 J/g·K`, `L_vap = 2257 J/g`, `c_vapeur = 2,01 J/g·K`), illustrant les paliers isothermes `0 °C` et `100 °C`. Enceinte adiabatique idéale sans perte thermique.
5. **`mass-conservation` (L1)** : comparaison bilan masse en système fermé (`Δm = 0,00 g`) vs système ouvert avec perte de `CO₂(g)` modèle (sans poussée d'Archimède de l'air).

## 8. Materials Lab (`crystal-lattice-solver 1.0.0`, L2) et BioLab (`biolab-simulator 1.0.0`, L3)

### 8.1 Materials Lab — Référentiel & cristallographie (`crystal-lattice-solver 1.0.0`, L2)
- **Référentiel (`CURATED_MATERIALS`)** : 12 matériaux sourcés (`CRC Handbook`, `CODATA 2022`, `COD`, `NIST WebBook`, `ASM/ASTM`). Chaque propriété physique/mécanique/thermique/électrique conserve son unité, ses conditions (température, état recuit, orientation 0° vs 90°) et son statut (`measured`, `database`, `unknown`). Les grandeurs sans objet ou non définies (`null`, ex. point de fusion du diamant à 1 atm, résistivité/dureté isotrope du composite CFRP) et les mailles des solides amorphes/composites (`silice-vitreuse`, `pehd`, `ptfe`, `cfrp-epoxy`) sont marquées indisponibles.
- **Solveur de mailles (`crystal-lattice-solver`)** : modélise exactement la géométrie idéale de sphères dures pour 6 réseaux (`sc`, `bcc`, `fcc`, `diamond`, `hcp`, `rocksalt`) à partir de `a` (et `c` pour `hcp`) : volume de maille, motifs `Z`, coordinence, distance premier voisin `d_min`, rayon de sphère dure, facteur de compacité `APF`, masse volumique théorique `ρ_th` (constante d'Avogadro CODATA 2022 `6,02214076×10²³ mol⁻¹`), génération SDF V2000 3D et projection 2D.
- **Règle de non-extrapolation** : aucune grandeur macroscopique (module d'Young, limite d'élasticité, dureté, conductivité, fusion) n'est jamais déduite ou estimée à partir de la maille cristalline seule.

### 8.2 BioLab — Modèles éducatifs abstraits (`biolab-simulator 1.0.0`, L0/L3)
- **Atlas cellulaire (`CELL_MODELS`, niveau L0)** : 3 archétypes schématiques (`eukaryote-animal`, `eukaryote-plant`, `prokaryote`) accompagnés chacun d'une fiche de transparence normalisée (`BioModelDisclosure` : phénomène, abstraction, variables incluses vs ignorées, limites, illustration vs prédiction).
- **Double hélice B-ADN canonique (L0)** : modèle géométrique idéalisé de 10 paires de bases (pas hélicoïdal `3,4 Å`, rotation `36°/pb`), explicitement annoncé comme illustration pédagogique et non comme structure PDB cristallographique expérimentale.
- **Simulateur (`biolab-simulator 1.0.0`, niveau L3)** : 4 modèles déterministes prédéfinis (`enzyme-kinetics` Michaelis-Menten, `membrane-osmosis` van 't Hoff borné, `central-dogma` table standard NCBI `transl_table=1` limitée à 90 nt A/T/G/C, `cellular-respiration` bilans ATP/NADH/CO₂ scolaires). Exclut toute prédiction clinique, posologie, toxicité, culture ou manipulation biologique (`safety.ts`).

## 9. Labo de chimie virtuel (`wetlab-simulator 1.1.0`, L1)

Paillasse libre (verrerie + instruments + espèces versables), atelier de molécules et effets sur
organismes modèles. Aucune dépendance d'exécution hors workspace, exécution dans le thread principal
(< 5 ms pour une courbe de titrage complète), **animations fournies par le moteur** (mulberry32,
aucun `Math.random`).

### 9.1 pH : électroneutralité exacte (`acid-base-neutrality-v1`)

`f(x) = x + [BH⁺] − Kw/x − [A⁻] + cations spectateurs − anions spectateurs`, avec
`[A⁻] = Ca·Ka/(Ka+x)` et `[BH⁺] = Cb·x/(Ka′+x)`, résolue par bissection sur `x ∈ [1e−16, 1] mol/L`
(80 itérations : précision ≫ 0,001 pH).

| Cas | Résultat attendu | Résultat du moteur |
|---|---|---|
| Eau pure | pH 7,00 | pH 7,00 |
| HCl 0,1 mol/L | pH 1,00 | pH 1,00 |
| NaOH 0,1 mol/L | pH 13,00 | pH 13,00 |
| Acétique 0,1 M demi-neutralisé | pH ≈ pKa = 4,76 | pH ∈ [4,5 ; 5,1] |
| Acide fort ↔ base forte | saut de pH à l'équivalence | équivalence interpolée à 40 mL pour 20 mL + 20 mL à 0,1 M |

Convention « électrolyte fort » : un acide de pKa < −1 est totalement dissocié et une base de
pKa (conjugué) > 13,5 totalement protonée ; leurs ions sont comptés en **spectateurs** (jamais en
double dans l'équilibre). Les bases faibles utilisent le pKa de leur acide conjugué (NH₄⁺ 9,25,
CH₃NH₃⁺ 10,66, HCO₃⁻ 6,35 / CO₃²⁻ 10,33).

> **Correction 0.11.1.** L'ion spectateur d'une espèce forte (Cl⁻ de HCl, Na⁺ de NaOH) était ajouté
> **deux fois** : une fois par sa table de charges, une fois par la boucle « espèce forte ». Le bilan
> de charge était donc faux de la concentration de l'électrolyte, soit **−0,30 unité de pH** pour une
> solution 0,1 mol/L (HCl affiché à 0,70 et NaOH à 13,30 au lieu de 1,00 et 13,00 ; la soude à
> 11,30 au lieu de 11,00). Le pH est désormais exact à 0,01 près et un avertissement explicite est
> produit si une espèce forte n'a pas d'ion spectateur déclaré (aucune charge n'est inventée).

Limites affichées : activité = concentration, volumes additifs, 25 °C, aucune réaction secondaire.

### 9.2 Réactions (`wetlab-reactions-v1`)

| Réaction | Équation | Modèle |
|---|---|---|
| Précipitation | Cu²⁺ + 2 HO⁻ → Cu(OH)₂ (s) | totale, limitée par le réactif minoritaire (Ks ≈ 2,2·10⁻²⁰) |
| Oxydoréduction | Fe (s) + Cu²⁺ → Fe²⁺ + Cu (s) | totale (E° = −0,44 V / +0,34 V, ΔE° = +0,78 V) |
| Carbonate + acide | CO₃²⁻ + 2 H₃O⁺ → CO₂ (g) + 3 H₂O | totale, effervescence simulée |
| Estérification | CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O | équilibre K ≈ 4 → ≈ 66,7 % pour des concentrations égales |
| Neutralisation forte | H₃O⁺ + HO⁻ → 2 H₂O | quasi totale, ΔH ≈ −56 kJ/mol |

Conductivité : σ (mS/cm) = Σ c_i · |z_i| · Λ_i, avec Λ_i tirées des conductivités ioniques
limites à 25 °C (H₃O⁺ 350, HO⁻ 199, Cl⁻ 76,1, Na⁺ 50,1 S·cm²·mol⁻¹ ; la table `IONIC_MOBILITY`
stocke Λ/10). Les ions des couples faibles sont pondérés par leur fraction dissociée
(`dissociatedFraction` pour un acide, complément pour une base), sinon un acide faible serait
surestimé d'un facteur ≈ 50.

> **Correction 0.11.1.** Un facteur 0,1 parasite divisait la conductivité **par 100** : HCl 0,1 mol/L
> affichait 0,78 mS/cm au lieu de ≈ 42,6 mS/cm, NaCl 0,1 mol/L 0,13 au lieu de 12,6. Les ions des
> acides et bases faibles étaient en outre comptés comme totalement dissociés.
Couleurs : zone de virage de l'indicateur présent (hélianthine 3,1–4,4, BBT 6,0–7,6,
phénolphtaléine 8,2–10,0), sinon mélange pondéré des espèces colorées.

### 9.3 Atelier de molécules (`molecule-builder-v1`)

Travaille sur la **formule brute** uniquement : formule de Hill, masse molaire
(Σ n_i × A_i, masses du jeu des 118 éléments), composition massique, RDBE
(`C + 1 − H/2 + N/2 − X/2`), contrôle d'octet (excès d'hydrogène signalé), familles
(acides carboxyliques, alcools, amines, aromatiques, sels ioniques) par correspondance exacte avec
17 composés de référence, puis heuristique de composition **explicitement signalée**. Aucune
connectivité n'est inventée : l'export MOL V2000 décrit le **motif schématique** de la famille
(hydrogènes implicites bornés à la formule cible) et l'analyse fine reste déléguée à Molecule Studio
(`rdkit-js`, L2).

### 9.4 Organismes modèles (`organism-response-v1`, L0/L1)

`pénalité = 0,9·gap(pH)² + 0,5·gap(T)² + 0,35·gap(osmolarité)² + 0,6·(éthanol/0,2)²`, bornée à 3,5,
puis facteur `0,15 + 2,05·exp(−(pénalité−0,8)²/2,2)` appliqué à l'indicateur de référence de
l'organisme (paramécie : battement des cils ; daphnie : fréquence cardiaque ; levure : CO₂ ;
plantule : turgescence). **Aucune constante toxicologique, aucune dose létale, aucun DL50** :
l'avertissement est affiché avec chaque résultat, et BioLab conserve son interdiction propre.

## 10. Moteurs enregistrés (0.10.0)

| Moteur | Version | Niveau | Enveloppe / Implémentation | Entrée | Disponible | Métadonnées clés |
|---|---|---|---|---|---|---|
| `nexus-mass` | 1.1.0 | L1 | formula-v1 + mass-v1 + mass-composition-v1 | `{ formula }` | oui | méthode `M = Σ nᵢ·Aᵢ` et `% massique`, unités g/mol et %, avertissements charge / éléments sans masse standard IUPAC |
| `nexus-structure-check` | 1.0.0 | L1 | parser-v2 + validator-v2 | `{ text, format? }` | oui | limites : V2000 uniquement, aucune valence/aromaticité/stéréo (assurée par L2) |
| `rdkit-js` | 1.0.0 | L2 | `@rdkit/rdkit@2026.9.2` (Web Worker + `AbortSignal`) | `{ text, format?, regenerateCoords? }` | oui (si WASM actif) | SMILES & MOL V2000/V3000, CoordGen 2D, valence, CIP R/S & E/Z, masse exacte, descripteurs 2D ; entrée InChI et 3D ETKDG non prises en charge |
| `equation-balancer` | 1.0.0 | L1 | `rref-bigint-nullspace-v1` (Web Worker + `AbortSignal`) | `{ equation }` | oui | conservation éléments + charge exacte BigInt, garde-fou sécurité ; n'évalue ni thermodynamique ni cinétique |
| `virtual-lab` | 1.0.0 | L3 | `virtual-lab-v1` (Web Worker + `AbortSignal`) | `{ experimentId, params }` | oui | 5 expériences virtuelles reproductibles, graphiques & exports CSV/JSON ; modèles idéalisés |
| `crystal-lattice-solver` | 1.0.0 | L2 | `crystallographic-bravais-cell-and-sdf-v2000` (Web Worker) | `{ system, a_A, c_A?, ... }` | oui | volume, Z, coordinence, APF, ρ_th CODATA 2022, SDF V2000 ; aucune extrapolation macroscopique |
| `biolab-simulator` | 1.0.0 | L3 | `biolab-*` (Web Worker + `AbortSignal`) | `{ scenarioId, params }` | oui | 4 scénarios éducatifs abstraits, export CSV, garde-fou sécurité actif |
| `wetlab-simulator` | 1.1.0 | L1 | `acid-base-neutrality-v1` + `wetlab-reactions-v1` + `molecule-builder-v1` + `structure-topology-v1` + `organism-response-v1` + `blood-response-v1` + `compound-exposure-v1` + `wetlab-animation-v1` (thread principal, < 5 ms) | `{ experiment: { vesselId, steps, tools, targetTemperatureC?, modelOrganismId? }, moleculeAtoms?, structure? }` | oui | pH par électroneutralité exacte, conductivité de Kohlrausch simplifiée, 5 réactions stœchiométriques documentées, atelier de molécules (formule brute **et** structure connectée), compartiments sanguins modèles, exposition d'un composé assemblé, organismes modèles bornés sans donnée de toxicité, animations déterministes et export MOL du schéma |
| `nexus-assistant` | 1.0.0 | L1 | `nexus-assistant-v1` (local-first + délégation L1) | `{ query, level }` | oui | citations embarquées, glossaire 3 niveaux, délégation déterministe `nexus-mass` & `equation-balancer`, garde-fou unifié |

Règle : un moteur n'apparaît « opérationnel » dans l'interface que si `isAvailable()` renvoie `true` à l'exécution (test `engines.test.ts`).

## 11. Profils de performance (convention NEXUS LAB, ADR-0006)

Les seuils ne sont pas des grandeurs scientifiques mais des conventions d'ingénierie, documentées pour être ajustées à partir de mesures réelles :

- **Essentiel** si WebGL absent, mémoire annoncée ≤ 2 Go, ≤ 2 cœurs annoncés, économiseur de données actif ou WebAssembly indisponible ;
- **Avancé** si WebGL2 présent, mémoire annoncée ≥ 8 Go et ≥ 8 cœurs annoncés ;
- **Standard** sinon. Une information non exposée par le navigateur (`null`) ne pénalise pas l'appareil.

Effets implémentés (`PROFILE_EFFECTS`) : en profil **Essentiel**, la fiche molécule **et** les vues 3D du BioLab (B-ADN) et des Mailles cristallines s'ouvrent en 2D (3D disponible à la demande), sans anticrénelage ni effets (occlusion ambiante, contours) ; en Standard et Avancé, 3D automatique avec anticrénelage et effets. Profil Essentiel également : pas de `backdrop-filter` sur les barres de navigation, et animations en boucle arrêtées (ADR‑0006, ADR‑0007, ADR‑0017).

Depuis la 0.11.2, `auto3d` gouverne **toutes** les ouvertures automatiques de vue 3D, et non plus la seule fiche molécule : sans cela, chaque visite du BioLab ou des Mailles créait un contexte WebGL supplémentaire sur des appareils que l'application avait elle-même classés « essentiels ». Le profil décide de ce qui s'exécute sans demande de l'utilisateur ; il ne retire jamais un choix — le basculement 2D/3D manuel reste actif dans tous les profils. Aucun autre effet n'est revendiqué.

## 11 quater. Rendu 2D des structures (`projection-2d-v1`, L1)

Le rendu 2D d'une structure n'invente aucune coordonnée : il ne fait que **choisir un point de vue** et projeter. Deux familles de structures sont concernées.

**Structures réellement 2D** (les 30 fiches de la bibliothèque, coordonnées de dessin PubChem, `z = 0`) : rien n'est projeté, les coordonnées sont utilisées telles quelles. La représentation est topologique, comme dans un manuel :
- les hydrogènes portés par un carbone sont masqués ;
- les hydrogènes portés par un hétéroatome sont repliés dans l'étiquette (`OH`, `NH₂`) ;
- un carbone sans voisin visible (CH₄) reste étiqueté, faute de quoi il disparaîtrait.

**Structures 3D** (maille cristalline de `crystal-lattice-solver`, double hélice B-ADN canonique) : elles n'existent que sous forme 3D. Leur vue 2D applique une **projection orthographique** après rotation rigide.

Points de vue disponibles : `xy`, `xz`, `yz` (et leurs symétriques arrière), plus une vue **oblique** `iso` (lacet 32°, tangage 24°, valeurs fixes). Le mode `auto` choisit parmi `xy`, `xz`, `yz` et `iso`.

**Critère de choix** — l'algorithme minimise d'abord le nombre d'atomes **indiscernables** à l'écran (deux atomes à moins de 1 % de l'étendue l'un de l'autre), puis maximise l'aire apparente, puis l'étendue totale. L'ordre est important : un dessin qui superpose des atomes ne montre rien, quelle que soit sa taille.

Cette hiérarchie corrige un défaut constaté : la maille NaCl de la fiche bibliothèque (27 atomes en 3 × 3 × 3) se projetait **intégralement sur elle-même** dans les trois vues axiales — 27 atomes confondus à l'écran, dessin inutilisable. La vue oblique les sépare (0 recouvrement), et `auto` la sélectionne d'elle-même.

**Garanties.** Une projection orthographique et une rotation sont des isométries : la distance entre deux atomes projetés, combinée à leur écart de profondeur, redonne exactement la distance 3D (vérifié par test sur les 8 points de vue). Aucune géométrie n'est donc créée. Le calcul est **déterministe** (aucun aléatoire, aucun tri dépendant d'un ordre d'insertion) : la même entrée produit toujours le même dessin.

**Limites assumées.**
- Une projection ne montre jamais les trois dimensions à la fois : les atomes situés derrière sont dessinés au même endroit que ceux de devant. L'interface **signale** les recouvrements restants au lieu de les masquer, et invite à changer de point de vue ; seuls les atomes effectivement dessinés sont comptés (un hydrogène masqué ne déclenche pas l'avertissement).
- Le point de vue automatique n'élimine pas les **croisements de liaisons** : minimiser les croisements est un problème difficile, hors de portée d'un modèle L1. L'utilisateur dispose du sélecteur pour choisir une vue plus lisible.
- L'ordre de dessin est un tri par profondeur ; ce n'est pas une occultation calculée.

## 11 bis. Structure connectée, compartiments et exposition (0.10.0)

- **`structure-topology-v1`** : graphe d'atomes/liaisons (120 atomes / 200 liaisons maximum), hydrogènes implicites par valence usuelle, formule de Hill et masse molaire reconstruites, **groupes fonctionnels détectés par motifs topologiques** (alcool, éther, carboxyle, ester, cétone, aldéhyde, amine, amide, nitrile, halogénure, alcène, alcyne, cycle aromatique), cycles par formule d'Euler, RDBE. La détection ne repose **jamais** sur un nom ni sur une correspondance de formule.
- **`blood-response-v1`** : quatre compartiments (érythrocytes, thrombocytes, leucocytes, plasma) exprimés en **indices relatifs base 100**. pH plasmatique par Henderson–Hasselbalch (pKa′ 6,10 ; HCO₃⁻ 24 mmol/L ; pCO₂ 40 mmHg) ; fragilisation osmotique en `smoothstep` autour de 290 mOsm/L (bande morte ±18 mOsm/L) ; indice de perturbation borné 0–100 ; chronologie de 12 trames **déterministes** (f(0) = repos).
- **`compound-exposure-v1`** : un composé assemblé est décrit par sa seule identité chimique (formule, masse molaire, groupes fonctionnels, aromaticité). Descripteurs bornés : indice de polarité (hétéroatomes / atomes lourds), fraction ionisée par Henderson–Hasselbalch (pKa pédagogique 4,76), particules par molécule (van 't Hoff simplifié), charge d'échantillon **≤ 500 mg/L**. Ces descripteurs alimentent `organism-response-v1` et `blood-response-v1`. **Aucune constante toxicologique, aucune dose, aucune pharmacocinétique.**
- **Animations de parité** : `AtomAnimationPanel` (remplissage 2 · 8 · 18 · 32 puis ion courant, dérivé de la catégorie PubChem) et `CrystalAnimationPanel` (croissance, dilatation, relaxation de la maille à partir du résultat `crystal-lattice-solver`). Toutes sont des suites finies de trames calculées, sans source d'entropie, avec curseur et respect de `prefers-reduced-motion`.

## 11 ter. Schémas détaillés, quatre nouveaux scénarios et atlas enrichi (0.11.0)

### 11 ter.1 — Schémas calculés (`bio-scene-v2`)

Chaque simulation BioLab renvoie désormais un **`BioScene`** : une suite finie de trames, chacune composée de primitives SVG (`path`, `circle`, `ellipse`, `rect`, `line`, `polygon`, `text`, `arrow`) et d'annotations optionnelles. Les scènes sont **construites par le moteur** (`packages/biolab-engine/src/scenes.ts`), jamais par l'interface : le rendu React ne fait que projeter les primitives reçues.

| Contrainte | Règle appliquée |
|---|---|
| Déterminisme | Aucun `Math.random`, aucune horloge, aucune lecture réseau ; la même entrée produit la même scène sérialisée. |
| Cadre | Canvas **460 × 280**, cadre (6, 6) → (454, 274) ; toute coordonnée et tout libellé restent à ≥ 2 px des bords. |
| Lisibilité | Bandeau haut (titre + valeurs), zone de dessin, bandeau bas (légende mesurée, entrées écartées si elles ne tiennent pas). **Aucun chevauchement de textes** n'est admis. |
| Animation | Chaque trame est distincte (`dedupe`) : une scène ne peut pas être « plate ». |
| Limites | Chaque scène porte `legendFr` et `limitationsFr`, affichées en permanence sous le schéma. |

Les huit scénarios produisent une scène dédiée : `enzyme-active-site`, `membrane-osmosis`, `central-dogma`, `metabolism-pathway`, `photosynthesis-chloroplast`, `mitosis-phases`, `dialysis-gradient`, `action-potential-trace`. Le test `garantit la mise en page des schémas` vérifie, sur les huit scénarios **et sur des cas extrêmes**, que tout reste dans le cadre, qu'aucun libellé n'en recouvre un autre et qu'aucune trame n'est dupliquée.

Côté interface, `BioScenePlayer` ajoute lecture/pause, curseur de trame, bascule des annotations, légende et encart « Ce que ce schéma ne montre pas ». La lecture automatique est **désactivée** si `prefers-reduced-motion: reduce` est actif ; le curseur reste utilisable.

### 11 ter.2 — Quatre nouveaux scénarios (`biolab-simulator 1.1.0`)

| Scénario | Modèle | Variables | Limites déclarées |
|---|---|---|---|
| `photosynthesis` | Produit de deux saturations michaéliennes (lumière K = 0,35 ; CO₂ K = 0,40) et d'un facteur thermique en cloche (optimum 25 °C), **facteur limitant explicite** | éclairement 0–1, CO₂ 0–1, 5–40 °C, 1–240 min | Pas de flux photonique, de photosystèmes détaillés, de photorespiration ni de rendement agronomique |
| `mitosis` | Croissance discrète **2ⁿ** sur 5 phases (prophase, métaphase, anaphase, télophase, cytodiérèse) | 1–100 cellules initiales, 1–6 cycles, 10–1 440 min | Pas de durée réelle, de points de contrôle, de méiose, d'anomalies chromosomiques |
| `dialysis` | Deux compartiments de volume égal, relaxation du premier ordre (k = 0,05 / 0,09 / 0,14 min⁻¹ selon diffusion / dialyse / filtration), matière conservée | 0–1 000 mmol/L de part et d'autre, 1–360 min | Pas de débit, de pression hydrostatique, de sélectivité membranaire ; **aucune application rénale ou thérapeutique** |
| `action-potential` | Trace de membrane **tout-ou-rien** : repos −70 mV, seuil −55 mV (stimulus 0,35), pic ≈ +30 mV, période réfractaire raccourcie par la température | stimulus 0–1, 5–45 °C, 2–60 ms | Pas de conductance ionique, de cinétique de canaux, de propagation axonale ; aucune valeur normative |

### 11 ter.3 — Atlas cellulaire enrichi

Les trois modèles cellulaires décrivent maintenant, pour chaque compartiment : un **ordre de lecture**, un **secteur** (`membrane`, `cytosol`, `noyau`, `endosymbiote`, `paroi`), une **taille réelle** indicative, une liste de **fonctions** et des **partenaires** (références vérifiées par test). Chaque cellule porte `dimensionsNote`, `sizeComparisonFr` et un **parcours guidé** (`guidedTour`) permettant de visiter les compartiments dans un ordre pédagogique. Une vue **comparer deux cellules** liste les compartiments réellement absents de l'autre modèle, sans rien inférer.

Cellule animale : membrane, noyau/nucléole, réticulum, Golgi, mitochondrie, ribosomes, lysosome, cytosquelette. Cellule végétale : paroi pectocellulosique, membrane, vacuole centrale, noyau, chloroplaste, mitochondrie, réticulum, dictyosomes, ribosomes. Procaryote : enveloppe et paroi, nucléoïde, ribosomes 70S, mention schématique des plasmides (sans gène ni séquence), flagelle, pili — **aucun protocole de culture ni de manipulation génétique**.

## 11 quinquies. Physique — dimensions, incertitudes et mécanique (0.12)

Le palier 4 introduit le premier domaine physique de NEXUS LAB. Deux briques transversales sont
posées une fois pour toutes, puis un domaine complet est bâti dessus.

### 11 quinquies.1 `dimension-v1` — cohérence dimensionnelle (L1)

Une grandeur n'est pas un nombre : c'est un nombre, une unité et des **dimensions**, exprimées en
puissances entières des sept grandeurs de base du SI (L, M, T, I, Θ, N, J).

- **Additions et soustractions refusées entre dimensions différentes** — c'est le service principal :
  une erreur d'unité est détectée au calcul, pas affichée silencieusement.
- **Conversion par substitution d'unités** : on ramène à l'unité SI de base, puis on redescend dans
  l'unité cible. Les facteurs sont les définitions exactes du SI : 1 in = 0,0254 m, 1 ft = 0,3048 m,
  1 bar = 10⁵ Pa, 1 atm = 101 325 Pa, 1 kWh = 3,6 × 10⁶ J, 36 km/h = 10 m/s.
- **Températures** : seules unités à **décalage additif** (K ↔ °C, 273,15). Un *écart* de température
  se convertit sans décalage — la nuance n'est pas masquée à l'utilisateur.
- **Portée volontairement bornée** : 36 unités nommées, pas une de plus. Aucune unité « métier »
  inventée. Une conversion impossible lève une erreur explicite, elle ne renvoie pas `NaN`.

### 11 quinquies.2 `uncertainty-v1` — propagation GUM (L1)

Propagation au **premier ordre** (Guide to the Expression of Uncertainty in Measurement), variables
supposées **indépendantes** — hypothèse affichée dans l'interface, pas seulement dans le code.

- Somme : `u² = Σ uᵢ²` (quadrature). Produit : `(u/P)² = Σ (nᵢ·u(xᵢ)/xᵢ)²`.
- Fonction quelconque : `u(y) = |dy/dx|·u(x)`, par dérivée analytique fournie par l'appelant.
- Incertitude élargie : *k* = 2, soit ≈ 95 % pour une distribution normale.
- **Écriture** : convention GUM §7.2.6 — deux chiffres significatifs sur *u* quand son premier chiffre
  est 1 ou 2, un seul sinon. L'arrondi est **exempt du biais binaire** : `toFixed` sous-annonce
  certaines incertitudes (`(0.35).toFixed(1) === "0.3"`), ce qui serait une faute scientifique.

### 11 quinquies.3 `physics-mechanics 1.0.0` (L1)

Trois expériences fermées, **toutes résolues analytiquement**. Aucune n'intègre d'équation
différentielle : un résultat dépendant du pas de temps serait invérifiable par un élève, et non
reproductible d'une machine à l'autre.

| Expérience | Grandeurs calculées | Formules |
| --- | --- | --- |
| Chute libre | durée `t`, vitesse d'impact `v` | `t = (√(v₀² + 2gh) − v₀)/g` ; `v = √(v₀² + 2gh)` |
| Tir balistique | portée `R`, hauteur max `H`, durée de vol `T` | `R = v²sin(2θ)/g` ; `H = v²sin²θ/(2g)` ; `T = 2v sinθ/g` |
| Pendule simple | période `T`, fréquence `f` | `T = 2π√(L/g)` ; `f = 1/T` |

**Gravité** : `g = 9,81 ± 0,01 m/s²` par défaut, mais c'est un **paramètre d'entrée modifiable et
propagé**, jamais une constante cachée. L'utilisateur peut simuler un autre astre (Lune 1,62 ;
Mars 3,71 ; Jupiter 24,79 m/s²) et l'incertitude suit.

**Propagation effective** :
- chute libre : `∂t/∂h = 1/√(2gh)` ; à 20 m, `u(h) = 0,1 m` → `u(t) = 0,0050 s` ;
- pendule : `u(T)/T = ½·√((uL/L)² + (ug/g)²)` — l'exposant ½ porte sur le produit `L/g` entier ;
- balistique : propagation relative sur `v`, `θ` et `g`.

**Limites assumées, affichées dans l'interface** :
- ni frottement de l'air, ni poussée d'Archimède, ni rotation du corps, ni correction relativiste ;
- le pendule est **linéarisé** (`sin θ ≈ θ`) : la période affichée sous-estime la période réelle
  d'environ `θ₀²/16` en valeur relative, soit ≈ 0,16 % à 10° et 1,7 % à 30° ; au-delà de 15°, un
  avertissement explicite est émis et la valeur est présentée comme une borne inférieure ;
- la balistique suppose une portée au **même niveau** que le lancement ;
- l'amplitude du pendule n'est **pas** propagée dans l'incertitude (seules L et g le sont) — c'est une
  limitation déclarée, pas un oubli.

**Trajectoires** : 40 pas fixes, échantillonnage déterministe. Pour le pendule, la trajectoire est une
**représentation du mouvement angulaire** sur une période, pas une intégration numérique.

### 11 quinquies.4 Ce que la physique ne fait pas (0.12)

- Pas d'électricité, de thermodynamique, d'optique ni de mécanique des fluides dans cette version :
  ces domaines réutiliseront `dimension-v1` et `uncertainty-v1`, mais ne sont pas livrés.
- Pas de choc, de ressort, de frottement solide, de moment d'inertie, de pendule physique.
- Pas de simulation à pas de temps (pas de N-corps, pas de chaos), pas de relativité ni de quantique.
- Aucune valeur « expérimentale » n'est générée : tout résultat est calculable à la main à partir des
  formules affichées, et un élève peut le vérifier.

## 11 sexies. Mode Étude — parcours et défis (`study-path-v1`, 0.13)

Le mode Étude ne contient **aucune vérité scientifique nouvelle**. Il ne fait que présenter les
moteurs existants autrement. Trois règles le garantissent :

1. **Chaque valeur affichée sort d'un moteur déjà livré** (`nexus-mass`, `equation-balancer`,
   `physics-mechanics`, `dimension-v1`). Les parcours n'embarquent pas de table de constantes
   parallèle.
2. **Chaque défi est vérifié par un calcul**, jamais par comparaison de texte : la fonction `check`
   recalcule l'écart et l'exprime en pourcentage. Les tolérances sont justifiées : ±0,5 % relatif sur
   les masses molaires (masses atomiques arrondies à trois décimales), ±0,05 s absolu sur les durées
   de chute (arrondi d'affichage).
3. **Chaque défi est testé contre la bonne ET une mauvaise réponse** (`studyPath.test.ts`). Publier
   un parcours dont la correction est fausse serait le pire défaut possible : cela enseignerait une
   erreur à un élève.

Les trois niveaux de lecture (`collège`, `lycée`, `adulte`) sont rédigés **distinctement** ; un test
vérifie que les trois textes diffèrent, faute de quoi le réglage serait purement décoratif.

**Ce que les parcours ne font pas** : ils ne notent pas, ne comparent pas les élèves, ne stockent
aucune progression et ne transmettent rien. Ils ne remplacent pas un cours, et les trois parcours
livrés ne couvrent ni les matériaux, ni la biologie, ni le laboratoire de chimie.

## 11 septies. Atlas biologique visuel — ressources externes (`biolab-atlas-v1`, 0.14)

Le BioLab intègre désormais un **catalogue de ressources visuelles externes**, soumis à trois règles.

### 11 septies.1 Aucune ressource sans licence vérifiée

Chaque ressource porte : auteur, source, URL, licence nommée, date de vérification, **méthode de
vérification**, et statut scientifique. Une ressource dont la licence n'est pas vérifiable n'entre pas
dans le catalogue redistribuable : elle apparaît dans la liste « en attente », avec la raison.

Les quatre ressources intégrées viennent de **BioIcons** et sont sous **CC0 1.0**. Vérification :
fichier `LICENSE` du dossier `static/icons/cc-0/` (texte intégral CC0), arborescence du dépôt classée
par licence, puis inspection du fichier téléchargé.

### 11 septies.2 Une illustration n'est jamais une observation

Le statut scientifique est affiché à côté de la licence. Les quatre ressources sont classées
`pedagogical` : ce sont des **schémas simplifiés**, jamais des images de microscopie. Cette
distinction était une exigence explicite du brief et elle est visible, pas seulement stockée.

### 11 septies.3 Aucune donnée inventée

Le catalogue ne contient que des fichiers réellement présents. Aucune dimension, aucune fonction,
aucune référence n'a été ajoutée pour « compléter » une fiche. Là où une information manque, elle
manque — et c'est écrit.

**Ce que l'atlas ne fait pas** : ni microscopie, ni modèle 3D manipulable, ni annotation cliquable sur
les schémas (les coordonnées devraient être relevées à la main). Les conditions d'utilisation d'Allen
Cell Explorer (non commercial, citation obligatoire) n'ont pas été arbitrées et aucune de ses
ressources n'est intégrée.

## 12. Ce que NEXUS LAB 0.11.0 ne fait pas

- Pas de génération de conformères 3D locale (ETKDG/MMFF absents de RDKit MinimalLib), pas d'import `InChI=...` en entrée, pas de surfaces moléculaires, d'orbitales ni de trajectoires ; les mesures 3D ne sont pas des mesures expérimentales (voir §6.3).
- Pas de prédiction thermodynamique (`ΔG°`, `ΔH°`), de cinétique chimique réelle, de propriétés mécaniques/électriques/thermiques extrapolées d'une maille cristalline, ni de modèle biologique clinique ou expérimental.
- L'assistant NEXUS AI n'improvise jamais une valeur ou un calcul hors des moteurs déterministes et ne donne ni diagnostic médical ni procédure expérimentale.
- Aucune information opératoire (quantités pratiques, conditions de synthèse, procédures, posologies) n'est — ni ne sera — fournie ; voir `SECURITY.md`.
- Le Labo de chimie ne calcule ni cinétique temporelle réelle, ni spectres, ni thermodynamique : il travaille à l'équilibre, avec activité = concentration et volumes additifs. Les organismes modèles ne fournissent **aucune** valeur de toxicité (ni DL50, ni dose létale, ni donnée écotoxicologique).
- La structure connectée ne produit **aucune géométrie 3D**, aucun conformère, aucun spectre et aucune propriété pharmacologique : elle décrit une topologie et une valence. Les noms de médicaments présents dans les squelettes de référence ne sont que des **identités chimiques publiques** (connectivité + formule + masse molaire), sans dose, sans indication et sans effet.
- Les compartiments sanguins ne constituent ni une numération, ni un test de coagulation, ni une interprétation clinique : ce sont des indices relatifs bornés.
- Les schémas BioLab sont des **représentations** (L0/L1) : géométrie idéalisée, hors échelle, sans structure 3D réelle ; ils ne remplacent ni une micrographie ni un résultat expérimental.
- La photosynthèse modélisée ne fournit aucun rendement agronomique ; la mitose ne décrit aucun protocole de culture ; la dialyse n'a aucune portée rénale, médicale ou thérapeutique ; le potentiel d'action ne porte aucune valeur normative, clinique ou pharmacologique.

## 13. Versions de modèles et de moteurs

| Modèle / moteur | Version | Fichier |
|---|---|---|
| Analyse de formule | formula-v1 | `packages/chemistry/src/formula.ts` |
| Masse molaire & composition | mass-v1 / mass-composition-v1 | `packages/chemistry/src/mass.ts` |
| Analyse & sérialisation SDF V2000 | parser-v2 / serializeSdfV2000 | `packages/chemistry/src/sdf.ts`, `packages/molecular-engine/src/moleculeParser.ts` |
| Validation structurelle topologique | validator-v2 | `packages/molecular-engine/src/moleculeValidator.ts` |
| Couches électroniques | déduites de la configuration PubChem | `packages/chemistry/src/electrons.ts` |
| Moteur masse molaire & composition | nexus-mass 1.1.0 | `packages/molecular-engine/src/engines/massEngine.ts` |
| Moteur contrôle structurel | nexus-structure-check 1.0.0 | `packages/molecular-engine/src/engines/structureEngine.ts` |
| Moteur chimio-informatique L2 | rdkit-js 1.0.0 (`@rdkit/rdkit@2026.9.2`) | `packages/molecular-engine/src/engines/rdkitEngine.ts`, `packages/molecular-engine/src/rdkitCore.ts` |
| Équilibreur matriciel exact | equation-balancer 1.0.0 | `packages/reaction-engine/src/balancerEngine.ts` |
| Simulateur laboratoire virtuel | virtual-lab 1.0.0 | `packages/reaction-engine/src/virtualLabEngine.ts` |
| Solveur cristallographique L2 | crystal-lattice-solver 1.0.0 | `packages/materials-engine/src/latticeEngine.ts` |
| Simulateur BioLab éducatif L3 | biolab-simulator 1.1.0 | `packages/biolab-engine/src/biolabEngine.ts` |
| Schémas détaillés BioLab | bio-scene-v2 | `packages/biolab-engine/src/scenes.ts` |
| Atlas cellulaire enrichi | cell-atlas-v2 | `packages/biolab-engine/src/cellModels.ts` |
| Assistant scientifique local L1 | nexus-assistant 1.0.0 | `packages/assistant-engine/src/assistantEngine.ts` |
| Modèle acido-basique (électroneutralité) | acid-base-neutrality-v1 | `packages/wetlab-engine/src/acidBase.ts` |
| Réactions du labo de chimie | wetlab-reactions-v1 | `packages/wetlab-engine/src/reactions.ts` |
| Atelier de molécules | molecule-builder-v1 | `packages/wetlab-engine/src/moleculeBuilder.ts` |
| Export MOL du schéma | molfile-v2000-schematic | `packages/wetlab-engine/src/labware.ts` |
| Réponse des organismes modèles | organism-response-v1 | `packages/wetlab-engine/src/organism.ts` |
| Animations déterministes | wetlab-animation-v1 | `packages/wetlab-engine/src/animation.ts` |
| Moteur du labo de chimie | wetlab-simulator 1.1.0 | `packages/wetlab-engine/src/wetlabEngine.ts` |
| Dimensions & unités SI | dimension-v1 | `packages/physics-engine/src/units/dimensions.ts` |
| Propagation des incertitudes (GUM) | uncertainty-v1 | `packages/physics-engine/src/units/uncertainty.ts` |
| Mécanique classique | physics-mechanics 1.0.0 | `packages/physics-engine/src/mechanics/mechanicsEngine.ts` |

Versions indépendantes de celle de l'application (SemVer, cahier des charges §14) : un changement de résultat pour une même entrée exige une version majeure du moteur, une entrée dans `CHANGELOG.md` et la mise à jour de ce document. Les jeux de données ont leur propre version (date de récupération, voir `DATA_SOURCES.md`).
