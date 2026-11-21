# NEXUS LAB — résumé complet du projet (0.1.0 → 0.11.1)

> *Explore Matter. Understand Science.*
>
> **Résumé complet du projet, de son origine à la version publiée 0.11.1.**
>
> Rédigé le **15 novembre 2026** d'après les sources de `main` (étiquette `v0.11.1`), qui correspond à
> **ce qui est réellement déployé** sur le portail Arkanos. Les travaux en cours sur une branche non
> fusionnée ne sont **pas** pris en compte ici.
>
> Sommaire : [ce qu'est NEXUS LAB](#1-en-une-phrase) · [les modules](#2-les-modules-applicatifs) ·
> [les moteurs](#3-les-neuf-moteurs-de-calcul) · [le détail par module](#4-ce-que-fait-chaque-module-en-détail) ·
> [performance et accessibilité](#5-profils-de-performance-et-accessibilité) ·
> [données et rigueur](#6-données-et-rigueur-scientifique) ·
> [**historique complet 0.1.0 → 0.11.1**](#7-historique-complet--de-010-à-0111) ·
> [qualité](#8-qualité-et-vérification) · [architecture](#9-architecture-et-technologie) ·
> [intégrations](#10-intégrations) · [plateformes](#11-plateformes) ·
> [limites](#12-limites-assumées) · [ce qui reste à vérifier](#13-vérification-sur-appareil-réel) ·
> [feuille de route](#14-feuille-de-route)

---

## 1. En une phrase

**NEXUS LAB** est le laboratoire scientifique numérique de l'écosystème **Arkanos** : une application web progressive (PWA), **en français**, **pensée mobile d'abord** et **locale d'abord**, qui permet d'explorer les éléments chimiques, d'étudier des molécules jusqu'à l'atome près, de simuler des réactions, des matériaux, des cellules et une paillasse de chimie — **avec ou sans connexion**, sans compte obligatoire et sans envoyer ses données à un serveur.

Trois principes gouvernent tout le produit :

| Principe | Ce que cela veut dire concrètement |
|---|---|
| **Rien n'est inventé** | Chaque valeur affiche sa provenance (`database`, `measured`, `computed`, `illustrative`) et son modèle. Une donnée absente est affichée « donnée indisponible », jamais comblée par une estimation silencieuse. |
| **Le laboratoire est strictement virtuel** | Aucun protocole opératoire, aucune substance dangereuse, aucune donnée de toxicité, aucun diagnostic, aucune posologie. Un garde-fou bloque ces demandes avant tout calcul. |
| **Il fonctionne hors ligne** | Données, moteurs de calcul et interface sont embarqués et précachés. La connexion n'est nécessaire que pour des fonctions optionnelles et explicites (recherche PubChem, synchronisation ONE ID). |

---

## 2. Les modules applicatifs

**Neuf modules déclarés** dans le registre (plus l'accueil, les fiches de détail et les projets). Chacun déclare ses moteurs et ses prérequis ; son statut est **vérifié à l'exécution** — un module ne peut jamais apparaître « disponible » si un moteur requis ne répond pas, ni si une capacité de la plateforme manque.

| Module | Route | Ce qu'il apporte |
|---|---|---|
| **Accueil** | `/` | Vue d'ensemble : 9 modules avec leur statut réel, projets récents, journal d'expériences, espace de stockage, état hors ligne. |
| **Tableau périodique** | `/elements` | Les **118 éléments** (données PubChem), grille 18 colonnes ou liste, recherche (accents ignorés), filtres famille / état / période / groupe / bloc, comparateur jusqu'à 4 éléments. |
| **Fiche élément** | `/elements/:z` | Identité, propriétés physiques et atomiques, configuration électronique, **couches de Bohr pédagogiques avec animation de remplissage puis ionisation**, provenance de chaque valeur. |
| **Molécules & Molecule Studio** | `/molecules`, `/molecules/atelier` | **30 molécules** sourcées ; éditeur 2D interactif ; chimio-informatique **RDKit.js en Web Worker** ; imports SMILES/MOL/SDF ; exports `.mol`/`.svg`/`.png` ; recherche PubChem optionnelle avec cache daté. |
| **Simulations** | `/simulations` | **Équilibreur d'équations exact (BigInt)** + **laboratoire virtuel** de 5 expériences déterministes, avec exports CSV/JSON. |
| **Labo de chimie** | `/labo` | Paillasse virtuelle complète : verrerie, instruments, 22 espèces, pH exact, indicateurs, titrages, réactions, **éditeur de structure**, **compartiments sanguins modèles**, organismes modèles, animations. |
| **Materials Lab** | `/materiaux` | **12 matériaux sourcés** avec conditions de mesure ; comparateur ; **solveur cristallographique** (6 réseaux) avec rendu 3D et export. |
| **BioLab** | `/biolab` | **Atlas cellulaire** de 3 archétypes, **B-ADN canonique** 3D/2D, liens vers 5 biomolécules, **8 simulations éducatives** avec schémas calculés. |
| **Assistant — NEXUS AI** | `/assistant` | Assistant pédagogique **local d'abord** : glossaire à 3 niveaux, quiz sourcés, délégation aux moteurs de calcul, générateur de compte rendu. |
| **Bibliothèque** | `/bibliotheque` | Provenance complète des jeux de données, versions de modèles, références bibliographiques, historique de consultation. |
| **Projets** | `/projets` | Projets privés locaux : notes, éléments, molécules, export/import JSON, sauvegarde complète ; synchronisation optionnelle. |
| **Paramètres** | `/parametres` | Accessibilité, profil de performance, rapport de capacités, **9 modules et 9 moteurs vérifiés**, stockage, diagnostic, confidentialité. |

Une page **introuvable** explicite remplace toute erreur de route.

---

## 3. Les neuf moteurs de calcul

Tout ce qui s'affiche comme un calcul passe par un **moteur** conforme à un contrat commun (`ScientificEngine`) et porte un **niveau de confiance** :

- **`L0`** visualisation et illustration
- **`L1`** calcul déterministe simple
- **`L2`** chimio-informatique
- **`L3`** modèle physique simplifié
- **`L4`** calcul avancé ou distant *(non utilisé aujourd'hui)*

Chaque résultat embarque ses métadonnées : moteur, version, méthode, unités, hypothèses, limites, avertissements, **empreinte SHA-256 de l'entrée** et durée. Ces informations sont affichées à l'utilisateur, pas cachées.

| Moteur | Version | Niveau | Rôle | Exécution |
|---|---|---|---|---|
| `nexus-mass` | 1.1.0 | L1 | Masse molaire, composition massique | fil principal (instantané) |
| `nexus-structure-check` | 1.0.0 | L1 | Validation topologique d'un bloc MOL/SDF | fil principal |
| `rdkit-js` | 1.0.0 | **L2** | SMILES, MOL V2000/V3000, coordonnées 2D (CoordGen), valence, **stéréochimie CIP R/S et E/Z**, descripteurs 2D, masse exacte, rendu SVG | **Web Worker WASM** |
| `equation-balancer` | 1.0.0 | L1 | Équilibrage exact par Gauss-Jordan rationnel (`BigInt`), atomes + charge | **Web Worker** |
| `virtual-lab` | 1.0.0 | L1 / L3 | 5 expériences virtuelles déterministes | **Web Worker** |
| `crystal-lattice-solver` | 1.0.0 | **L2** | Mailles CS, CC, CFC, diamant, HC, halite ; compacité, densité théorique, SDF 3D | **Web Worker** |
| `biolab-simulator` | 1.1.0 | **L3** | 8 scénarios biologiques abstraits + schémas calculés (`bio-scene-v2`) | **Web Worker** |
| `wetlab-simulator` | 1.1.0 | L1 | Paillasse : électroneutralité exacte, réactions, structure connectée, sang, exposition, organismes | local (calcul pur) |
| `nexus-assistant` | 1.0.0 | L1 | Assistant : garde-fou, glossaire, quiz, délégation aux moteurs | local + délégation |

**Point d'architecture important** : les calculs lourds (RDKit WASM, équilibreur, simulations) tournent dans des **Web Workers séparés**, jamais sur le fil d'affichage. Un calcul qui traîne ne doit jamais figer l'interface, et chacun est annulable.

---

## 4. Ce que fait chaque module en détail

### 4.1 Atomes — du tableau périodique à la couche électronique

- **118 éléments** issus du jeu `nexus-lab.elements` (schéma 1, récupéré le 14/11/2026), valeurs manquantes explicites.
- Groupe, période et bloc **recalculés** selon la convention IUPAC à 18 colonnes (statut `computed`).
- Couches électroniques et modèle de Bohr déduits de la configuration électronique PubChem (`illustrative` — c'est un modèle pédagogique, pas une orbitale réelle).
- Comparateur jusqu'à 4 éléments, recherche tolérante aux accents.

### 4.2 Molécules — bibliothèque et Molecule Studio

**Bibliothèque** : 30 composés (`nexus-lab.molecules.initial-library`) — 28 conformères 3D PubChem et 2 structures construites à partir de mesures (H₂, NaCl). Six fiches portent une **géométrie expérimentale sourcée** : H₂, HCl, N₂, O₂, CO (distances NIST/Herzberg) et NaCl (paramètre de maille COD 9003308, rayons ioniques Shannon 1976).

**Vue 3D** : 30/30 structures, mesures interactives de distances et d'angles, plein écran, export PNG. Sans WebGL, repli 2D **explicité** avec bouton « Réessayer ».

**Molecule Studio** (`/molecules/atelier`) :

- éditeur 2D : atomes parmi les 118 éléments, liaisons simple/double/triple/aromatique, charges formelles, annuler/rétablir ;
- validation chimique continue en arrière-plan par RDKit ;
- import SMILES / MOL / SDF (V2000 et V3000), fichiers ≤ 2 Mio ;
- exports `.mol` (V2000), `.svg` et `.png` ;
- recherche PubChem **optionnelle** : limite de débit (≥ 250 ms), cache local 30 jours, mode hors ligne strict.

**Limites assumées** : entrée `InChI=` non prise en charge (MinimalLib ne la parse pas ; la sortie InChI/InChIKey est bien fournie) et **aucune génération de conformère 3D** locale (ETKDG/MMFF absents de MinimalLib). Ces deux limites sont affichées comme telles.

### 4.3 Simulations — équations et laboratoire virtuel

- **`equation-balancer`** : équilibrage **exact** par élimination de Gauss-Jordan en arithmétique rationnelle (`BigInt`), conservation des atomes **et de la charge totale**, explication étape par étape, calculateur stœchiométrique (`ξ`), catalogue de **14 réactions pédagogiques sûres**.
- Le logiciel distingue explicitement **« équation équilibrée » ≠ « réaction observée » ≠ « réaction faisable »** : aucune thermodynamique n'est évaluée.
- **`virtual-lab`** : 5 expériences (masse volumique, dilution, pH modèle à 25 °C, changement d'état de l'eau, conservation de la masse en système fermé vs ouvert), avec instruments SVG, graphiques XY, journal et exports **CSV/JSON**.
- **Garde-fou par conception** : les termes opératoires et les substances dangereuses sont bloqués **avant** tout calcul.

### 4.4 Labo de chimie — la paillasse virtuelle

Sept onglets partageant un même état scientifique :

1. **Paillasse & mélanges** — 5 verreries, 7 instruments (pipette, burette, thermomètre, pH-mètre, conductimètre, agitateur, plaque chauffante), **22 espèces** versables, aucun produit dangereux. pH par **électroneutralité exacte** (bissection jusqu'à 80 itérations), conductivité selon Kohlrausch, bilan de matière en mmol, 3 indicateurs colorés, **7 protocoles pédagogiques** chargeables.
2. **Réactions & animations** — précipitation Cu(OH)₂ (Ks ≈ 2,2·10⁻²⁰), oxydoréduction Fe/Cu²⁺ (E° = −0,44 V / +0,34 V) avec schéma de transfert d'électrons, dégagement de CO₂, estérification d'équilibre (K ≈ 4), titrage pH-métrique avec équivalence interpolée, verrerie SVG animée.
3. **Atelier de molécules** — assemblage d'atomes parmi les 118 éléments, formule de Hill, masse molaire, composition massique, **degré d'insaturation (RDBE)**, contrôle de valence, **familles fonctionnelles**, code d'identification déterministe `NX-#####`, export **MOL V2000**, envoi vers Molecule Studio.
4. **Éditeur de structure** — construction atome par atome et liaison par liaison (**structure connectée**, `structure-topology-v1`) : hydrogènes implicites calculés par valence, formule et masse recalculées, **groupes fonctionnels par motifs topologiques**, cycles par formule d'Euler, RDBE, **13 squelettes de référence**, borné à 120 atomes / 200 liaisons.
5. **Effets sur organismes** — 4 organismes modèles (paramécie, daphnie, levure, plantule) et une fonction de pénalité bornée. **Aucune toxicité, aucune dose létale, aucune DL50.**
6. **Sang & composantes** — érythrocytes, thrombocytes, leucocytes et plasma en **indices relatifs base 100**, pH plasmatique par Henderson–Hasselbalch (pKa′ 6,10), fragilisation osmotique, indice de perturbation 0–100, chronologie de 12 trames. **Aucune numération, aucune interprétation clinique.**
7. **Familles & schémas** — atlas des familles fonctionnelles, verrerie et instruments.

Toutes les animations sont **déterministes** (générateur `mulberry32`, jamais `Math.random`), parcourables au curseur, et respectent `prefers-reduced-motion`.

### 4.5 Materials Lab — les matériaux et leurs mailles

- **12 matériaux sourcés** (métaux, semi-conducteur, céramiques, polymères, composite), chacun avec unités, **conditions de mesure** et sources. Une propriété non définie reste explicitement indisponible.
- Comparateur côte à côte jusqu'à 3 matériaux.
- **`crystal-lattice-solver`** : six réseaux (cubique simple, centré, faces centrées, diamant, hexagonal compact, halite), paramètre de maille, **compacité (APF)** et densité cristallographique théorique, rendu 3D ou repli 2D, export `.mol` / JSON.
- **Règle de non-extrapolation** : aucune propriété macroscopique (module d'Young, résistance, conductivité) n'est déduite de la seule maille.
- Animation de maille : croissance, dilatation thermique illustrée, relaxation — toutes calculées par le moteur.

### 4.6 BioLab — la cellule et la molécule du vivant

- **Atlas cellulaire** (`cell-atlas-v2`) : eucaryote animale, eucaryote végétale et procaryote. Chaque compartiment porte un **secteur**, une **taille réelle**, ses **fonctions** et ses **partenaires** ; parcours guidé (8 organites pour l'animale, 9 pour la végétale, 6 pour la procaryote), comparaison de deux cellules, sélecteur SVG **accessible au clavier**.
- **Double hélice B-ADN canonique** en 3D et 2D, export `.pdb`.
- **8 simulations éducatives** (`biolab-simulator 1.1.0`, **L3**), chacune avec un **schéma animé calculé par le moteur** (`bio-scene-v2`, canvas 460 × 280, trames dédupliquées, légende mesurée) :

| Scénario | Modèle |
|---|---|
| Cinétique enzymatique | Michaelis-Menten |
| Osmose | loi de van 't Hoff |
| Code génétique | 64 codons, table standard NCBI `transl_table=1` |
| Respiration cellulaire | bilan scolaire |
| **Photosynthèse** | double saturation michaélienne (lumière K = 0,35 ; CO₂ K = 0,40) + facteur thermique en cloche (optimum 25 °C), **facteur limitant nommé** |
| **Mitose** | croissance discrète 2ⁿ sur 5 phases |
| **Dialyse** | deux compartiments, relaxation du 1er ordre, **matière conservée** (vérifiée par test) |
| **Potentiel d'action** | tout-ou-rien, repos −70 mV, seuil −55 mV, réfractaire modulée par la température |

- Chaque scénario porte une **fiche de transparence** (`BioModelDisclosure`), le badge « modèle pédagogique », ses références, et un encart « **ce que ce schéma ne montre pas** ».
- **Garde-fou strict** : aucune posologie, aucun diagnostic, aucun protocole de culture ou de modification génétique.

### 4.7 Assistant — NEXUS AI

- **Local d'abord** : fonctionne à 100 % hors ligne sur les données embarquées et les moteurs déterministes.
- **Trois niveaux de lecture** : Découverte, Lycée, Supérieur.
- **Délégation** des calculs aux moteurs (`nexus-mass`, `equation-balancer`) plutôt que de « deviner » un résultat.
- **Glossaire** de 18 notions sourcées, filtrable par domaine (atomes, molécules, réactions, matériaux, BioLab, méthode).
- **8 questions d'entraînement sourcées**, avec suivi des réussites.
- **Générateur de compte rendu `.md`**, exportable ou convertible en projet.
- **Aveu explicite** `out-of-scope` plutôt qu'une invention quand la question sort du périmètre.
- **Connecteur IA distant facultatif** : désactivé par défaut, indisponible hors ligne, clé conservée uniquement en mémoire de session.

### 4.8 Projets, bibliothèque et paramètres

- **Projets privés locaux** (IndexedDB `nexus-lab` v3) : création, notes, sauvegarde automatique, archivage, duplication, export JSON/Markdown, import validé, sauvegarde complète. Export limité à 2 Mio par fichier.
- **Bibliothèque** : la provenance exacte de tout — jeux de données, identifiants, dates de récupération, versions de modèles, références bibliographiques.
- **Paramètres** : taille du texte, animations réduites, vue par défaut, style 3D, **profil de performance** (Automatique / Essentiel / Standard / Avancé), rapport de capacités matérielles, statut réel des 9 moteurs, stockage utilisé, diagnostic, suppression des données locales.

---

## 5. Profils de performance et accessibilité

Les seuils sont des **conventions d'ingénierie**, documentées pour être ajustées sur mesures réelles :

| Profil | Déclenchement |
|---|---|
| **Essentiel** | WebGL absent, mémoire annoncée ≤ 2 Go, ≤ 2 cœurs, économiseur de données actif, ou WebAssembly indisponible |
| **Avancé** | WebGL2 présent, ≥ 8 Go et ≥ 8 cœurs |
| **Standard** | Tout le reste (une information non exposée par le navigateur ne pénalise jamais l'appareil) |

Effets appliqués en profil **Essentiel** : la fiche molécule s'ouvre en **2D** (3D à la demande, sans anticrénelage ni effets).

**Accessibilité** : navigation clavier complète, lien d'évitement, rôles ARIA sur les onglets et sélecteurs, contrastes vérifiés, cibles tactiles dimensionnées, `prefers-reduced-motion` respecté par toutes les animations (lecture automatique désactivée, curseur toujours utilisable), taille de texte réglable.

---

## 6. Données et rigueur scientifique

### Sources

| Jeu | Identifiant | Récupéré le | Contenu |
|---|---|---|---|
| Tableau périodique | `nexus-lab.elements` (schéma 1) | 2026-11-14 | 118 éléments (PubChem) |
| Bibliothèque moléculaire | `nexus-lab.molecules.initial-library` (schéma 2) | 2026-11-14 | 30 molécules (28 conformères 3D PubChem + H₂ et NaCl construits) |
| Matériaux | catalogue interne sourcé | — | 12 matériaux |
| Réactions | catalogue pédagogique | — | 14 réactions sûres |
| BioLab | `cell-atlas-v2`, `bio-scene-v2`, `biolab-simulator 1.1.0` | — | 3 cellules, 8 scénarios |

**Références externes citées dans l'application** : NIST Chemistry WebBook (SRD 69, Huber & Herzberg 1979) pour les distances de liaison ; Crystallography Open Database (COD 9003308, halite) pour la maille NaCl ; Shannon (1976) pour les rayons ioniques ; NCBI `transl_table=1` pour le code génétique ; PubChem (NCBI/NLM) pour les propriétés élémentaires et les conformères.

### Statuts de provenance

Chaque valeur affiche **d'où elle vient** : `database` (issue d'une base), `measured` (mesure expérimentale publiée), `computed` (calcul déterministe de NEXUS LAB), `illustrative` (modèle pédagogique). Une valeur absente est affichée **« donnée indisponible »** — jamais estimée.

---

## 7. Historique complet — de 0.1.0 à 0.11.1

Seize versions publiées. Le projet a démarré le **14 novembre 2026** avec un MVP et a livré
l'intégralité des six phases en huit jours, chaque version étant accompagnée de ses tests, de sa
documentation et de sa décision d'architecture (ADR).

### 0.1.0 — 2026-11-14 · MVP (phases 0 et 1)

Le socle complet, posé d'un coup : Vite 8 + React 19 + TypeScript strict, routage, PWA avec
Workbox, IndexedDB, Vitest, polices auto-hébergées, design tokens Arkanos, i18n français.

Ce qui fonctionnait déjà :

- **Tableau périodique** interactif — 118 éléments PubChem, grille 18 colonnes ou liste, recherche
  tolérante aux accents, filtres, comparateur jusqu'à 4 éléments ;
- **Fiche élément** — propriétés, configuration électronique, modèle de Bohr pédagogique, provenance
  de chaque valeur ;
- **Bibliothèque moléculaire** — 30 composés sourcés, vue 2D SVG et **3D 3Dmol.js** chargée à la
  demande, avec repli 2D automatique ;
- **Projets** — création, sauvegarde automatique, notes, archivage, export/import JSON ;
- **Bibliothèque de recherche, Accueil, Paramètres** — provenance des données, diagnostic,
  confidentialité, suppression des données locales.

**62 tests** dans 7 fichiers. Les modules Simulations, Matériaux, BioLab et Assistant affichaient une
page « à venir », **sans bouton factice**.

### 0.2.0 — 2026-11-14 · Monorepo, contrats de calcul et registre de modules

Le changement le plus structurant de l'histoire du projet : on passe d'une application unique à un
**monorepo pnpm** où les moteurs deviennent des paquets indépendants.

- `@nexus-lab/domain` — types partagés, statuts de provenance, manifeste de module ;
- `@nexus-lab/simulation-contracts` — les niveaux **L0 à L4**, la métadonnée de calcul obligatoire, le
  contrat `ScientificEngine`, le registre de moteurs, l'empreinte SHA-256 des entrées ;
- **Profils de performance** (Essentiel / Standard / Avancé) avec détection des capacités réelles ;
- **Bloc « Méthode et limites »** affiché sous chaque calcul : moteur, version, niveau, unités,
  hypothèses, limites, avertissements, durée, empreinte.

C'est ici que le projet s'est imposé sa règle centrale : *un résultat de calcul sans sa méthode et ses
limites n'est pas publiable*.

### 0.3.0 — 2026-11-14 · Studio 3D refondu et structures issues de mesures

- **Adaptateur 3Dmol.js complet** — chargement différé avec trois tentatives, sondage WebGL non
  destructif, styles boules-bâtons / espace rempli / filaire, palette propre, mesures interactives
  (distance sur 2 atomes, angle sur 3), rotation automatique, projection perspective ou
  orthographique, retour de vue animé, export PNG, **libération du contexte WebGL** à la destruction.
- **Le repli 2D n'est plus jamais définitif** : état d'échec explicite, raison affichée, bouton
  « Réessayer ».
- **Structures 3D construites à partir de mesures publiées** : H₂ (re = 0,74144 Å, NIST) et NaCl
  (maille halite, a = 5,6401 Å, COD 9003308, rayons ioniques Shannon 1976), avec la provenance
  `measured` affichée à côté.
- Accessibilité : raccourcis clavier complets, cibles tactiles ≥ 44 px, aide intégrée.

### 0.4.0 — 2026-11-15 · Arkanos ONE ID : compte commun et synchronisation explicite

- Paquet `@nexus-lab/one-id-client` : authentification Supabase Auth, session rafraîchie
  automatiquement, appels RPC avec déballage d'enveloppe.
- Panneau « Compte Arkanos ONE ID » dans les Paramètres, avec bilan de synchronisation (envoyés,
  reçus, conflits, ignorés).
- **Règle de conflit** : la copie locale est conservée, jamais d'écrasement. Les projets d'un autre
  compte ne sont jamais touchés.
- Base IndexedDB **v2**, migration non destructive testée.

Sans configuration ou sans compte, **l'application reste intégralement locale et hors ligne**.

### 0.4.1 — 2026-11-15 · Dépôt GitHub, intégration continue et gouvernance

- Workflow CI GitHub Actions : `pnpm install --frozen-lockfile`, `typecheck`, `test`, `build` sur
  chaque push et chaque pull request.
- **ADR-0008** : gouvernance du registre d'ADR, intégration continue obligatoire, SemVer pour chaque
  lot publié, `main` comme branche unique.

### 0.5.0 — 2026-11-15 · Phase 2 — Molecule Studio

La phase la plus technique du projet : amener de la **chimio-informatique réelle** dans un navigateur,
hors ligne.

- **RDKit.js (`@rdkit/rdkit`, WASM) exécuté en Web Worker** — aucun code RDKit sur le fil d'affichage.
  `RDKit_minimal.wasm` précaché par la PWA.
- **Éditeur 2D interactif** — atomes parmi les 118 éléments, liaisons simple/double/triple/aromatique,
  charges formelles, annuler/rétablir, CoordGen pour la disposition.
- **Analyse L2** : validation de valence, stéréochimie **CIP (R)/(S) et (E)/(Z)**, descripteurs 2D
  (TPSA, CLogP, donneurs/accepteurs, rotatives, fraction sp³), masse exacte monoisotopique, rendu SVG.
- **Imports** SMILES / MOL / SDF (V2000 et V3000), **exports** `.mol`, `.svg`, `.png`.
- **Recherche PubChem optionnelle** — limite de débit, cache local daté 30 jours, mode hors ligne
  strict. IndexedDB passe en **v3**.
- Quatre paquets extraits : `chemistry`, `data-sources`, `molecular-engine`, `test-fixtures`.

Limites assumées dès cette version : entrée InChI non prise en charge, aucune génération de
conformère 3D (ETKDG/MMFF absents de la version « minimal » de RDKit).

### 0.6.0 — 2026-11-15 · Phase 3 — Reaction Engine & Virtual Lab

- **`equation-balancer 1.0.0`** — équilibrage par élimination de Gauss-Jordan en **arithmétique
  rationnelle exacte (`BigInt`)**, conservation des atomes **et de la charge totale**, vérification
  indépendante après calcul, explication étape par étape, calcul d'avancement `ξ`, catalogue de
  14 réactions pédagogiques sûres.
- **Distinction explicite** : équation équilibrée ≠ réaction observée ≠ réaction faisable. Aucune
  thermodynamique n'est évaluée.
- **`virtual-lab 1.0.0`** — 5 expériences déterministes : masse volumique, dilution, pH modèle à
  25 °C, changement d'état de l'eau, conservation de la masse (système fermé vs ouvert).
- **Garde-fou de sécurité par conception** : les termes opératoires et substances dangereuses sont
  bloqués **avant** tout calcul.
- Journal d'expériences local, exports CSV et JSON.

### 0.7.0 — 2026-11-15 · Phase 4 — Materials Lab & BioLab

Deux modules d'un coup, avec une même exigence de provenance.

**Materials Lab** — 12 matériaux sourcés avec unités, conditions de mesure et sources ; comparateur
jusqu'à 3 matériaux ; **`crystal-lattice-solver 1.0.0`** (six réseaux, compacité APF, densité
cristallographique théorique, rendu 3D ou repli 2D, export `.mol`) ; **règle de non-extrapolation** —
aucune propriété macroscopique n'est déduite de la seule maille.

**BioLab** — atlas de 3 archétypes cellulaires avec fiche de transparence normalisée ; double hélice
**B-ADN canonique** 3D/2D avec export `.pdb` ; liens vers 5 biomolécules PubChem ; **`biolab-simulator
1.0.0`** : Michaelis-Menten, osmose de van 't Hoff, code génétique à 64 codons, bilan respiratoire.

Garde-fou strict dès l'origine : aucune posologie, aucun diagnostic, aucun protocole de culture ou de
modification génétique.

**164 tests** dans 23 fichiers, 11 paquets typés.

### 0.8.0 — 2026-11-15 · Phase 5 — NEXUS AI

L'assistant scientifique, **local d'abord** :

- garde-fou de sécurité unifié, appliqué avant toute réponse ;
- **délégation des calculs aux moteurs déterministes** plutôt que génération de chiffres ;
- interrogation des jeux embarqués (118 éléments, 30 molécules, 12 matériaux, 14 réactions, BioLab) ;
- **glossaire à trois niveaux** (Découverte / Lycée / Supérieur) ;
- banque de quiz sourcée ; générateur de compte rendu Markdown ;
- **aveu explicite `out-of-scope`** au lieu d'une invention ;
- connecteur IA distant facultatif, désactivé par défaut, indisponible hors ligne, clé en mémoire de
  session uniquement.

**8 moteurs** opérationnels. **175 tests**, 12 paquets typés.

### 0.8.1 → 0.8.3 — 2026-11-19 · Intégration au portail et correctifs 3D

Trois correctifs rapprochés, tous nés de l'usage réel :

- **0.8.1** — alignement des badges « Disponible » sur l'accueil, rafraîchissement PWA.
- **0.8.2** — **publication automatique** vers le portail Arkanos : à chaque étiquette de version, la
  CI vérifie, compile sous `/nexus-lab/app/` et publie. **Correctif WebGL majeur** : les shaders GLSL de
  `3dmol@2.5.5` étaient incompatibles avec WebGL1 — réécriture des `varying`, suppression des gardes
  `EXT_frag_depth` et des extensions de flottants non garanties. C'est ce correctif qui a rendu la 3D
  utilisable sur du matériel modeste. Amélioration du cadrage (`computeFitZoomFactor`), cycle de vie
  du canvas, export PNG durci.
- **0.8.3** — lien permanent **« ← Site Arkanos »** dans la barre haute, pour quitter l'application
  vers le portail sans bouton flottant intérimaire.

### 0.9.0 — 2026-11-21 · Phase 6 — Labo de chimie virtuel

Le module le plus riche du produit, et un nouveau paquet `@nexus-lab/wetlab-engine`.

- **Paillasse** — 5 verreries, 7 instruments (pH-mètre, conductimètre, thermomètre, burette, pipette,
  agitateur, plaque chauffante), **22 espèces** versables, aucune substance dangereuse.
- **Équilibre acido-basique exact** par électroneutralité (bissection jusqu'à 80 itérations),
  3 indicateurs colorés, **titrage pH-métrique** avec équivalence interpolée.
- **Réactions documentées** — précipitation Cu(OH)₂ (Ks ≈ 2,2·10⁻²⁰), oxydoréduction Fe/Cu²⁺
  (E° = −0,44 V / +0,34 V) avec schéma de transfert d'électrons, dégagement de CO₂, estérification
  d'équilibre (K ≈ 4), conductivité de Kohlrausch.
- **Atelier de molécules** — formule de Hill, masse molaire, composition, RDBE, familles
  fonctionnelles, export MOL V2000, envoi vers Molecule Studio.
- **Effets sur organismes modèles** — 4 organismes, fonction de pénalité bornée, **sans aucune donnée
  de toxicité, ni dose létale, ni DL50**.
- **Animations déterministes** (générateur `mulberry32`, jamais `Math.random`) et **7 protocoles
  pédagogiques** chargeables.

**214 tests** dans 28 fichiers.

### 0.10.0 — 2026-11-22 · Structure connectée, compartiments sanguins et parité

- **`structure-topology-v1`** — éditeur atome par atome et liaison par liaison : hydrogènes implicites
  calculés par valence, formule et masse reconstruites depuis la connectivité, **détection des groupes
  fonctionnels par motifs topologiques**, cycles par formule d'Euler, RDBE, 13 squelettes de référence.
  Borné à 120 atomes / 200 liaisons.
- **`blood-response-v1`** — quatre compartiments sanguins en indices relatifs base 100, pH plasmatique
  par **Henderson–Hasselbalch** (pKa′ 6,10), fragilisation osmotique en `smoothstep`. **Aucune
  numération, aucune interprétation clinique.**
- **`compound-exposure-v1`** — un composé assemblé est traduit en descripteurs bornés qui alimentent
  les organismes et le sang. Aucune constante toxicologique, aucune pharmacocinétique.
- **Labo passe de 5 à 7 onglets** ; animations de parité sur l'atome et la maille cristalline.

**230 tests**, 29 fichiers.

### 0.11.0 — 2026-11-15 · BioLab enrichi : schémas calculés et 8 simulations

- **`bio-scene-v2`** — les schémas ne sont plus dessinés par l'interface : **huit constructeurs purs**
  produisent des trames de primitives SVG et d'annotations. Canvas 460 × 280 en trois zones, légende
  mesurée, trames dédupliquées. Aucun aléatoire, aucune horloge : même entrée, même scène.
- **Quatre scénarios supplémentaires** (4 → 8) : **photosynthèse** (double saturation michaélienne,
  facteur limitant nommé), **mitose** (croissance 2ⁿ sur 5 phases), **dialyse** (deux compartiments,
  matière conservée — vérifiée par test), **potentiel d'action** (tout-ou-rien, seuil −55 mV).
- **Atlas cellulaire v2** — secteur, taille réelle, fonctions et partenaires pour chaque compartiment,
  parcours guidé, comparaison de deux cellules, sélecteur SVG accessible au clavier.
- Test de mise en page sur les 8 scénarios **et 5 cas extrêmes** : tout reste dans le cadre à ≥ 2 px
  des bords, aucun libellé superposé, aucune trame dupliquée.

**251 tests**, 29 fichiers.

### 0.11.1 — 2026-11-15 · Révision complète (version actuellement publiée)

Une version de correction, déclenchée par le retour d'usage du fondateur (« certaines fonctions ne
fonctionnent pas »). Quatre défauts de nature très différente ont été trouvés et corrigés.

**Exactitude scientifique**

| Défaut | Symptôme mesuré | Cause |
|---|---|---|
| pH des électrolytes forts | HCl 0,1 mol/L affichait **0,70 au lieu de 1,00** ; NaOH **13,30 au lieu de 13,00** | L'ion spectateur (Cl⁻, Na⁺) était compté **deux fois** |
| Conductivité | HCl affichait **0,78 mS/cm au lieu de ≈ 42,6** ; NaCl **0,13 au lieu de 12,6** | Facteur `0,1` parasite s'ajoutant au facteur 10 des mobilités |
| Métrique « Solvant » | « aucun solvant aqueux versé » sur un mélange de solutions aqueuses | Message déclenché sur le mauvais critère |

Les acides et bases **faibles** étaient justes (acétique 2,88 ; ammoniac 11,12), ce qui masquait le
défaut. La conductivité applique désormais Kohlrausch en unités SI cohérentes, et les ions des couples
faibles sont **pondérés par leur fraction dissociée**. Un avertissement explicite est produit si une
espèce forte n'a pas d'ion spectateur déclaré : **aucune charge n'est inventée**.

**Application publiée**

- **Service worker hors périmètre** — l'application est servie sous `/nexus-lab/app/`, mais Workbox
  enregistrait `/sw.js` avec `scope: "/"`. Conséquence en production : hors ligne inopérant,
  installation instable, mises à jour jamais détectées. `base` et `scope` suivent maintenant
  `VITE_BASE`, vérifié dans les deux configurations.
- **Journal d'expériences figé** — les comptes rendus s'accumulaient, sans moyen de les supprimer ni de
  les rouvrir. Chaque entrée renvoie vers son module et dispose d'une suppression accessible.
- **Comparateur d'éléments** — un lien `aria-disabled` restait cliquable et menait à une page vide.
  Remplacé par un vrai bouton `disabled`.
- **Types MIME des exports** — PDB, CSV et MOL sortaient tous en `application/json`. Désormais
  `chemical/x-pdb`, `text/csv`, `chemical/x-mdl-molfile`.

**Assistant**

- Tout mot capitalisé était pris pour une formule chimique : « Photosynthèse » recevait une réponse de
  masse molaire hors sujet. Corrigé, les intentions explicites restant honorées.
- Quatre notions ajoutées au glossaire ; copie Markdown avec repli explicite.

**Mobile et cohérence** — ancres de téléchargement attachées au document pour que Safari/iOS déclenche
réellement l'enregistrement ; BioLab annoncé avec ses **8** simulations (et non 4) partout.

**254 tests** dans 31 fichiers, 13 paquets typés, 107 entrées précachées.

### Progression de la couverture de tests

| Version | Tests | Fichiers | Paquets typés |
|---|---|---|---|
| 0.1.0 | 62 | 7 | — (application unique) |
| 0.7.0 | 164 | 23 | 11 |
| 0.8.0 | 175 | — | 12 |
| 0.9.0 | 214 | 28 | 13 |
| 0.10.0 | 230 | 29 | 13 |
| 0.11.0 | 251 | 29 | 13 |
| **0.11.1** | **254** | **31** | **13** |

## 8. Qualité et vérification

| Contrôle | Résultat sur la version déployée |
|---|---|
| **Typecheck** | aucune erreur dans les **13 paquets** du monorepo |
| **Tests** | **254 tests** (31 fichiers), tous passants — chiffre consigné au CHANGELOG de la 0.11.1, contre 62 au MVP |
| **Build de production** | OK, **PWA 2.0.0**, **107 entrées précachées** (≈ 9,51 Mio) incluant `RDKit_minimal.wasm` et les Web Workers |
| **Intégration continue** | GitHub Actions à chaque push et chaque pull request (`.github/workflows/ci.yml`) |
| **Publication** | automatique à chaque étiquette `vX.Y.Z` (`.github/workflows/nexus-publish.yml`) |

Les tests ne sont pas décoratifs : ils couvrent la non-régression acido-basique à 0,01 pH près, la conservation de la matière en dialyse, la mise en page des huit schémas BioLab (tout dans le cadre, aucun libellé superposé, aucune trame dupliquée), la stéréochimie CIP, l'équilibrage BigInt, et les parcours d'interface réels.

---

## 9. Architecture et technologie

**Monorepo pnpm** — paquets internes consommés en source, un seul langage de bout en bout.

```
arkanos-nexus-lab/
├── apps/web/                  application React/Vite/PWA
├── packages/
│   ├── domain/                types partagés, Result<T>, ModuleManifest
│   ├── simulation-contracts/  contrat ScientificEngine, registre de moteurs
│   ├── chemistry/             formules, masses, masse molaire
│   ├── molecular-engine/      nexus-mass, structure-check, rdkit-js
│   ├── reaction-engine/       equation-balancer, virtual-lab
│   ├── materials-engine/      crystal-lattice-solver, catalogue
│   ├── biolab-engine/         biolab-simulator, atlas, schémas
│   ├── wetlab-engine/         paillasse, réactions, structure, sang, exposition
│   ├── assistant-engine/      NEXUS AI, glossaire, quiz, garde-fou
│   ├── one-id-client/         Arkanos ONE ID
│   └── data-sources/          accès aux jeux de données
├── scientific-data/           jeux de données versionnés (hors application)
├── supabase/                  migrations de la synchronisation
└── docs/                      architecture, modèles, sécurité, ADR, déploiement
```

| Rôle | Choix | Version |
|---|---|---|
| Langage | TypeScript strict | 5.9.3 |
| Interface | React | 19.3.1 |
| Routage | react-router-dom, `React.lazy` | 7.18.5 |
| Build | Vite (Rolldown) | 8.3.8 |
| PWA | vite-plugin-pwa + Workbox | 2.0.0 / 7.4.1 |
| Base locale | idb (IndexedDB `nexus-lab` v3) | 8.0.4 |
| Chimio-informatique | @rdkit/rdkit (MinimalLib), en Web Worker | 2026.9.2 |
| 3D | 3dmol, chargé à la demande | 2.5.5 |
| Polices | Orbitron, Rajdhani, Share Tech Mono — auto-hébergées, **aucun CDN** | 5.3.0 |
| Tests | vitest + happy-dom + fake-indexeddb | 4.1.12 / 21.0.4 / 6.2.8 |

**Décisions d'architecture documentées** : 16 ADR (`docs/ADR/`) couvrent le monorepo, les données hors application, le contrat de moteur, le registre vérifié, les plateformes natives différées, les profils de performance, le visualiseur 3D, la gouvernance CI, RDKit en worker, l'équilibreur, le laboratoire virtuel, Materials Lab, le labo de chimie, la structure connectée, BioLab, et la PWA en sous-chemin.

**Sécurité par conception** : aucun `dangerouslySetInnerHTML` sur des données non contrôlées, validation stricte des imports, garde-fous explicites sur le contenu sensible, CSP documentée (`docs/DEPLOYMENT_CSP.md`), aucune police ni script tiers.

---

## 10. Intégrations

| Intégration | Nature | État |
|---|---|---|
| **Portail Arkanos** | Application publiée sous `/nexus-lab/app/`, avec un lien permanent « ← Site Arkanos » dans la barre haute | ✅ active |
| **Publication automatique** | À chaque étiquette `vX.Y.Z`, la CI vérifie, construit, puis publie dans le dépôt du site et met à jour l'état `assets/data/nexus-lab.json` ; Cloudflare redéploie | ✅ active |
| **Arkanos ONE ID** | Compte commun à l'écosystème ; **synchronisation explicite** des projets, local prioritaire, conflit = copie locale conservée | ✅ active, facultative |
| **Supabase** | Schéma `nexus_lab` **non exposé à PostgREST** ; uniquement des RPC publiques gardées par `identity.has_app_access('nexus_lab')`. Migrations appliquées le 15/11/2026 | ✅ active, facultative |
| **PubChem (NCBI/NLM)** | Recherche de molécules en ligne, **optionnelle**, limite de débit, cache local daté 30 jours, hors ligne strict | ✅ active, facultative |
| **NIST, COD, Shannon, NCBI** | Sources des valeurs expérimentales citées, avec référence et date de consultation | ✅ données |
| **Connecteur IA distant** | Facilité rédactionnelle, **désactivé par défaut**, indisponible hors ligne, clé en mémoire seulement | ⚪ facultative |
| **PWA / installation** | Installable sur mobile et bureau, précache complet, fonctionnement hors ligne | ✅ active |

**Vie privée** : aucun compte obligatoire, aucune donnée envoyée sans action explicite de l'utilisateur, tout est stocké localement, et les données locales sont supprimables depuis les paramètres.

---

## 11. Plateformes

| Plateforme | État |
|---|---|
| **Web (navigateurs modernes)** | ✅ livrée et vérifiée par la CI |
| **PWA installable, hors ligne** | ✅ build de production (précache 107 entrées) |
| **Android (Capacitor), ARMv7** | ⛔ **non livrée** — différée faute d'outillage Android SDK/Rust (ADR-0005) |
| **Windows / Linux (Tauri 2)** | ⛔ **non livrée** — même raison (ADR-0005) |
| **API FastAPI `/api/v1`** | ⛔ **non livrée** — facultative et hors cœur applicatif |

Aucune compatibilité native n'est annoncée sans build réel — c'est une règle explicite du projet.

---

## 12. Limites assumées

Ces limites sont affichées dans l'application, pas dissimulées.

**Chimie (L2)** — entrée `InChI=` non prise en charge ; aucune génération locale de conformère 3D (ETKDG/MMFF absents de RDKit MinimalLib).

**Équilibrage** — vérifie uniquement la conservation des atomes et des charges ; aucune évaluation thermodynamique ou cinétique.

**Labo de chimie (L1)** — modèle à l'équilibre : volumes additifs, activité = concentration, **aucune cinétique temporelle réelle**. L'effet sur organisme est une fonction mathématique bornée.

**Matériaux** — 12 matériaux de référence seulement ; aucune extrapolation macroscopique depuis la maille.

**BioLab (L3)** — modèles pédagogiques abstraits, sans valeur clinique ni réglementaire.

**Assistant** — ne remplace ni RDKit L2, ni Virtual Lab L3, ni BioLab L3 ; exclut tout protocole opératoire et tout diagnostic médical.

**Langue** — anglais non disponible (le mécanisme i18n existe, le dictionnaire `en` est volontairement vide).

**Isotopes et spectroscopie** — non couverts dans cette version.

---

## 13. Vérification sur appareil réel

**Ce qui est vérifié** : typecheck, la suite de tests automatisés (254 cas consignés au CHANGELOG de la 0.11.1), build de production reproductible, CI verte à chaque commit.

**Ce qui n'est pas vérifié** : l'usage sur téléphone et ordinateur réels — installation PWA, comportement hors ligne, gestes 3D et lecteur d'écran. Aucun navigateur n'est disponible dans l'environnement de développement, donc l'audit s'appuie sur le rendu simulé (happy-dom), les tests moteurs et l'inspection du build publié. **Ces points restent à confirmer sur appareil.**

---

## 14. Feuille de route

**Livré** : les six phases (0 à 6) et seize versions, du MVP du 14 novembre 2026 à la 0.11.1 — voir
l'[historique complet](#7-historique-complet--de-010-à-0111).

**En cours** — stabilisation universelle et confort d'usage sur matériel modeste.

**Écarté pour l'instant, en connaissance de cause** : coques natives Android et Windows/Linux (ADR-0005), API facultative, génération de conformères 3D, entrée InChI, traduction anglaise.

---

## 15. En résumé

NEXUS LAB est un laboratoire scientifique **sérieux sur le fond et honnête sur ses limites** : 118 éléments, 30 molécules, 12 matériaux, 8 simulations biologiques, 14 réactions, une paillasse de chimie complète et un assistant pédagogique — le tout **fonctionnant hors ligne**, avec une provenance affichée pour chaque valeur, neuf moteurs de calcul isolés du fil d'affichage, et une documentation qui trace chaque décision d'architecture.

> **Explore Matter. Understand Science.**

---

*Documents de référence dans le dépôt : [`README.md`](README.md), [`CHANGELOG.md`](CHANGELOG.md), [`TECHNICAL_SPEC.md`](TECHNICAL_SPEC.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/SCIENTIFIC_MODELS.md`](docs/SCIENTIFIC_MODELS.md), [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md), [`docs/SECURITY.md`](docs/SECURITY.md), [`docs/ROADMAP.md`](docs/ROADMAP.md), [`docs/ADR/`](docs/ADR/).*
