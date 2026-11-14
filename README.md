# NEXUS LAB — Arkanos

> *Explore Matter. Understand Science.*

**NEXUS LAB** est le laboratoire scientifique numérique de l'écosystème Arkanos : une application web progressive (PWA), **mobile-first** et **local-first**, en français, pour explorer les éléments chimiques, examiner des molécules et conserver ses recherches dans des projets privés — avec ou sans connexion.

Version actuelle : **0.1.0 — MVP (Phase 1)**. Voir [CHANGELOG.md](CHANGELOG.md) et [ROADMAP.md](ROADMAP.md).

## Ce qui fonctionne dans cette version

| Module | État | Détail |
|---|---|---|
| Tableau périodique | ✅ opérationnel | 118 éléments (données PubChem), grille 18 colonnes + vue liste, recherche nom/symbole/numéro (accents ignorés), filtres famille / état / période / groupe / bloc, comparateur jusqu'à 4 éléments |
| Fiche élément | ✅ opérationnel | Identité, propriétés physiques, atomiques et électroniques, configuration électronique, couches (modèle de Bohr pédagogique), provenance et statut de chaque valeur, « donnée indisponible » quand PubChem n'en fournit pas |
| Bibliothèque moléculaire | ✅ opérationnel | 30 molécules sourcées PubChem, recherche locale (nom, formule, SMILES, InChIKey, CID), catégories, vue 2D (SVG) et 3D (3Dmol.js, WebGL) avec repli 2D automatique, calculateur de masse molaire |
| Projets | ✅ opérationnel | Création, édition avec sauvegarde automatique, ajout d'éléments/molécules, notes, archivage, duplication, export JSON/Markdown, import validé, persistance IndexedDB |
| Bibliothèque / Base de recherche | ✅ opérationnel | Provenance des jeux de données embarqués, références, historique de consultation |
| Paramètres | ✅ opérationnel | Taille du texte, animations réduites, vue par défaut, style 3D, stockage, diagnostic, confidentialité, suppression des données locales |
| PWA / hors ligne | ✅ opérationnel | Installable, précache de l'application et des données (≈ 1,8 Mio), mise à jour sur demande |
| Simulations (réactions, labo virtuel) | 🕒 à venir (phase 2–3) | Page « À venir » sans fonction factice |
| Matériaux, BioLab, Assistant | 🕒 à venir (phases 4–6) | Pages « À venir » sans fonction factice |
| Éditeur moléculaire, import de fichiers, recherche PubChem en ligne | 🕒 à venir (phase 2) | Analyseur SDF V2000 et validateur structurel déjà présents côté moteur ; SMILES/InChI renvoient « non pris en charge » |
| Langue anglaise | ⛔ non disponible | Mécanisme i18n en place, dictionnaire `en` volontairement vide |

Principe directeur : **aucune fonctionnalité fictive**. Chaque valeur scientifique affichée porte un statut (`mesuré`, `base de données`, `calculé`, `illustratif`, `inconnu`), sa source et sa date de récupération. Voir [SCIENTIFIC_MODELS.md](SCIENTIFIC_MODELS.md) et [DATA_SOURCES.md](DATA_SOURCES.md).

## Prérequis

- **Node.js ≥ 20.19** (testé avec 20.20.2) et **npm ≥ 10**.
- Un navigateur récent (Chrome/Edge ≥ 110, Firefox ≥ 115, Safari ≥ 16.4). La 3D nécessite WebGL ; sans WebGL, la vue 2D s'affiche automatiquement.
- Optionnel, pour régénérer les icônes : Python 3 + Pillow.
- Optionnel, pour régénérer les données : accès réseau à `pubchem.ncbi.nlm.nih.gov`.

## Installation

```bash
git clone <votre-dépôt> nexus-lab
cd nexus-lab
npm install
```

## Lancement

```bash
npm run dev            # serveur de développement — http://localhost:5173 (écoute sur 0.0.0.0)
```

Production :

```bash
npm run build          # vérification TypeScript + bundle Vite + service worker (dist/)
npm run preview        # sert dist/ — http://localhost:4173
```

Le service worker (et donc l'installation PWA / le mode hors ligne) n'est actif qu'en **build de production** (`npm run build` puis `npm run preview` ou tout serveur statique servant `dist/` en HTTPS ou sur `localhost`).

## Tests et vérifications

```bash
npm run typecheck      # tsc --noEmit (mode strict)
npm test               # vitest : moteurs scientifiques, stockage, rendu des pages (happy-dom)
```

État au 2026-11-14 : `typecheck` sans erreur ; **62 tests, 7 fichiers, tous passants** ; `build` réussi (83 entrées précachées, 1 758 Kio).

## Régénération des données

```bash
npm run data:elements   # PubChem periodictable → src/data/elements.json
npm run data:molecules  # PubChem PUG REST → src/data/molecules/{index.json,records/*.json}
python3 scripts/make-icons.py   # icônes PNG à partir du logo
```

Les scripts respectent la politique d'usage de PubChem (requêtes séquentielles espacées) et n'inventent jamais de valeur : une cellule vide devient `null`, un conformère 3D absent reste `null`.

## Structure du dépôt

```
nexus-lab/
├── index.html                  # coquille HTML (lang="fr", méta PWA, écran de démarrage inline)
├── package.json
├── tsconfig.json  vite.config.ts  vitest.config.ts
├── public/                     # favicon.svg, icons/ (192, 512, 512 maskable, apple-touch)
├── scripts/                    # fetch-elements.mjs, fetch-molecules.mjs, elements-fr.json, make-icons.py
├── src/
│   ├── app/                    # App, routes (lazy), AppShell (navigation), PWA, préférences, ErrorBoundary
│   ├── components/             # Icon (SVG inline), ui (Panel, Badge, StatusBadge, Notice, Prop, dialogs, toasts…)
│   ├── data/                   # elements.json (118), molecules/index.json + records/ (30)
│   ├── features/
│   │   ├── atoms/              # tableau périodique, fiche élément, comparateur, modèle de Bohr
│   │   ├── molecules/          # bibliothèque, fiche, Viewer2D (SVG), Viewer3D (3Dmol.js), masse molaire
│   │   ├── projects/           # liste, fiche projet, bouton « ajouter au projet »
│   │   ├── library/  home/  settings/  placeholders/
│   ├── i18n/                   # fr.ts (dictionnaire), index.ts (useDict, formats)
│   ├── scientific/             # types, formula, mass, sdf, electrons, repositories, parser, validator, calculator
│   ├── services/               # network (en ligne / WebGL)
│   ├── storage/                # IndexedDB (idb) : projets, historique, préférences
│   ├── styles/                 # tokens.css (palette Arkanos), base.css
│   └── tests/                  # setup, doublures, tests de rendu
├── ARCHITECTURE.md  SCIENTIFIC_MODELS.md  DATA_SOURCES.md  SECURITY.md  ROADMAP.md  CHANGELOG.md
└── LICENSE (MIT)
```

## Confidentialité et sécurité

Aucun compte, aucun suivi, aucun backend : les projets restent dans le navigateur (IndexedDB). Les seules connexions sortantes possibles sont les liens « Voir sur PubChem » ouverts volontairement par l'utilisateur. Détails : [SECURITY.md](SECURITY.md).

NEXUS LAB est un outil pédagogique et exploratoire : il ne fournit ni protocole, ni quantité, ni condition opératoire, ni conseil médical.

## Licence

Code : MIT © 2026 Studio-Arkanos. Données : PubChem (NCBI/NLM), domaine public avec citation demandée — voir [DATA_SOURCES.md](DATA_SOURCES.md). Dépendances tierces : voir [ARCHITECTURE.md](ARCHITECTURE.md#dépendances).
