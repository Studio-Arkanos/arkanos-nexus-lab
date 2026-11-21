# ADR-0013 — Phase 6 : Labo de chimie virtuel (`wetlab-simulator`), verrerie, mélanges et organismes modèles

- **Statut** : acceptée — 2026-11-21
- **Portée** : nouveau paquet `packages/wetlab-engine`, module `/labo`, registre des moteurs, registre des modules, dictionnaire `fr`, politique de sécurité scientifique

## Contexte

1. Les modules existants couvrent la donnée (tableau périodique, bibliothèque moléculaire), la chimio-informatique (`rdkit-js`), l'équilibrage d'équations (`equation-balancer`) et quatre expériences prédéfinies (`virtual-lab`), mais **aucun module ne permet de composer librement un mélange** : choisir une verrerie, verser des espèces en volumes et concentrations arbitraires, ajouter des instruments, suivre la couleur d'un indicateur, tracer une courbe de titrage, puis observer l'effet du mélange sur un organisme modèle.
2. La demande utilisateur (journal Drive `012`, session du 2026-11-21) décrit un « véritable laboratoire de chimie » : former et créer ses propres molécules, faire des mélanges, créer des composés, tester leurs effets sur des organismes, avec animations, schémas détaillés et davantage d'éléments manipulables.
3. Deux contraintes du cahier des charges restent structurantes : (a) **aucun protocole opératoire ni substance dangereuse** ; (b) **aucune donnée de toxicité, aucun test sur organisme vivant** n'est fourni. Jusqu'ici, la seconde contrainte était satisfaite en excluant tout test de composé (BioLab §7.3).
4. Le contrat `ScientificEngine` (ADR-0003) impose des métadonnées complètes et un niveau de calcul explicite : un mélange modélisé à l'équilibre relève de **L1** (calcul déterministe simple), pas de L2/L3.

## Décision

1. **Création du paquet `@nexus-lab/wetlab-engine`** (moteur `wetlab-simulator 1.0.0`, niveau **L1**), sans dépendance d'exécution hors workspace, exécuté **directement dans le thread principal** : le calcul complet d'un mélange (courbe de titrage incluse) reste inférieur à quelques millisecondes, ce qui rend un Web Worker inutile et évite de transférer le jeu des 118 éléments à chaque exécution. Ce point déroge explicitement à la préférence « Web Worker » d'ADR-0009/0010/0011, avec le motif mesuré (coût de sérialisation supérieur au calcul).
2. **Modèle scientifique explicite et borné** :
   - pH par **électroneutralité exacte** en [H₃O⁺] résolue par bissection (80 itérations), avec convention « électrolyte fort » (pKa < −1 et base de pKa > 13,5 totalement dissociées, ions comptés comme spectateurs) — ce qui reproduit HCl 0,1 M → pH 1,00, NaOH 0,1 M → pH 13,00, demi-neutralisation acétique → pH ≈ pKa = 4,76 ;
   - réactions stœchiométriquement exactes limitées à cinq familles documentées (précipitation Cu(OH)₂, Fe + Cu²⁺, carbonate + acide, estérification d'équilibre K ≈ 4, neutralisation forte) ;
   - conductivité de Kohlrausch simplifiée, thermochimie de neutralisation pédagogique (≈ −56 kJ/mol), turbidité et effervescence dérivées des moles calculées ;
   - **atelier de molécules** travaillant sur la seule formule brute (aucune connectivité inventée) : formule de Hill, masse molaire, composition massique, RDBE, contrôle de valence, familles par correspondance exacte puis heuristique explicitement signalée.
3. **Organismes modèles autorisés, sous conditions strictes** : la fonction de réponse (`organism-response-v1`) est une pénalité quadratique bornée sur pH, température, osmolarité et charge organique, sans aucune constante toxicologique. Chaque résultat affiche un avertissement indiquant qu'il ne s'agit ni d'un test de toxicité, ni d'une dose létale, ni d'une donnée écotoxicologique. BioLab conserve son interdiction propre (aucun test sur organisme) et renvoie désormais explicitement vers le Labo de chimie pour ce cas d'usage.
4. **Animations déterministes** : les 12 images d'animation (remplissage, bulles, turbidité, tourbillons, légendes) sont **produites par le moteur** (générateur mulberry32, jamais `Math.random`) et seulement affichées par l'interface, afin qu'elles restent reproductibles et testables.
5. **Intégration applicative** : route `/labo` (phase 6), entrée de navigation `nav.lab`, module `lab` déclaré avec `requiresEngines: ["wetlab-simulator"]` (statut dégradé automatiquement si le moteur est indisponible). Le module n'exige aucune capacité de plateforme (pas de WebGL, IndexedDB optionnelle pour le journal).
6. **Ponts avec les modules existants** : export **MOL V2000** du motif schématique (hydrogènes implicites bornés à la formule cible, avertissement si le motif est partiel) et lien `?atoms=<formule>` vers Molecule Studio pour une analyse L2. Aucune structure 3D n'est générée localement.

## Conséquences

- Le registre compte **9 modules** et **9 moteurs opérationnels** (`wetlab-simulator` s'ajoute à la liste vérifiée à l'exécution) ; `README.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md` et la fiche paramètres les reflètent.
- Le laboratoire reste entièrement virtuel : **aucune substance dangereuse n'est proposée** (liste fermée de 22 espèces documentées), **aucune consigne opératoire** n'est produite, et l'export MOL est explicitement marqué comme schéma.
- La version passe à **0.9.0** (fonctionnalité majeure : nouveau module et nouveau moteur) conformément à la sémantique SemVer du dépôt et à l'ADR-0008 §3 (bijection version ↔ archive `releases/nexus-lab-<version>-sources.zip`).
- Toute évolution ultérieure (cinétique temporelle, spectres, pH-métrie 3D, nouveaux organismes) devra être portée par une nouvelle ADR, sans modifier le présent texte.
