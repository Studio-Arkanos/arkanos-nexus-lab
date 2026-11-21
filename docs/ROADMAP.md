# ROADMAP — NEXUS LAB

Les phases suivent le **cahier des charges technique v1.0 (§16)**, qui précise le prompt maître. Une fonction n'est déclarée « livrée » que lorsqu'elle est opérationnelle, testée et documentée. Priorités : P0 = socle local, tableau périodique, stockage, PWA ; P1 = Molecule Studio ; P2 = réactions, labo virtuel, matériaux, BioLab ; P3 = assistant, API, services distants. Aucune fonction P2/P3 ne retarde un P0 stable.

## Phase 0 — Audit et fondations ✅ (2026-11-14)

- Audit environnement (Node 20.20.2, npm 10.8.2, Debian 13, 2 vCPU / ~2 Go, réseau PubChem OK), audit du dépôt (projet vierge, extrait de la charte visuelle ARKANOS.SYS).
- Choix et vérification des dépendances (versions, licences, compatibilité Node 20), configuration Vite 8 + TypeScript strict + Vitest + PWA.
- Scripts de données reproductibles, design tokens, i18n, types scientifiques, couche de stockage.

## Phase 1 — MVP ✅ livré en 0.1.0 (ce dépôt)

Critères d'acceptation (§20 du prompt maître) — état réel :

| Critère | État | Preuve |
|---|---|---|
| Ouverture sur téléphone et ordinateur | ⚠️ à confirmer manuellement | mise en page responsive (barre inférieure < 900 px, latérale au-delà) ; non testée sur appareil physique dans cet environnement (aucun navigateur disponible) |
| Adaptation aux tailles d'écran | ✅ code | grilles fluides, tableau périodique défilable horizontalement, vue liste mobile |
| PWA installable | ⚠️ à confirmer manuellement | manifest + icônes + service worker générés au build (`dist/sw.js`, `manifest.webmanifest`) ; installation à vérifier dans Chrome/Edge/Safari |
| 118 éléments affichés | ✅ testé | `pages.smoke.test.tsx` : 118 `gridcell` |
| Recherche par nom et symbole | ✅ testé | `elements.test.ts` |
| Fiche élémentaire sourcée | ✅ testé | source PubChem + date + statut par propriété |
| Données indisponibles signalées | ✅ testé | `null` → « Donnée indisponible » |
| Sélection d'une molécule de la bibliothèque | ✅ testé | 30 molécules, recherche locale |
| Visualisation sans fausse représentation | ✅ | 2D depuis coordonnées PubChem, 3D marquée « conformère calculé » |
| Vue de secours sans 3D | ✅ testé | repli 2D sans WebGL (happy-dom) et sans conformère (NaCl) |
| Création et sauvegarde d'un projet local | ✅ testé | `projects.test.ts`, test de rendu |
| Projets accessibles après rechargement | ✅ (IndexedDB) | persistance testée avec fake-indexeddb ; à confirmer en navigateur réel |
| Fonctions en cache disponibles hors ligne | ⚠️ à confirmer manuellement | précache Workbox de 83 entrées ; test hors ligne à faire en navigateur |
| Erreurs réseau / données gérées | ✅ | pages d'erreur explicites, `Result` partout, ErrorBoundary |
| Boutons avec action réelle ou désactivés | ✅ testé | pages « À venir » sans bouton ; « Construire une molécule » marqué À venir |
| Tests principaux passants | ✅ | 62 tests / 7 fichiers |
| Limites scientifiques documentées | ✅ | SCIENTIFIC_MODELS.md |
| Aucune procédure dangereuse | ✅ | SECURITY.md, liste fermée de molécules |

Reste à faire pour clore formellement la phase 1 : vérification manuelle sur un téléphone et un ordinateur (installation, hors ligne, gestes 3D, lecteur d'écran) — voir CHANGELOG « Non vérifié ».

## Consolidation 0.2.0 — alignement sur le cahier des charges ✅ (2026-11-14)

- Monorepo pnpm (`apps/web`, `packages/domain`, `packages/simulation-contracts`, `scientific-data/`, `docs/ADR/`) — ADR-0001, ADR-0002.
- Contrat `ScientificEngine` + métadonnées obligatoires ; moteurs `nexus-mass` et `nexus-structure-check` ; moteurs prévus déclarés indisponibles — ADR-0003.
- Registre de modules à statut vérifié ; profils de performance ; manifestes de données avec SHA-256 — ADR-0004, ADR-0006.
- Documentation : `TECHNICAL_SPEC.md`, `CONTRIBUTING.md`, 6 ADR.
- **Non fait, volontairement** : `apps/android`, `apps/desktop`, `apps/api` et les paquets sans contenu réel (ADR-0001, ADR-0005).

## 0.3.0 — Studio 3D ✅ (2026-11-14)

- Visualiseur 3D refondu (adaptateur `engine3dmol.ts`, repli 2D expliqué et réversible, survol, mesures, étiquettes, rotation automatique, projection, plein écran, export PNG, clavier, cadrage déterministe) — ADR-0007.
- Schéma 2 des fiches : `sdf3dOrigin`, bloc `geometry` ; H₂ et NaCl construits à partir de mesures NIST / COD ; palette partagée 2D/3D ; 103 tests.
- **Non fait, volontairement** : génération de conformères locale (OpenChemLib évalué puis retiré), surfaces/orbitales, recherche PubChem en ligne (toujours désactivée).

## Phase 2 — Molecule Studio ✅ livré en 0.5.0 (2026-11-15)

- ✅ **Architecture et extraction de paquets** : `@nexus-lab/chemistry`, `@nexus-lab/test-fixtures`, `@nexus-lab/data-sources`, `@nexus-lab/molecular-engine`, avec exécution asynchrone de **RDKit.js (`@rdkit/rdkit@2026.9.2`, BSD-3)** en **Web Worker** (`rdkit.worker.ts`) et prise en charge de `AbortSignal` (`pending / running / cancelled`), sans chargement JS RDKit sur le fil principal navigateur.
- ✅ **Moteur `rdkit-js 1.0.0` (niveau L2)** : parsing SMILES et MOL/SDF (V2000 et V3000), validation chimique (valence, aromaticité, journaux RDKit), génération/alignement de coordonnées 2D (CoordGen), descripteurs 2D (TPSA, CLogP, HBD/HBA, rotatives, cycles, fraction sp³), stéréochimie CIP `(R)/(S)` et `(E)/(Z)`, masse exacte monoisotopique (`CalcExactMolWt`) et rendu vectoriel SVG adapté au thème sombre ; entrée `InChI=...` et conformères 3D ETKDG explicitement marqués `unsupported: true`.
- ✅ **Éditeur moléculaire interactif (`/molecules/atelier`)** : ajout/édition d'atomes (10 éléments rapides + sélecteur des 118 éléments), liaisons (simple/double/triple/aromatique), charges formelles, sélection/déplacement, gomme, annuler/rétablir, modèles de départ et validation continue en arrière-plan.
- ✅ **Imports / Exports & Projets** : import fichier ou texte SMILES / MOL / SDF (≤ 2 Mio, validation stricte) ; exports `.mol` (V2000), `.svg` et `.png` ; enregistrement de la fiche et du MOL V2000 dans les notes d'un projet local.
- ✅ **Recherche PubChem en ligne optionnelle (`PubChemDataProvider`)** : recherche manuelle par nom ou CID, limite de débit (≥ 250 ms), cache local daté 30 jours dans IndexedDB `v3` (`pubchemCache`), mode hors ligne strict.
- ✅ **Composition massique (`mass-composition-v1`, `nexus-mass 1.1.0`)** dans le calculateur, les fiches molécules et Molecule Studio ; stéréochimie CIP L2 affichée dans les fiches molécules.
- ✅ **Guide de déploiement & CSP (`docs/DEPLOYMENT_CSP.md`)**, ADR-0009, **141 tests passants** (`typecheck` 8/8, PWA 90 entrées dont `RDKit_minimal.wasm` pré-caché).
- **Non fait, volontairement** : génération locale de conformères 3D (absente de RDKit MinimalLib) et parsing `InChI=...` en entrée ; vérification visuelle en navigateur réel sur téléphone et ordinateur (même procédure §6 du README).

## Phase 3 — Reaction Engine et Virtual Lab ✅ livré en 0.6.0 (2026-11-15)

- ✅ **Paquet `@nexus-lab/reaction-engine`** (`packages/reaction-engine/`, 7 tests) et isolation Web Worker (`reaction.worker.ts` + `reactionWorkerClient.ts`).
- ✅ **Garde-fou sécurité par conception (`safety.ts`)** : blocage explicite des termes opératoires et substances dangereuses/réglementées avant tout calcul.
- ✅ **Moteur `equation-balancer 1.0.0` (niveau L1)** : résolution exacte par élimination de Gauss-Jordan rationnelle (`BigInt`), conservation des atomes et de la charge électrique globale, masses molaires stœchiométriques (118 éléments), explication étape par étape, calculateur stœchiométrique théorique (`ξ`), catalogue pédagogique de 14 réactions sûres, et distinction explicite « équation équilibrée ≠ réaction observée / faisabilité thermodynamique ».
- ✅ **Moteur `virtual-lab 1.0.0` (niveaux L1/L3)** : 5 expériences numériques sûres et prédéfinies (masse volumique, dilution abstraite, pH modèle à 25 °C, changement d'état isobare de l'eau, conservation de la masse en système fermé vs ouvert), instruments SVG interactifs, graphiques XY, tableaux reproductibles, journal local des comptes rendus (`labReportsStore`) et exports **CSV** / **JSON**.
- ✅ **`SimulationsPage` (`/simulations`)** promu module `available` (`1.0.0`) ; ADR-0010, `TECHNICAL_SPEC.md` mis à jour vers `0.6.0`, **151 tests passants** (`typecheck` 9/9, PWA 94 entrées dont `reaction.worker`).
- **Non fait, volontairement** : évaluation thermodynamique (`ΔG°`, constantes d'équilibre) et cinétique ; vérifications manuelles en navigateur réel (procédure §6 du README).

## Phase 4 — Materials Lab et BioLab ✅ livré en 0.7.0 (2026-11-15) · coques natives différées

- ✅ **Materials Lab (`/materiaux`, `@nexus-lab/materials-engine`)** : référentiel sourcé de 12 matériaux (métaux, semi-conducteur, céramiques, polymères, composite) avec unités, conditions de mesure et refus des propriétés non définies ; comparateur côte à côte ; solveur cristallographique **`crystal-lattice-solver 1.0.0` (`L2`)** en Web Worker (`sc`, `bcc`, `fcc`, `diamond`, `hcp`, `rocksalt`, rendu 3D / repli 2D, export `.mol`/JSON) sans jamais extrapoler de propriété macroscopique depuis la maille seule.
- ✅ **BioLab (`/biolab`, `@nexus-lab/biolab-engine`)** : garde-fou sécurité actif (`safety.ts`), atlas de 3 archétypes cellulaires schématiques avec fiche de transparence normalisée (`BioModelDisclosure`), double hélice B-ADN canonique (3D/2D + `.pdb`), liens vers 5 biomolécules PubChem vérifiées, et moteur **`biolab-simulator 1.0.0` (`L3`)** en Web Worker (Michaelis-Menten, osmose van 't Hoff, code génétique 64 codons, bilan respiratoire scolaire, export CSV).
- ✅ **Tests & PWA** : **164 tests passants** (`typecheck` 11/11, PWA 100 entrées précachées dont `phase4.worker`).
- ⏸ **Coques Android (Capacitor) et bureau (Tauri 2) non construites (ADR-0005)** : reportées hors de cette version faute d'outillage natif (`cargo`, `rustc`, `sdkmanager`, `ANDROID_HOME` absents de l'environnement de build) ; `packages/storage` et `packages/ui` seront extraits au moment du portage effectif.

## Phase 5 — NEXUS AI ✅ livré en 0.8.0 (2026-11-15) · services distants optionnels

- ✅ **NEXUS AI (`/assistant`, `@nexus-lab/assistant-engine`, `nexus-assistant 1.0.0`)** : assistant pédagogique local-d'abord fonctionnant 100 % hors ligne (garde-fou sécurité unifié, délégation déterministe vers `nexus-mass` et `equation-balancer`, interrogation des 118 éléments / 30 molécules / 12 matériaux / 14 réactions / BioLab, glossaire à 3 niveaux, aveu `out-of-scope` sans invention, banque de quiz sourcée, générateur de compte rendu `.md` exportable ou convertible en projet).
- ✅ **Connecteur IA rédactionnel distant facultatif** : désactivé par défaut, indisponible hors ligne, à clé API conservée uniquement en mémoire de session.
- ✅ **Tests & PWA** : **175 tests passants** (`typecheck` 12/12, PWA 103 entrées précachées).
- ⏸ **API FastAPI `/api/v1` & locale anglaise (`en`)** : facultatives et reportées hors cœur client local (synchronisation déjà assurée par Arkanos ONE ID).

## Phase 6 — Labo de chimie virtuel ✅ livré en 0.9.0 (2026-11-21) · stabilisation universelle en cours

- ✅ **Labo de chimie (`/labo`, `@nexus-lab/wetlab-engine`, `wetlab-simulator 1.0.0`, `L1`)** : paillasse virtuelle libre — 5 verreries, 7 instruments, 22 espèces versables, équilibre acido-basique exact (électroneutralité par bissection), 3 indicateurs colorés, titrage avec courbe et équivalence, précipitation Cu(OH)₂, rédox Fe/Cu²⁺, CO₂, estérification d'équilibre (K ≈ 4), conductivité, atelier de molécules (formule de Hill, masse, composition, RDBE, familles, export MOL), effet sur 4 organismes modèles (fonction bornée, sans donnée de toxicité), animations déterministes et 7 protocoles pédagogiques (ADR-0013).
- ✅ **Tests & PWA** : **214 tests passants** (`typecheck` 13/13, PWA 107 entrées précachées).
- ⏳ **Stabilisation universelle (suite)** : tests Windows, Linux, Android ; validation PWA outillée ; optimisation appareils modestes à partir de mesures réelles (indicateurs §19) ; audits sécurité et licences ; builds reproductibles ; tests de bout en bout (Playwright) et audit d'accessibilité outillé.

## Phase 6 bis — Extension du laboratoire et parité des modules ✅ livrée en 0.10.0 (2026-11-22)

- ✅ **Structure connectée (`structure-topology-v1`, `wetlab-simulator 1.1.0`)** : éditeur atome par atome et liaison par liaison (simple/double/triple), hydrogènes implicites par valence, formule de Hill et masse molaire recalculées, **groupes fonctionnels par motifs topologiques**, cycles (formule d'Euler) et RDBE, 13 squelettes de référence comme identités chimiques publiques, export MOL V2000, bornes 120 atomes / 200 liaisons.

- ✅ **Zone de test d'effet (`compound-exposure-v1`)** : le composé assemblé est traduit en descripteurs bornés (polarité, groupes acides/basiques, fraction ionisée, particules par molécule, charge ≤ 500 mg/L) qui alimentent `organism-response-v1` **et** `blood-response-v1`. Aucune donnée de toxicité, aucune dose, aucune indication : les squelettes portant un nom de médicament ne sont que des identités chimiques (connectivité + formule + masse molaire).

- ✅ **Compartiments sanguins modèles (`blood-response-v1`, 7ᵉ onglet `/labo`)** : érythrocytes, thrombocytes, leucocytes et plasma en indices relatifs base 100, pH plasmatique par Henderson–Hasselbalch, fragilisation osmotique en `smoothstep`, indice de perturbation 0–100 et chronologie de 12 trames déterministes (aucune numération, aucune interprétation clinique).

- ✅ **Animations simulées de parité** : lecture animée de l'atome (`/elements/:z`), animation de maille cristalline (`/materiaux`), prélèvement sanguin et plan moléculaire (`/labo`) — toutes calculées par le moteur, parcourables au curseur, avec `prefers-reduced-motion` respecté.

- ✅ **Assistant** : trois entrées de glossaire (compartiments sanguins, animation simulée déterministe, test d'effet d'un composé assemblé) et garde-fou étendu à `pharmacolog`.

- ✅ **Tests & PWA** : **230 tests passants** (`typecheck` 13/13, 29 fichiers, PWA 107 entrées précachées).

## Phase 6 ter — BioLab enrichi : schémas, expériences et descriptions ✅ livrée en 0.11.0 (2026-11-15)

- ✅ **Schémas calculés par le moteur (`bio-scene-v2`)** : module `packages/biolab-engine/src/scenes.ts`, huit constructeurs purs, canvas normalisé 460 × 280 en trois zones (titre, dessin, légende), légende mesurée et **trames dédupliquées**. L'interface ne dessine plus rien : `BioScenePlayer` projette les primitives reçues, avec lecture/pause, curseur et désactivation de la lecture automatique sous `prefers-reduced-motion`.
- ✅ **Mise en page testée** : test `garantit la mise en page des schémas` — tout reste dans le cadre à ≥ 2 px des bords, aucun libellé superposé, aucune trame dupliquée, vérifié sur les 8 scénarios et 5 cas extrêmes (séquence 90 nt, 100 cellules × 6 cycles, 1 000 mmol/L, 45 °C…).
- ✅ **Quatre scénarios supplémentaires (`biolab-simulator 1.1.0`)** : photosynthèse (facteur limitant nommé), mitose (croissance 2ⁿ sur 5 phases), dialyse/diffusion (deux compartiments, matière conservée), potentiel d'action (tout-ou-rien, seuil −55 mV, réfractaire dépendant de la température). Chacun porte `BioModelDisclosure`, badge `pedagogicalModel` et références.
- ✅ **Atlas cellulaire enrichi (`cell-atlas-v2`)** : ordre de lecture, secteur, taille réelle, fonctions et partenaires pour chaque compartiment (membrane, noyau, réticulum, Golgi, mitochondrie, lysosome, cytosquelette, paroi, vacuole, chloroplaste, dictyosomes, nucléoïde, ribosomes 70S, flagelle, pili) ; `dimensionsNote`, `sizeComparisonFr`, parcours guidé et vue **comparer deux cellules**.
- ✅ **Tests & PWA** : **251 tests passants** (`typecheck` 13/13, 29 fichiers).

## Phase 6 quater — Révision complète du laboratoire ✅ livrée en 0.11.1 (2026-11-15)

- ✅ **pH des électrolytes forts corrigé** : l'ion spectateur (Cl⁻ de HCl, Na⁺ de NaOH) était compté deux fois ; HCl 0,1 mol/L passait de **0,70 à 1,00** et NaOH de **13,30 à 13,00**. Un avertissement explicite remplace désormais toute charge devinée.
- ✅ **Conductivité corrigée** : facteur 100 parasite supprimé et ions des couples faibles pondérés par leur fraction dissociée ; HCl 0,1 mol/L **0,78 → 42,6 mS/cm**, NaCl 0,1 mol/L **0,13 → 12,6 mS/cm**.
- ✅ **PWA en sous-chemin** : `base` et `scope` du service worker suivent `VITE_BASE` — l'application publiée enregistre `/nexus-lab/app/sw.js` (au lieu de `/sw.js`), donc hors ligne, installation et mises à jour fonctionnent enfin sur le portail.
- ✅ **Interface** : comparaison d'éléments réellement inactive sous deux sélections, journal d'expériences supprimable et relié à son module, exports PDB/CSV/MOL avec le bon type MIME.
- ✅ **Assistant** : formules chimiques, noms d'éléments et alias du glossaire ne se confondent plus (photosynthèse, atome, pH, titrage) ; quatre notions du programme ajoutées au glossaire ; copie Markdown avec repli explicite.
- ✅ **Téléchargements mobiles** : ancres attachées au document (compte rendu Markdown, PNG studio et PNG 3D) pour que Safari/iOS déclenche réellement l'enregistrement.
- ✅ **Cohérence éditoriale** : BioLab annoncé avec ses 8 simulations (au lieu de 4) dans l'accueil, le sous-titre du module et le registre des moteurs.
- ✅ **Tests** : **268 tests passants** (`typecheck` 13/13, 32 fichiers), dont un test moteur de non-régression acido-basique, deux tests d'interface 0.11.1 et huit tests 0.11.2.

### Phase 6 quinquies — interface figée au changement de section (0.11.2)

- ✅ **Profil de performance honoré** : BioLab (vue B-ADN) et Mailles cristallines ouvraient la 3D d'office et créaient donc un contexte WebGL à chaque visite de section, y compris sur un appareil classé « essentiel ». La 3D n'est plus imposée que si `PROFILE_EFFECTS[profile].auto3d` est vrai ; le basculement 2D/3D reste à la main de l'utilisateur.
- ✅ **Flou des barres conditionné au profil** : `backdrop-filter` retiré du CSS inconditionnel de `.topbar` (collante) et `.bottombar` (fixe), réservé aux profils non « essentiel ».
- ✅ **Animations réellement arrêtées** : `animation-iteration-count: 1` pour « réduire les animations » et pour le profil « essentiel » — `animation-duration: 0.01ms` ne suffisait pas, une boucle `infinite` continuait de repeindre.
- ✅ **Atelier de molécules jamais figé** : chien de garde de 30 s sur l'analyse ; au-delà, le calcul est abandonné, l'état passe en erreur et le dernier résultat connu est conservé.
- ✅ **Mesures** : aucune boucle de rendu détectée au changement d'onglet (comptage des mutations DOM) et aucune fuite de nœuds sur douze allers-retours — le gel venait bien du rendu 3D et des effets, pas d'une boucle React.
- ⚠️ **Non vérifié** : disparition du gel sur le PC du fondateur (aucun navigateur dans l'environnement de développement).

### Phase 6 sexies — vue 2D des structures (0.11.2)

- ✅ **`projection-2d-v1`** : projection orthographique déterministe des structures qui n'existent qu'en 3D (maille cristalline, B-ADN), avec choix automatique du point de vue parmi les axes et une **vue oblique** (lacet 32°, tangage 24°).
- ✅ **Défaut corrigé sur la fiche NaCl** : 27 atomes confondus à l'écran en vue axiale, **0 recouvrement** après correction. Le critère minimise d'abord les atomes indiscernables, puis l'aire apparente.
- ✅ **Contrôles** : huit points de vue et zoom 50–400 % sur les structures 3D projetées.
- ✅ **Rendu** : doubles liaisons au bon décalage (normale normalisée), charges en exposant Unicode, étiquettes triées par profondeur, traits raccourcis sous les étiquettes.
- ✅ **Recouvrements signalés** et non masqués, calculés sur les seuls atomes dessinés.
- ✅ **Tests** : 16 nouveaux (12 sur la projection, 4 sur le modèle de scène) ; total **284 tests / 34 fichiers**.

### Phase 6 septies — moteur de simulation physique, palier 4 (0.12)

Palier 4 du plan de mise à jour majeure : la capacité « Simulation Engine » du brief passe de
*partielle* à *livrée* pour son premier domaine.

- ✅ **Nouveau paquet `@nexus-lab/physics-engine`** (calcul pur, aucune dépendance d'exécution) :
  `dimension-v1` (dimensions SI + 36 unités), `uncertainty-v1` (propagation GUM), `physics-mechanics 1.0.0`.
- ✅ **Trois expériences de mécanique classique**, résolues **analytiquement** (aucune intégration à
  pas de temps) : chute libre, tir balistique, pendule simple. L'absence d'intégrateur est un choix :
  un résultat dépendant du pas serait invérifiable par un élève.
- ✅ **Incertitudes propagées de bout en bout** : la gravité, la hauteur, la longueur et la vitesse
  sont des grandeurs mesurées avec leur incertitude-type ; le résultat est écrit au nombre de chiffres
  significatifs correct (convention GUM). C'est la brique « Uncertainty Analyzer » du brief, livrée
  ici comme fondation réutilisable par les autres domaines.
- ✅ **Limites affichées, jamais implicites** : l'écart du modèle linéarisé du pendule (θ₀²/16) est
  calculé et affiché ; au-delà de 15° un avertissement dit que la période affichée sous-estime la
  période réelle.
- ✅ **Convertisseur d'unités dimensionnel** : une conversion incohérente est refusée avec son
  explication, pas silencieusement appliquée.
- ✅ **Page `/physique`** avec export CSV/JSON des trajectoires et journalisation du compte rendu.
- ✅ **Tests** : 50 dans le paquet, **373 au total / 36 fichiers** ; `typecheck` 14/14.
- ⚠️ **Non vérifié** : rendu sur le PC du fondateur (Windows 8 + Opera), faute de navigateur dans
  l'environnement de développement.
- ⏭️ **Suite du palier 4** : électricité, thermodynamique et optique réutiliseront `dimension-v1` et
  `uncertainty-v1` sans les réécrire. L'équation-solveur exact (RREF BigInt) reste à exposer dans
### Phase 8 — Mode Étude : lisibilité pour un public non spécialiste (0.13) — ⏸️ EN PAUSE

> **Statut au 2026-11-15 : fonction suspendue.** Le code est complet et fonctionne, mais l'accès est
> retiré du menu et `/etude` affiche une explication (ADR 0022). Réactivation : `status: "available"`
> dans `MODULES` et `available: true` dans `NAV_ITEMS`.

Retour d'usage : « le site est incompréhensible pour quelqu'un de normal ». Le diagnostic n'était pas
un défaut scientifique mais un défaut de **façade** — le jargon technique était exposé avant toute
explication. Ce n'est pas un palier du brief initial : c'est une correction de justesse pédagogique.

- ✅ **Trois parcours guidés** (`study-path-v1`) partant d'une question concrète, ouvrant l'outil réel
  avec les bonnes valeurs, et se terminant par un défi vérifié par calcul.
- ✅ **Trois niveaux de lecture** (collège / lycée / adulte) enfin **hors de la page Assistant** : le
  système existait, il est maintenant utilisé partout où les parcours s'affichent.
- ✅ **Mode Étude global** : les blocs « méthode et limites » de tous les moteurs affichent une
  explication en clair au lieu d'un identifiant de moteur, d'un niveau L1/L2 et d'une empreinte
  SHA-256. La traçabilité complète reste accessible en désactivant le mode.
- ✅ **Zéro trace** : aucun score, aucune progression, aucune réponse enregistrée.
- ✅ **Tests** : 18 nouveaux (11 sur les parcours, 7 sur l'interface), **394 au total / 38 fichiers**.
- ⚠️ **Non vérifié** : lisibilité réelle en classe ou sur vidéoprojecteur.
- ⏭️ **Suite** : parcours pour les modules restants (matériaux, BioLab, labo de chimie), et
  réécriture progressive des textes de page qui restent destinés à un public initié.

### Phase 9 — BioLab Visual Atlas (0.14)

Brief « Biolab Visual Atlas ». Le socle documentaire est posé ; le contenu reste volontairement
limité à ce qui a pu être **réellement vérifié**.

- ✅ **Catalogue de ressources** avec provenance complète et licences typées
  (`scientific-data/biolab-atlas/index.json`).
- ✅ **4 SVG vérifiés CC0** (mitochondrie, réticulum, ribosome, protéasome) — fichiers réellement
  téléchargés, inspectés et embarqués, disponibles hors ligne.
- ✅ **Galerie dans BioLab** avec bascule depuis le mode Schéma, **conservé à l'identique**.
- ✅ **Visionneuse SVG sans dépendance** : zoom, déplacement, réinitialisation.
- ✅ **Sécurité** : tout SVG externe est nettoyé (`script`, `on*`, `javascript:`, `foreignObject`…).
- ✅ **Transparence sur les sources écartées** : NIH BioArt, NIH 3D, Cell Image Library et Allen Cell
  Explorer sont documentés dans l'application avec la raison de leur absence.
- ⚠️ **4 ressources seulement** : l'environnement de développement n'a aucun accès réseau sortant,
  donc aucune licence n'a pu être vérifiée fichier par fichier ailleurs.
- ❌ **Pas de 3D GLB, pas de microscopie, pas d'annotations** : voir `docs/BIOLAB_VISUAL_ATLAS.md` §5.
- ✅ **Garde-fou de sécurité corrigé** : le blocage des libellés (« Titre de l'exercice ») est levé
  pour le vocabulaire biologique neutre, sans affaiblir le garde-fou de requête. Au passage,
  « plasmide » est enfin bloqué en français (ADR 0021).
- ⏭️ **Décision attendue** : rendu 3D (three.js + GLB, ou lien externe NIH 3D).

## Transversal (chaque phase)

- Mise à jour datée des jeux de données, CHANGELOG, tests, documentation des modèles.
- Revue de sécurité du contenu (SECURITY.md §1) avant toute nouvelle donnée ou fonction.
