# DATA_SOURCES — sources, licences et provenance (NEXUS LAB 0.1.0)

## 1. Jeux de données embarqués

| Jeu | Fichier | Identifiant | Récupéré le (UTC) | Entrées |
|---|---|---|---|---|
| Tableau périodique | `scientific-data/periodic-table/elements.json` | `nexus-lab.elements` (schéma 1) | 2026-11-14T14:32:54Z | 118 éléments |
| Bibliothèque moléculaire initiale | `scientific-data/reference-compounds/index.json` + `records/*.json` | `nexus-lab.molecules.initial-library` (schéma 1) | 2026-11-14T14:33:57Z | 30 molécules (28 avec conformère 3D) |

Les deux jeux sont produits par des scripts reproductibles (`pnpm data:elements`, `pnpm data:molecules`, puis `pnpm data:manifests`) qui conservent dans chaque fichier : URL d'API, URL de documentation, date de récupération, licence, notes. Ils ne sont **jamais** modifiés à la main.

### Manifestes de provenance (`scientific-data/manifests/`)

Générés par `scripts/build-manifests.mjs` (`pnpm data:manifests`), versionnés dans git : identifiant et version du jeu (date de récupération), schéma, source, licence, points d'accès et politique de débit PubChem, **transformations appliquées par NEXUS LAB**, état de vérification (`automated-checks` : contrôles automatiques décrits dans le manifeste ; aucune revue scientifique humaine indépendante n'est revendiquée), nombre d'enregistrements, fiches sans conformère 3D, empreintes SHA-256 et tailles de chaque fichier. Le test `apps/web/src/tests/datasets.test.ts` échoue si un fichier de données est modifié sans régénération des manifestes.

## 2. PubChem (NCBI / National Library of Medicine)

- **Service** : PubChem PUG REST — https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest
- **Endpoints utilisés** :
  - `GET /rest/pug/periodictable/JSON` — 17 colonnes (numéro atomique, symbole, nom, masse atomique, couleur CPK, configuration électronique, électronégativité, rayon atomique, énergie d'ionisation, affinité électronique, états d'oxydation, état standard, points de fusion et d'ébullition, masse volumique, famille, année de découverte) ;
  - `GET /rest/pug/compound/cid/{cid}/property/{liste}/JSON` — formule, masse molaire, masse exacte, masse monoisotopique, nom IUPAC, titre, SMILES, SMILES de connectivité, InChI, InChIKey, charge, XLogP, TPSA, donneurs/accepteurs H, liaisons rotatives, atomes lourds ;
  - `GET /rest/pug/compound/cid/{cid}/SDF` (2D) et `…/SDF?record_type=3d` (conformère 3D ; 404 = absent, conservé comme `null`).
- **Politique d'usage** : ≤ 5 requêtes/s et ≤ 400 requêtes/min par utilisateur ; les scripts enchaînent les requêtes séquentiellement avec une pause de 350 ms. Aucune requête PubChem n'est émise par l'application pendant la navigation dans cette version.
- **Licence / conditions** : les données PubChem sont dans le domaine public (travaux du gouvernement des États-Unis) ; PubChem demande une citation. Consignes : https://pubchem.ncbi.nlm.nih.gov/docs/citation-guidelines
- **Citation recommandée** : Kim S, Chen J, Cheng T, et al. *PubChem 2025 update*. Nucleic Acids Res. 2025;53(D1):D1516–D1525. (vérifier la référence de l'année en cours sur la page de citation ci-dessus.)
- **Nature des valeurs** : propriétés élémentaires et descripteurs moléculaires sont repris en statut `database`. Les conformères 3D sont des géométries **calculées** par PubChem. Voir `SCIENTIFIC_MODELS.md`.

## 3. Données produites par NEXUS LAB

| Donnée | Méthode | Statut affiché |
|---|---|---|
| Noms français des éléments | liste curée `scripts/elements-fr.json` (118 entrées) | texte, non scientifique |
| Noms français et catégories des 30 molécules | liste curée dans `scripts/fetch-molecules.mjs` (`LIBRARY`) | texte, catégories indicatives |
| Groupe / période / bloc | convention IUPAC 18 colonnes, calcul déterministe | `computed` |
| Masse molaire recalculée, comptages | `mass-v1`, `formula-v1` | `computed` |
| Couches électroniques, schéma de Bohr | déduits de la configuration PubChem | `illustrative` |

## 4. Références bibliographiques affichées dans l'application

- PubChem — voir §2.
- IUPAC, Commission on Isotopic Abundances and Atomic Weights (CIAAW) — https://www.ciaaw.org/ — référence conceptuelle pour les masses atomiques conventionnelles (les valeurs affichées proviennent de PubChem, pas d'un import direct CIAAW).
- Rego N, Koes D. *3Dmol.js: molecular visualization with WebGL*. Bioinformatics. 2015;31(8):1322–1324. — bibliothèque de rendu 3D utilisée.

## 5. Logiciels tiers embarqués

| Composant | Version | Licence | Source officielle |
|---|---|---|---|
| React / React DOM | 19.3.1 | MIT | https://react.dev |
| React Router | 7.18.5 | MIT | https://reactrouter.com |
| Vite | 8.3.8 | MIT | https://vite.dev |
| vite-plugin-pwa / Workbox | 2.0.0 / 7.x | MIT | https://vite-pwa-org.netlify.app |
| idb | 8.0.4 | ISC | https://github.com/jakearchibald/idb |
| 3Dmol.js | 2.5.5 | BSD-3-Clause | https://3dmol.org |
| Orbitron, Rajdhani, Share Tech Mono (via @fontsource) | 5.3.0 | SIL OFL 1.1 | https://fontsource.org |

Les licences complètes sont présentes dans `node_modules/<paquet>/LICENSE` et seront regroupées dans un fichier `THIRD_PARTY_NOTICES` lors de la première distribution publique.

## 6. Données volontairement absentes

- Aucune donnée de dangerosité, de toxicité, de réglementation, de posologie, ni aucune condition opératoire : hors périmètre et contraire à la politique de sécurité (SECURITY.md).
- Aucune base massive téléchargée : seules les 118 + 30 entrées vérifiées sont embarquées. La recherche PubChem en ligne (avec cache daté) est prévue en phase 2 et restera optionnelle.

## 7. Mise à jour des données

1. Exécuter `pnpm data:elements` et/ou `pnpm data:molecules` (réseau requis), puis `pnpm data:manifests` (manifestes de provenance et empreintes SHA-256 dans `scientific-data/manifests/`).
2. Vérifier le diff des fichiers générés (nouvelles valeurs `null`, changements de nomenclature PubChem comme le renommage `CanonicalSMILES` → `SMILES` observé en 2025).
3. Lancer `pnpm -r test` (les tests vérifient notamment le nombre d'éléments, quelques valeurs de référence, la structure des fiches et la concordance des empreintes des manifestes).
4. Consigner la date de récupération dans CHANGELOG.md.
