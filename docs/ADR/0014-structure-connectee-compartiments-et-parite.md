# ADR-0014 — Extension 0.10.0 : structure connectée, compartiments sanguins et parité des modules

- **Statut** : acceptée — 2026-11-22
- **Portée** : `packages/wetlab-engine` (nouveaux modules `structure`, `blood`, `exposure`), module `/labo` (7 onglets), `/elements/:z`, `/materiaux`, glossaire de `@nexus-lab/assistant-engine`, dictionnaire `fr`
- **Complète** : [ADR-0013](0013-labo-de-chimie-virtuel.md) (sans la remplacer)

## Contexte

1. La version 0.9.0 a livré un laboratoire virtuel où les molécules étaient décrites **uniquement par leur formule brute** : impossible de dessiner une liaison, de distinguer un alcool d'un éther ou de vérifier une valence atome par atome. La demande utilisateur de la session 2026-11-22 prolonge le laboratoire par trois attentes explicites : (a) créer ses composés **atome par atome et molécule par molécule** ; (b) **tester leur effet** sur les compartiments d'un organisme modèle — globules rouges, plaquettes, leucocytes, plasma « et autres » ; (c) disposer d'**animations simulées** reproductibles ; (d) retrouver **le même niveau de capacité dans toutes les autres sections** (atomes, molécules, matériaux, BioLab, simulations, assistant, bibliothèque).
2. Deux chantiers étaient bloqués par un manque de modèle : l'absence de **connectivité** (aucun graphe, donc aucune détection topologique de groupe fonctionnel) et l'absence de **modèle de compartiments** (l'organisme modèle de 0.9.0 n'exposait qu'un indicateur global).
3. La politique de sécurité de l'ADR-0013 reste intangible : aucune donnée de toxicité, aucune dose, aucun DL50, aucune extrapolation à un organisme réel, aucune posologie ni indication thérapeutique. Le vocabulaire « médicament » fourni par la demande doit donc être rendu comme **identité chimique publique** (formule, masse molaire, groupes fonctionnels), jamais comme effet pharmacologique.

## Décision

1. **Nouveau module `structure.ts` dans `@nexus-lab/wetlab-engine`** (moteur `molfile-v2000-schematic` complété, niveau **L1**) :
   - graphe d'atomes + liaisons (simple/double/triple), bornes **120 atomes / 200 liaisons**, normalisation (`normalizeGraph`) et validation de valence par `USUAL_VALENCE` ;
   - **hydrogènes implicites** calculés par valence (`implicitHydrogens`), formule de Hill et masse molaire reconstruites depuis la connectivité réelle ;
   - **détection de groupes fonctionnels par motifs topologiques** (et non par correspondance de formule) : alcool, éther, carboxyle, ester, cétone, aldéhyde, amine, amide, nitrile, halogénure, alcène, alcyne, cycle aromatique ;
   - **cycles** par formule d'Euler (`E − V + C`), atomes en cycle, cycles aromatiques pairs ;
   - **13 squelettes documentaires** (`STRUCTURE_TEMPLATES`) — eau, éthanol, acide acétique, benzène, cyclohexane, glycine, caféine, aspirine, paracétamol, ibuprofène, glucose, acide aminé à chaîne — utilisés comme **identités chimiques publiques** : chaque `noteFr` rappelle qu'aucune posologie, indication ou effet pharmacologique n'est fourni.
2. **Nouveau module `blood.ts`** (modèle `blood-response-v1`, niveau **L1**) : quatre compartiments — érythrocytes, thrombocytes, leucocytes, plasma — avec indices relatifs base 100, pH plasmatique par **Henderson–Hasselbalch** (pKa′ 6,10 ; HCO₃⁻ 24 mmol/L ; pCO₂ 40 mmHg), **fragilisation osmotique** en `smoothstep` autour de 290 mOsm/L (bande morte ±18 mOsm/L), indice de perturbation borné 0–100, et chronologie `buildBloodTimeline` **déterministe** (aucun aléatoire) pour l'animation.
3. **Nouveau module `exposure.ts`** (modèle `compound-exposure-v1`) : traduit un composé assemblé en descripteurs bornés — formule de Hill, masse molaire, **indice de polarité** (hétéroatomes / atomes lourds), groupes acides/basiques, **fraction ionisée** par Henderson–Hasselbalch (pKa pédagogique 4,76), facteur de van 't Hoff simplifié, charge d'échantillon bornée à **500 mg/L** — puis fournit `toOrganismInput()` et `toBloodInput()`. Aucune constante toxicologique n'entre dans cette chaîne ; l'avertissement `EXPOSURE_DISCLAIMER_FR` est affiché à chaque résultat.
4. **Interface** : le module `/labo` passe de 5 à **7 onglets** (`bench`, `reactions`, `builder`, **`structure`**, `organisms`, **`blood`**, `atlas`). L'onglet `structure` (`LabStructureEditor.tsx`) permet de poser des atomes, tracer des liaisons avec ordre, changer un élément, supprimer, zoomer, charger un squelette, exporter un **MOL V2000** et **tester l'effet du composé** via `LabCompoundEffect` (zone de test organisme + prélèvement). L'onglet `blood` (`LabBloodTest.tsx`) affiche la chronologie du moteur image par image, avec curseur, pause et compte rendu.
5. **Parité des autres sections** (même exigence de capacité, sans ajouter de dépendance) :
   - **Atomes** — `AtomAnimationPanel` sur `/elements/:z` : remplissage des couches (2 · 8 · 18 · 32) puis ionisation vers la charge la plus courante, dérivée de la catégorie PubChem ;
   - **Matériaux** — `CrystalAnimationPanel` : croissance de maille, dilatation et relaxation, dérivées du résultat `crystal-lattice-solver` déjà affiché ;
   - **Assistant** — trois entrées de glossaire (`blood-compartments`, `simulated-animation`, `compound-effect`) et extension de la garde de sécurité à `pharmacolog` ;
   - **Bibliothèque / BioLab / Simulations** : inchangés fonctionnellement ; BioLab continue de renvoyer explicitement vers le Labo pour tout test d'effet.
6. **Versionnement** : passage en **0.10.0** (fonctionnalité majeure, ADR-0008 §3) avec archive `releases/nexus-lab-0.10.0-sources.zip` et journal `changelogs/NEXUS-LAB-CHANGELOG-014-…`.

## Conséquences

- Le moteur `wetlab-simulator` reste **hors Web Worker** : toutes les nouvelles fonctions restent sous la milliseconde sur les bornes fixées (120 atomes, 4 compartiments, 12 trames).
- La création « molécule par molécule » est désormais réelle au sens **topologique** : une structure dessinée produit une formule, un degré d'insaturation et des familles vérifiables ; elle ne produit **aucune** géométrie 3D, aucun spectre et aucune propriété pharmacologique.
- Les animations sont des **fonctions du temps calculées côté moteur** ; l'interface ne fait que les afficher (curseur, pause, `prefers-reduced-motion` respecté dans les trois panneaux).
- Toute évolution future (cinétique sanguine, spectres, modèles compartimentaux plus fins) exige une nouvelle ADR ; le présent texte ne doit pas être modifié après acceptation.
