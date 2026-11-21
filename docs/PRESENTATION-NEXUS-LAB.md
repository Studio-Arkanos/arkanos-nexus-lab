# NEXUS LAB — présentation complète

> *Explore Matter. Understand Science.*
>
> Document de présentation rédigé le **15 novembre 2026**.
> Il décrit la version **0.11.1**, c'est-à-dire **ce qui est réellement déployé** (branche `main`, étiquette `v0.11.1`).
> Les travaux en cours sur une branche non fusionnée ne sont **pas** pris en compte ici.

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

## 7. Historique des versions

Seize versions, chacune livrée avec ses tests, sa documentation et son ADR.

| Version | Date | Apport principal |
|---|---|---|
| **0.1.0** | 2026-11-14 | MVP, Phase 0 + 1 : monorepo, tableau périodique, fiches éléments |
| **0.2.0** | 2026-11-14 | Contrats de calcul, registre de modules, métadonnées obligatoires |
| **0.3.0** | 2026-11-14 | Studio 3D refondu, structures construites à partir de mesures |
| **0.4.0** | 2026-11-15 | **Arkanos ONE ID** : compte commun et synchronisation explicite des projets |
| **0.4.1** | 2026-11-15 | Dépôt GitHub, intégration continue, régularisation des ADR |
| **0.5.0** | 2026-11-15 | **Phase 2 — Molecule Studio** : RDKit.js en Web Worker, éditeur 2D, imports/exports, PubChem optionnel |
| **0.6.0** | 2026-11-15 | **Phase 3 — Reaction Engine & Virtual Lab** : équilibrage BigInt exact, 5 expériences |
| **0.7.0** | 2026-11-15 | **Phase 4 — Materials Lab & BioLab** : 12 matériaux, mailles, atlas cellulaire |
| **0.8.x** | 2026-11-19 | **Phase 5 — NEXUS AI** : assistant local d'abord ; intégration portail Arkanos, publication automatique, correctifs 3D |
| **0.9.0** | 2026-11-21 | **Phase 6 — Labo de chimie** : paillasse virtuelle complète |
| **0.10.0** | 2026-11-22 | Structure connectée, zone de test d'effet, compartiments sanguins, parité des modules |
| **0.11.0** | 2026-11-15 | **BioLab enrichi** : schémas calculés, 4 expériences supplémentaires (4 → 8), atlas approfondi |
| **0.11.1** | 2026-11-15 | **Révision complète** : pH et conductivité corrigés, PWA en sous-chemin, journal supprimable, assistant et exports |

### Détail de la dernière version déployée (0.11.1)

**Exactitude scientifique corrigée :**

- **pH des électrolytes forts** : l'ion spectateur (Cl⁻ de HCl, Na⁺ de NaOH) était compté deux fois. HCl 0,1 mol/L affichait **pH 0,70 au lieu de 1,00** ; NaOH **13,30 au lieu de 13,00**. Corrigé, avec un avertissement explicite si une espèce forte n'a pas d'ion spectateur déclaré — **aucune charge n'est inventée**.
- **Conductivité divisée par 100** : HCl 0,1 mol/L affichait 0,78 mS/cm au lieu de ≈ 42,6 ; NaCl 0,13 au lieu de 12,6. Loi de Kohlrausch désormais en unités SI cohérentes, ions des couples faibles pondérés par leur fraction dissociée.
- **Métrique « Solvant »** qui s'affichait à tort sur un mélange de solutions aqueuses.

**Application publiée :**

- **Service worker hors périmètre** : l'application est publiée sous `/nexus-lab/app/` mais le worker s'enregistrait sur `/sw.js` avec `scope: "/"` — hors ligne inopérant, installation instable, mises à jour jamais détectées. `base` et `scope` suivent maintenant `VITE_BASE`.
- **Comparateur d'éléments** : un lien `aria-disabled` restait cliquable et menait à une page vide. C'est désormais un vrai bouton `disabled`.
- **Journal d'expériences** : les comptes rendus s'accumulaient **sans aucun moyen de les supprimer ni de les rouvrir**. Chaque entrée renvoie maintenant vers son module et dispose d'une suppression accessible.
- **Types MIME des exports** : PDB, CSV et MOL sortaient tous en `application/json`. Ils sortent désormais en `chemical/x-pdb`, `text/csv` et `chemical/x-mdl-molfile`.

**Assistant :**

- N'importe quel mot capitalisé était pris pour une formule chimique : « Photosynthèse » recevait une réponse de masse molaire hors sujet. Corrigé, tout en honorant les intentions explicites.
- Quatre notions du programme ajoutées au glossaire ; copie Markdown avec repli explicite.

**Mobile :** les ancres de téléchargement sont attachées au document (compte rendu Markdown, PNG studio et PNG 3D) pour que Safari/iOS déclenche réellement l'enregistrement.

**Cohérence éditoriale :** BioLab annoncé avec ses 8 simulations (au lieu de 4) partout où il est décrit.

---

## 8. Qualité et vérification

| Contrôle | Résultat sur la version déployée |
|---|---|
| **Typecheck** | aucune erreur dans les **13 paquets** du monorepo |
| **Tests** | **plus de 250 tests automatisés** (31 fichiers), tous passants — 254 consignés au CHANGELOG de la 0.11.1 |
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

**Livré** : phases 0 à 6, plus les extensions 0.10.0, 0.11.0 et la révision 0.11.1.

**En cours** — stabilisation universelle et confort d'usage sur matériel modeste.

**Écarté pour l'instant, en connaissance de cause** : coques natives Android et Windows/Linux (ADR-0005), API facultative, génération de conformères 3D, entrée InChI, traduction anglaise.

---

## 15. En résumé

NEXUS LAB est un laboratoire scientifique **sérieux sur le fond et honnête sur ses limites** : 118 éléments, 30 molécules, 12 matériaux, 8 simulations biologiques, 14 réactions, une paillasse de chimie complète et un assistant pédagogique — le tout **fonctionnant hors ligne**, avec une provenance affichée pour chaque valeur, neuf moteurs de calcul isolés du fil d'affichage, et une documentation qui trace chaque décision d'architecture.

> **Explore Matter. Understand Science.**

---

*Documents de référence dans le dépôt : [`README.md`](README.md), [`CHANGELOG.md`](CHANGELOG.md), [`TECHNICAL_SPEC.md`](TECHNICAL_SPEC.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/SCIENTIFIC_MODELS.md`](docs/SCIENTIFIC_MODELS.md), [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md), [`docs/SECURITY.md`](docs/SECURITY.md), [`docs/ROADMAP.md`](docs/ROADMAP.md), [`docs/ADR/`](docs/ADR/).*
