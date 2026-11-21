# NEXUS LAB — Arkanos

> *Explore Matter. Understand Science.*

**NEXUS LAB** est le laboratoire scientifique numérique de l'écosystème Arkanos : une application web progressive (PWA), **mobile-first** et **local-first**, en français, pour explorer les éléments chimiques, examiner des molécules et conserver ses recherches dans des projets privés — avec ou sans connexion.

Version actuelle : **0.12 — palier 4 de la mise à jour majeure : premier domaine physique livré (mécanique classique), avec deux briques transversales réutilisables — cohérence dimensionnelle (`dimension-v1`) et propagation des incertitudes au premier ordre (`uncertainty-v1`). Trois expériences résolues analytiquement (chute libre, tir balistique, pendule simple), un convertisseur d'unités vérifié dimensionnellement, et la page `/physique`. S'y ajoutent les correctifs 0.11.2 (profil de performance honoré, flou des barres, animations arrêtées, vue 2D des structures) et 0.11.1 (pH et conductivité, service worker PWA, journal d'expériences)**. Voir [CHANGELOG.md](CHANGELOG.md), [docs/ROADMAP.md](docs/ROADMAP.md) et [TECHNICAL_SPEC.md](TECHNICAL_SPEC.md).

## Ce qui fonctionne dans cette version

| Module | État | Détail |
|---|---|---|
| Tableau périodique | ✅ opérationnel | 118 éléments (données PubChem), grille 18 colonnes ou liste (vue « Automatique » : liste sur téléphone), recherche nom/symbole/numéro (accents ignorés), filtres famille / état / période / groupe / bloc, comparateur jusqu'à 4 éléments |
| Fiche élément | ✅ opérationnel | Identité, propriétés physiques, atomiques et électroniques, configuration électronique, couches (modèle de Bohr pédagogique), provenance et statut de chaque valeur, « donnée indisponible » quand PubChem n'en fournit pas |
| Bibliothèque moléculaire & Fiches | ✅ opérationnel | 30 molécules sourcées PubChem, recherche locale, catégories, composition massique (`mass-composition-v1`), **stéréochimie CIP (R/S, E/Z)** calculée localement par `rdkit-js`, vue 2D (SVG) et **Studio 3D** (3Dmol.js, WebGL) : 30/30 structures en 3D (28 conformères PubChem + H₂ et NaCl construits à partir de mesures NIST/COD), mesures distances/angles, plein écran, export PNG ; sans WebGL : 2D avec explication et bouton « Réessayer » |
| **Molecule Studio** (`/molecules/atelier`) | ✅ opérationnel | **Éditeur 2D interactif** (atomes, 118 éléments, liaisons simple/double/triple/aromatique, charges, annuler/rétablir, CoordGen 2D), **moteur `rdkit-js 1.0.0` (L2) en Web Worker** avec `AbortSignal` (validation chimique, masse exacte, descripteurs 2D, CIP R/S & E/Z, rendu SVG sombre), import SMILES / MOL / SDF (V2000 & V3000), **exports `.mol`, `.svg`, `.png`**, sauvegarde en projet, et **recherche PubChem en ligne optionnelle** avec cache local daté (IndexedDB `v3`) |
| **Simulations — Reaction Engine & Virtual Lab** (`/simulations`) | ✅ opérationnel | **Équilibreur matriciel exact (`equation-balancer 1.0.0`, BigInt RREF)** en Web Worker (atomes + charge totale, bilan de masse stœchiométrique, calculateur `ξ`, 14 réactions pédagogiques sûres, garde-fou sécurité par conception, distinction mathématique ≠ faisabilité) + **Laboratoire Virtuel (`virtual-lab 1.0.0`)** : 5 expériences déterministes (masse volumique, dilution abstraite, pH modèle 25 °C, changement d'état de l'eau, conservation de la masse), schémas SVG, graphiques XY, journal local et **exports CSV/JSON** |
| **Materials Lab** (`/materiaux`) | ✅ opérationnel | **12 matériaux sourcés** (métaux, semi-conducteur, céramiques, polymères, composite) avec conditions, sources et refus des propriétés non définies ; comparateur côte à côte (jusqu'à 3 matériaux) ; **solveur cristallographique `crystal-lattice-solver 1.0.0` (L2)** en Web Worker (`sc`, `bcc`, `fcc`, `diamond`, `hcp`, `rocksalt`) avec rendu 3D / repli 2D, export `.mol`/JSON et aucune extrapolation macroscopique |
| **BioLab** (`/biolab`) | ✅ opérationnel | **Atlas cellulaire interactif enrichi** (eucaryote animale, végétale, procaryote) : 9 compartiments par cellule avec secteur, taille réelle, fonctions et partenaires, **parcours guidé** et **comparaison de deux cellules** ; **double hélice B-ADN canonique** (3D/2D + export `.pdb`) ; liens vers 5 biomolécules PubChem ; **8 simulations éducatives abstraites (`biolab-simulator 1.1.0`, L3)** en Web Worker (Michaelis-Menten, osmose van 't Hoff, code génétique 64 codons, bilan respiratoire, **photosynthèse avec facteur limitant, mitose 2ⁿ, dialyse à deux compartiments, potentiel d'action tout-ou-rien**) — chacune accompagnée d'un **schéma animé calculé par le moteur (`bio-scene-v2`)** parcourable au curseur, d'une fiche de transparence systématique et d'un garde-fou strict anti-clinique / anti-protocole |
| **Labo de chimie** (`/labo`) | ✅ opérationnel | **Paillasse virtuelle complète (`wetlab-simulator 1.0.0`, L1)** : 5 verreries, 7 instruments (pH-mètre, conductimètre, thermomètre, burette, pipette, agitateur, plaque chauffante), **22 espèces** versables, **équilibre acido-basique exact** (électroneutralité par bissection), **3 indicateurs colorés** avec virage calculé, **titrage pH-métrique** avec courbe et équivalence interpolée, précipitation Cu(OH)₂, oxydoréduction Fe/Cu²⁺ avec schéma de transfert d'électrons, dégagement de CO₂, **estérification d'équilibre (K ≈ 4)**, dissolution et conductivité ; **atelier de molécules** (assemblage parmi les 118 éléments, formule de Hill, masse molaire, composition, RDBE, familles fonctionnelles, schéma animé, export **MOL V2000**, envoi vers Molecule Studio) ; **effets sur 4 organismes modèles** (fonction bornée, aucune donnée de toxicité) ; **animations déterministes** de la verrerie et **7 protocoles pédagogiques** chargeables, exports CSV/JSON et journal |
| **Assistant scientifique — NEXUS AI** (`/assistant`) | ✅ opérationnel | **Assistant pédagogique local-d'abord (`nexus-assistant 1.0.0`, L1)** : garde-fou sécurité unifié, délégation des calculs aux moteurs déterministes (`nexus-mass`, `equation-balancer`), consultation sourcée des jeux embarqués, **glossaire multi-niveaux** (Découverte / Lycée / Supérieur), **entraînement sourcé (quiz)**, **générateur de compte rendu `.md`** (export & création de projet), et connecteur IA distant facultatif (désactivé par défaut) |
| Calculateur de masse molaire | ✅ opérationnel | Moteur `nexus-mass 1.1.0` (niveau L1) : masse molaire + **pourcentage massique (%)** par élément, méthode, unités, hypothèses, limites, avertissements, empreinte SHA-256 de l'entrée |
| Projets | ✅ opérationnel | Création, édition avec sauvegarde automatique, ajout d'éléments/molécules, notes (y compris depuis Molecule Studio), archivage, duplication, export JSON/Markdown, import validé, persistance IndexedDB v3 ; synchronisation optionnelle via **Arkanos ONE ID** (explicite, local prioritaire) |
| Bibliothèque / Base de recherche | ✅ opérationnel | Provenance des jeux de données embarqués (118 éléments, 30 molécules, 12 matériaux, modèles BioLab, base pédagogique NEXUS AI), références, historique de consultation |
| Paramètres | ✅ opérationnel | Taille du texte, animations réduites, vue par défaut, style 3D, **profil de performance** (Automatique / Essentiel / Standard / Avancé), **9 modules actifs** et **9 moteurs opérationnels** vérifiés à l'exécution (`nexus-mass`, `nexus-structure-check`, `rdkit-js`, `equation-balancer`, `virtual-lab`, `wetlab-simulator`, `crystal-lattice-solver`, `biolab-simulator`, `nexus-assistant`), stockage, diagnostic, confidentialité, suppression des données locales |
| PWA / hors ligne | ✅ build de production | Installable, précache de l'application, des données, des Web Workers et de `RDKit_minimal.wasm` (107 entrées ≈ 9,51 Mio) — à vérifier dans un navigateur réel (§6) |
| Limites chimiques explicites (L2) | ⚠️ non pris en charge | Entrée `InChI=...` (RDKit MinimalLib ne parse pas InChI ; sortie InChI/InChIKey fournie) et génération locale de conformères 3D (ETKDG/MMFF absents de MinimalLib) |
| Android (Capacitor), Windows/Linux (Tauri 2) | ⛔ non construits | Aucun build ni test sur appareil réalisé — voir [docs/ADR/0005](docs/ADR/0005-plateformes-natives-non-construites.md) |
| Langue anglaise | ⛔ non disponible | Mécanisme i18n en place, dictionnaire `en` volontairement vide |

Principe directeur : **aucune fonctionnalité fictive**. Chaque valeur scientifique affichée porte un statut (`mesuré`, `base de données`, `calculé`, `illustratif`, `inconnu`), sa source et sa date de récupération ; chaque résultat de calcul porte les métadonnées de son moteur. Voir [docs/SCIENTIFIC_MODELS.md](docs/SCIENTIFIC_MODELS.md) et [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).

## 1. Prérequis

- **Node.js ≥ 20.19** (testé avec 20.20.2) et **pnpm 10** (épinglé : `pnpm@10.34.9` via corepack).
- Un navigateur récent (Chrome/Edge ≥ 110, Firefox ≥ 115, Safari ≥ 16.4). La 3D nécessite WebGL ; sans WebGL, la vue 2D s'affiche avec la raison et un bouton « Réessayer » (jamais de verrou définitif).
- Optionnel, pour régénérer les icônes : Python 3 + Pillow. Pour régénérer les données : accès réseau à `pubchem.ncbi.nlm.nih.gov`.

## 2. Installation

```bash
git clone https://github.com/Studio-Arkanos/arkanos-nexus-lab.git nexus-lab
cd nexus-lab
corepack enable            # installe le pnpm épinglé ; sans droits système :
#   corepack enable --install-directory ~/.local/bin && export PATH=~/.local/bin:$PATH
pnpm -v                    # 10.34.9
pnpm install --frozen-lockfile
```

## 3. Lancement

```bash
pnpm dev                   # serveur de développement — http://localhost:5173 (écoute sur 0.0.0.0)
```

Production :

```bash
pnpm build                 # vérification TypeScript + bundle Vite + service worker → apps/web/dist/
pnpm preview               # sert apps/web/dist/ — http://localhost:4173
```

Le service worker (installation PWA, mode hors ligne) n'est actif qu'en **build de production**.

## 4. Tests et vérifications

```bash
pnpm -r typecheck          # tsc --noEmit (strict) dans chaque paquet
pnpm -r test               # vitest : paquets partagés (56) + application web (132)
pnpm build
```

État au 2026-11-15 (0.12) : `typecheck` sans erreur dans les 14 paquets ; **373 tests, 36 fichiers, tous passants** ; `build` réussi (Vite 8.3.8, `PWA v2.0.0`, 109 entrées précachées dont `phase4.worker`, `reaction.worker`, `rdkit.worker` et `RDKit_minimal.wasm`). Workflows CI et publication automatique dans [.github/workflows/ci.yml](.github/workflows/ci.yml) et [.github/workflows/nexus-publish.yml](.github/workflows/nexus-publish.yml), guide de déploiement et CSP dans [docs/DEPLOYMENT_CSP.md](docs/DEPLOYMENT_CSP.md).

## 5. Données scientifiques

```bash
pnpm data:elements         # PubChem periodictable → scientific-data/periodic-table/elements.json
pnpm data:molecules        # PubChem PUG REST → scientific-data/reference-compounds/{index.json,records/*.json}
pnpm data:structures       # géométries expérimentales (NIST, COD, Shannon) → bloc geometry + structures 3D construites de H₂ et NaCl (schéma 2)
pnpm data:manifests        # → scientific-data/manifests/*.json (provenance, versions, SHA-256) — obligatoire après toute mise à jour
pnpm icons                 # icônes PNG à partir du logo (Python + Pillow)
```

Ordre obligatoire : `data:molecules` → `data:structures` → `data:manifests`. Les scripts respectent la politique d'usage de PubChem (requêtes séquentielles, ≤ 5/s, à la construction uniquement) et n'inventent jamais de valeur : une cellule vide devient `null`, un conformère 3D absent reste `null` — seules H₂ et NaCl reçoivent une structure **construite** à partir de mesures publiées, identifiée comme telle (`sdf3dOrigin`). Un test échoue si un fichier de données change sans régénération des manifestes.

## 6. Vérifications manuelles (non réalisables en environnement sans navigateur)

1. `pnpm build && pnpm preview`, ouvrir `http://localhost:4173` dans Chrome/Edge.
2. Installer l'application (icône d'installation), puis couper le réseau : l'accueil, `/elements/8` et `/molecules/eau` doivent s'afficher.
3. Ouvrir `/molecules/aspirine` (3D automatique hors profil Essentiel) : survoler un atome, cliquer deux atomes (distance) puis un troisième (angle), tester « Étiquettes », « Rotation auto », « Orthographique », plein écran, export PNG ; ouvrir `/molecules/dihydrogene` et `/molecules/chlorure-de-sodium` (structures construites, bloc « Géométrie expérimentale ») ; sur un appareil sans WebGL, vérifier le message, la vue 2D et « Réessayer ».
4. Paramètres → Performance : vérifier le profil recommandé et les capacités détectées ; forcer « Essentiel ».
5. Clavier seul : parcourir le tableau périodique, ouvrir une fiche, ajouter à un projet.

## 7. Structure du dépôt

```
nexus-lab/
├── .github/workflows/        # intégration continue (ci.yml : Node 20, pnpm 10.34.9)
├── apps/web/                 # application Web + PWA (@nexus-lab/web)
├── packages/domain/          # types partagés (@nexus-lab/domain)
├── packages/one-id-client/   # client Arkanos ONE ID sans dépendance (@nexus-lab/one-id-client)
├── packages/simulation-contracts/   # niveaux L0–L4, métadonnées, ScientificEngine, registre
├── packages/chemistry/       # formule, masse & composition %, électrons, SDF V2000 (parse/serialize), géométrie 3D, couleurs
├── packages/data-sources/    # contrat ScientificDataProvider, PubChemDataProvider (quota & cache daté)
├── packages/molecular-engine/# rdkit-js 1.0.0 (L2), nexus-mass 1.1.0, nexus-structure-check, exécuteur Worker
├── packages/reaction-engine/ # safety guard, equation-balancer 1.0.0 (BigInt), catalogue pédagogique, virtual-lab 1.0.0
├── packages/materials-engine/# 12 matériaux sourcés, crystal-lattice-solver 1.0.0 (L2, mailles 3D SDF V2000)
├── packages/biolab-engine/   # safety guard, atlas cellulaire, B-ADN canonique, biolab-simulator 1.0.0 (L3)
├── packages/wetlab-engine/   # labo de chimie virtuel : verrerie, équilibres acido-basiques, molécules, organismes modèles
├── packages/assistant-engine/# safety guard unifié, nexus-assistant 1.0.0 (L1), glossaire multi-niveaux, quiz, trame compte rendu
├── packages/physics-engine/  # dimension-v1 (dimensions SI), uncertainty-v1 (GUM), physics-mechanics 1.0.0 (L1)
├── packages/test-fixtures/   # jeux de référence sourcés PubChem / NIST / COD
├── scientific-data/          # jeux de données versionnés + manifests/
├── scripts/                  # récupération PubChem, géométries expérimentales + structures construites, manifestes, icônes
├── supabase/                 # migrations et rollbacks SQL nexus_lab_* (déjà appliquées en production)
├── docs/                     # ARCHITECTURE, SCIENTIFIC_MODELS, DATA_SOURCES, SECURITY, DEPLOYMENT_CSP, ROADMAP, ADR/
├── TECHNICAL_SPEC.md  CONTRIBUTING.md  CHANGELOG.md  LICENSE (MIT)
```

Détails : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Les dossiers de la cible du cahier des charges qui n'existent pas encore (`apps/android`, `apps/desktop`, `apps/api`, `packages/ui`, …) sont listés avec leur date d'extraction prévue dans ARCHITECTURE §6 — ils ne sont pas créés vides.

## 8. Confidentialité et sécurité

L'application est **local-first** et **privée par défaut** : sans compte et sans configuration (`apps/web/.env.example`), aucun compte ni backend n'est requis et les projets comme le cache PubChem restent dans le navigateur (IndexedDB v3). Lorsqu'elle est configurée et activée manuellement dans Paramètres (« Compte Arkanos ONE ID »), la synchronisation reste strictement explicite (la copie locale gagne toujours en cas de conflit). La recherche PubChem en ligne dans Molecule Studio ne s'exécute que sur clic explicite et respecte strictement le mode hors ligne (cache local daté uniquement). Détails : [docs/SECURITY.md](docs/SECURITY.md) et [docs/DEPLOYMENT_CSP.md](docs/DEPLOYMENT_CSP.md).

NEXUS LAB est un outil pédagogique et exploratoire : il ne fournit ni protocole, ni quantité, ni condition opératoire, ni conseil médical.

## 9. Licence

Code : MIT © 2026 Studio-Arkanos. Données : PubChem (NCBI/NLM), domaine public avec citation demandée — voir [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md). Dépendances tierces et licences : [TECHNICAL_SPEC.md](TECHNICAL_SPEC.md#2-pile-technique-versions-verrouillées-dans-pnpm-lockyaml).
