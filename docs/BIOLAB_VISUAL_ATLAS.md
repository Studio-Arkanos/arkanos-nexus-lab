# BioLab Visual Atlas — audit, décisions et limites (0.14)

Ce document répond aux exigences du brief « Biolab Visual Atlas ». Il consigne l'audit préalable,
les décisions structurantes, les sources réellement vérifiées, et — c'est le plus important — **ce
qui n'a pas été fait et pourquoi**.

Règle appliquée tout au long : *ne jamais prétendre qu'une source, une API ou une licence a été
vérifiée sans l'avoir fait*.

---

## 1. Audit de l'existant (phase 0)

### 1.1 Ce qui existait déjà

| Élément | Emplacement | État |
| --- | --- | --- |
| Module BioLab, onglet Atlas | `apps/web/src/features/biolab/BioAtlasTab.tsx` (350 lignes) | Opérationnel |
| 3 modèles cellulaires (animale, végétale, procaryote) | `packages/biolab-engine/src/cellModels.ts` (465 lignes) | Opérationnel, 25 organites décrits |
| Sélecteur d'organites + visite guidée | `BioCellSelector.tsx` | Opérationnel |
| Schémas calculés (`bio-scene-v2`) | `packages/biolab-engine/src/scenes.ts` (1163 lignes) | Opérationnel |
| B-ADN canonique PDB/SDF + repli 2D | `BioAtlasTab.tsx`, `Viewer2D` / `Viewer3D` | Opérationnel |
| Comparateur de cellules | `BioAtlasTab.tsx` | Opérationnel |
| Fiches de transparence du modèle | `BioDisclosureCard.tsx` | Opérationnel |
| 8 simulations éducatives | `BioSimulationsTab.tsx` (656 lignes) | Opérationnel |

### 1.2 Technologies de rendu en place

- **SVG** pour les schémas calculés et les vues 2D (aucune dépendance).
- **3Dmol.js 2.5.5** (WebGL) pour la 3D moléculaire, chargé paresseusement.
- **Aucun** Canvas 2D, **aucun** Three.js, **aucun** moteur GLB/glTF.

### 1.3 Offline-first, cache et stockage

- PWA Workbox, `globPatterns: **/*.{js,css,html,svg,png,woff2,json,wasm}`, max 10 Mio par fichier.
- IndexedDB `nexus-lab` **v3** : projets, historique, préférences, cache PubChem daté.
- Aucun mécanisme de mise en cache de ressources binaires lourdes (GLB, images) : il n'y en avait
  pas le besoin avant ce palier.

### 1.4 Conventions

- Paquets de **calcul pur** dans `packages/*` (pas d'accès fichiers, pas de bundler).
- Chargement de données par index JSON léger + `import.meta.glob` :
  voir `apps/web/src/scientific/moleculeRepository.ts`, précédent réutilisé ici.
- Jeux de données versionnés dans `scientific-data/`, alignés par alias Vite `@data`.
- Toute affirmation scientifique affichée porte ses hypothèses et ses limites
  (`CalculationMeta`, `BioDisclosureCard`).

### 1.5 Contrainte de sécurité préexistante — à connaître avant d'ajouter des sources

Le garde-fou `packages/biolab-engine/src/safety.ts` **bloque** les requêtes contenant
`virus`, `pathogène`, `toxine`, `crispr`, `culture cellulaire`, etc. C'est une règle de sécurité du
cahier des charges, non un défaut.

**Ce qui a été corrigé dans ce palier** (voir ADR 0021). Le garde-fou de *requête* était appliqué à un
*libellé* libre : le champ « Titre de l'exercice » d'une simulation refusait le mot « virus », ce qui
rendait impossible de nommer un exercice « comparaison des virus et des bactéries ». Bloquer un titre
n'apporte aucune sécurité — un titre n'est jamais exécuté. Deux fonctions existent désormais :

- `checkBioLabSafety` — requête (question à l'assistant, recherche libre) : **strict, inchangé** ;
- `checkBioLabLabelSafety` — libellé saisi par l'utilisateur : mêmes interdictions de fond (Ebola,
  variole, VIH, anthrax, toxines, CRISPR, protocoles de culture, posologies), mais le vocabulaire
  biologique neutre (« virus », « plasmide ») est autorisé.

Au passage, un défaut réel a été trouvé : le motif ne bloquait `plasmide` qu'en anglais — la limite de
mot échoue entre « d » et « e » — donc le garde-fou annonçait bloquer les plasmides sans le faire.

**Reste hors périmètre** : l'**imagerie d'agents infectieux nommés** (Ebola, variole, VIH) demeure
bloquée dans les deux fonctions, et la catégorie « Viruses » de BioArt n'est donc pas intégrable en
l'état. Ce n'est pas une limite technique : c'est une règle du cahier des charges, et la rouvrir est
une décision produit.

---

## 2. Contrainte majeure découverte : l'environnement de développement n'a pas d'accès réseau

C'est le point le plus structurant du palier, et il faut le dire clairement.

| Capacité | État constaté |
| --- | --- |
| Extraire le texte d'une page web | ✅ disponible |
| Télécharger un fichier (SVG, PNG, GLB) depuis le shell | ❌ **impossible** (aucune route réseau sortante) |
| Accéder à un dépôt GitHub public via `git`/`gh` | ✅ disponible |
| Vérifier une licence fichier par fichier sur un site institutionnel | ⚠️ seulement si la page de licence est lisible en texte |

**Conséquence directe** : les sources qui ne publient leurs fichiers que sur leur propre site
(NIH BioArt, Cell Image Library, NIH 3D, Allen Cell Explorer) **n'ont pas pu être intégrées**. Ce
n'est pas un manque de volonté : sans possibilité de télécharger le fichier, je ne peux ni vérifier
sa licence réelle, ni l'embarquer, ni garantir son rendu.

Ce qui a pu être fait : **BioIcons**, dont les fichiers sources sont dans un dépôt GitHub public,
dont la licence est déclarée par un fichier `LICENSE` présent dans le dossier, et que j'ai donc pu
télécharger puis inspecter.

---

## 3. Sources examinées et décisions

### 3.1 Intégrées (23 ressources, licence vérifiée)

Toutes issues de **BioIcons** (dépôt `duerrsimon/bioicons`), dossier `static/icons/cc-0/`, donc sous
**CC0 1.0 Universal**. Vérification effectuée le **2026-11-15** :

1. le fichier `LICENSE` du dossier `static/icons/cc-0/` contient le **texte intégral de CC0 1.0** ;
2. l'arborescence du dépôt classe les icônes **par licence** (`cc-0/`, `cc-by/`, `bsd/`…), donc
   l'appartenance au dossier `cc-0` est une déclaration explicite de l'auteur du dépôt ;
3. chaque fichier a été **téléchargé et inspecté** : aucun `<script>`, aucun gestionnaire
   d'événement, aucune référence externe.

**Collection CC0 — `static/icons/cc-0/Intracellular_components/jaiganesh/`**

| Ressource | Auteur | Taille | Organite rattaché |
| --- | --- | --- | --- |
| Mitochondrie | jaiganesh | 9 519 o | `mitochondria` |
| Réticulum endoplasmique | jaiganesh | 6 156 o | `er` |
| Ribosome | jaiganesh | 7 065 o | `ribosome` |
| Protéasome | jaiganesh | 10 285 o | *(aucun — conservé comme ressource documentaire)* |

**Collection CC BY 3.0 — `static/icons/cc-by-3.0/`, fonds Servier Medical Art**

Attribution obligatoire, vérifiée le **2026-11-15** : fichier `LICENSE` du dossier `static/icons/cc-by-3.0/`
(texte intégral CC BY 3.0 Unported), arborescence classée par licence, et mention d'attribution de
Servier dans le README du dépôt. Crédit affiché : « Servier Medical Art (smart.servier.com), via
BioIcons — CC BY 3.0 ».

| Ressource | Fichier | Taille | Organite rattaché |
| --- | --- | --- | --- |
| Noyau cellulaire | `nucleus.svg` | 314 Kio | `nucleus` |
| Appareil de Golgi 2D | `golgi-2d-1.svg` | 22 Kio | `golgi` |
| Appareil de Golgi 3D | `golgi-3d-1.svg` | 25 Kio | `golgi` |
| Mitochondrie 3D | `mitochondrium-1.svg` | 20 Kio | `mitochondria` |
| Réticulum rugueux | `endoplasmatic-reticulum-rough.svg` | 29 Kio | `er` |
| Réticulum 3D | `endoplasmatic-reticulum-3d-small.svg` | 11 Kio | `er` |
| Vacuole | `emptycell-vacuole-blue-1.svg` | 2,8 Kio | `vacuole` |
| Membrane — contour | `emptycell-1.svg` | 2,7 Kio | `membrane` |
| Cellule entière 3D | `emptycell-3d-1.svg` | 207 Kio | `membrane` |
| Cellule animale complète | `cell-complete.svg` | 741 Kio | `membrane`, `nucleus`, `er`, `golgi`, `mitochondria` |
| Centriole | `centriole.svg` | 53 Kio | `cytoskeleton` |
| Microtubule | `microtubule.svg` | 94 Kio | `cytoskeleton` |

**Collection CC BY 4.0 — SwissBioPics (SIB Swiss Institute of Bioinformatics)**

Découverte décisive, et la seule qui satisfait la contrainte « pas d'IA » posée par le commanditaire.
SwissBioPics produit des **schémas cellulaires dessinés**, morphologiquement réalistes, avec des
localisations subcellulaires identifiées par **identifiants Gene Ontology** (par exemple `SL0243`).
C'est la bibliothèque utilisée par **UniProt** pour visualiser la localisation des protéines.

Vérification de licence par **trois sources concordantes** : fichier `LICENSE` du dossier
`static/icons/cc-by-4.0/`, page officielle `swissbiopics.org/help` (« The images are licensed under a
Creative Commons Attribution 4.0 International (CC BY 4.0) License […] as long as you credit
SwissBioPics as the source »), et article de publication *Database* 2022, DOI
`10.1093/database/baac026`, Open Access sous CC BY 4.0.

| Ressource | Fichier | Taille | Organites |
| --- | --- | --- | --- |
| Cellule végétale annotée | `Plant_cells.svg` | 534 Kio | chloroplaste, vacuole, lysosome, noyau, mitochondrie, Golgi, RE, paroi |
| Cellule animale annotée | `Animal_cells.svg` | 371 Kio | noyau, mitochondrie, Golgi, RE, lysosome, cytosquelette |
| Chlamydomonas | `Chlamydomona_cells.svg` | 272 Kio | **chloroplaste et flagelles** |
| Trypanosome | `Trypanosoma.svg` | 281 Kio | **flagelle**, noyau, mitochondrie |

Crédit affiché : « SwissBioPics, SIB Swiss Institute of Bioinformatics, CC BY 4.0 ».

**Ces quatre ressources comblent les trois organites qui manquaient** — chloroplaste, lysosome et
flagelle — sans recourir à la moindre illustration générée par IA.

**Collection CC BY 3.0 / 4.0 — cytosquelette, ajouté le 2026-11-25 (0.15.1)**

Le cytosquelette était le domaine le plus mal desservi : trois ressources, aucune ne montrant un type
de filament isolé. Trois fichiers le complètent, choisis parce que leur licence est prouvée **deux
fois** dans le même dépôt (dossier classé par licence + index `icons.json`).

| Ressource | Fichier | Licence | Auteur | Organite |
| --- | --- | --- | --- | --- |
| F-actine — structure hélicoïdale | `F-actin.svg` | CC BY 4.0 | Hugo Wioland | `cytoskeleton` |
| Filament intermédiaire | `intermediate-filament.svg` | CC BY 3.0 | Servier Medical Art | `cytoskeleton` |
| Filament d'actine simplifié | `actine-filament.svg` | CC BY 3.0 | Servier Medical Art | `cytoskeleton` |

Aucune illustration générée par IA n'a été utilisée. Les trois fichiers proviennent d'Inkscape ou d'une
suite vectorielle — pas d'un générateur.

Total du catalogue : **23 ressources**, 3,06 Mio brut, **~815 Kio compressés**, toutes disponibles hors
ligne. Les 12 organites du modèle cellulaire sont couverts. Les fichiers sont chargés **à la demande** (un chunk distinct par SVG, 66 Kio pour le chunk
BioLab) : ouvrir BioLab ne télécharge donc pas 1,5 Mio.

### 3.2 Examinées mais **non intégrées** (4 sources)

Les raisons sont affichées dans l'application elle-même, section « Sources examinées mais non
intégrées », pour qu'un futur contributeur ne refasse pas le même travail d'analyse.

| Source | Ce qui a été vérifié | Pourquoi rien n'est intégré |
| --- | --- | --- |
| **Sciicons** | Recommandée par le commanditaire | Site non joignable en téléchargement depuis cet environnement → ni licence ni fichier vérifiables |
| **SciDraw** | Recommandée par le commanditaire | Idem ; licences hétérogènes (CC0 / CC BY / CC BY-NC selon l'auteur) |
| **Bilogicons** | Recommandée par le commanditaire | Idem ; aucun dépôt source identifié pour lire une licence |
| **BioDiorama** | Recommandée par le commanditaire | Idem ; conditions de réutilisation non lisibles |
| **NIH BioArt** (NIAID) | Collection accessible, 16 catégories dont Cells and Organelles | Fichiers non téléchargeables depuis cet environnement → licence non vérifiable fichier par fichier |
| **NIH 3D** | Conditions d'utilisation lues : §4.3 « Licensing of Entries » indique que **chaque entrée porte sa propre licence**, que NIH n'applique pas à la place des auteurs | Choisir une licence globale serait faux ; intégration à faire entrée par entrée |
| **Cell Image Library** | Politique de licence lue : la licence **varie par image** (domaine public, CC BY, CC BY-NC-SA, CC BY-NC-ND, copyright) | Aucune image intégrable sans lecture de sa fiche individuelle |
| **Allen Cell Explorer** | Conditions d'utilisation lues (`alleninstitute.org/legal/terms-of-use`) : usage **non commercial** uniquement, citation obligatoire, redistribution commerciale interdite sans accord écrit | Décision produit à prendre : intégration sous conditions + citation, ou lien externe seul |

Simbiotiks, BEXONIA et CellNaut n'ont pas été examinés : faute de temps, et je ne préfère pas produire
une ligne de tableau que je n'ai pas réellement vérifiée.

**Pourquoi les quatre sources recommandées n'ont pas pu être intégrées** : cet environnement de
développement n'a aucun accès réseau sortant à l'exception de GitHub. BioIcons a donc été la seule
source exploitable — non pas par préférence, mais parce que c'est la seule dont les fichiers ET la
licence sont hébergés dans un dépôt Git accessible. Les autres restent en attente, avec la marche à
suivre exacte pour un poste connecté.

---

## 4. Architecture retenue

```
scientific-data/biolab-atlas/
  index.json                  # catalogue : licences, ressources, sources en attente
  assets/*.svg                # fichiers réellement embarqués (4)

apps/web/src/features/biolab/atlas/
  atlasCatalog.ts             # catalogue typé, licences, chargement, sanitizeSvg, recherche
  atlasCatalog.test.ts        # 17 tests : provenance, sécurité, chargement, recherche
  AtlasGallery.tsx            # galerie, filtres, provenance, sources en attente
  AtlasSvgViewer.tsx          # zoom / déplacement / réinitialisation, sans dépendance
  ../atlas.css
apps/web/src/tests/atlas.test.tsx   # 5 tests d'intégration dans BioLab
```

### 4.1 Décision : le catalogue vit dans `apps/web`, pas dans `biolab-engine`

`biolab-engine` est un paquet de **calcul pur** : pas de système de fichiers, pas de `import.meta.glob`.
Le catalogue, lui, est fait de fichiers chargés à la demande par le bundler. Le placer dans l'app suit
le précédent existant (`moleculeRepository` pour les 30 fiches de molécules) plutôt que d'imposer un
chargement de fichiers à un paquet qui n'en a aucun autre.

### 4.2 Décision : les schémas existants ne sont pas remplacés

`BioAtlasTab` reçoit une bascule à deux modes : **« Schéma interactif (mode simplifié) »**, qui est le
composant existant inchangé, et **« Atlas visuel — schémas vérifiés »**. Le mode par défaut reste le
schéma. Aucune fonctionnalité n'a été retirée, aucun texte n'a été supprimé.

### 4.3 Décision : le SVG externe est traité comme non fiable

`sanitizeSvg` retire, avant toute insertion : `<script>`, `<foreignObject>`, `<!ENTITY>`,
`<!DOCTYPE>`, commentaires, tout attribut `on*`, et toute référence `http:`, `javascript:`, `data:`.
Liste **noire** et non liste blanche, parce qu'un schéma biologique utilise des dizaines d'éléments
légitimes. Le résultat est inséré par `dangerouslySetInnerHTML` — cette étape est donc obligatoire et
systématiquement appliquée.

Un compteur d'éléments retirés est affiché à l'utilisateur si le fichier a dû être modifié.

### 4.4 Décision : pas de rendu 3D de modèles GLB dans ce palier

Le brief demande un explorateur 3D capable de charger GLB/glTF/OBJ/STL. Aucune bibliothèque adaptée
n'est présente (3Dmol.js ne lit pas GLB), et en ajouter une (three.js ≈ 600 Kio minifié) sur un bundle
déjà à 11 Mo, pour une cible Windows 8 / Chromium 109, est une décision qui mérite un accord explicite
plutôt qu'une décision unilatérale.

**État actuel** : le catalogue **sait représenter** une ressource `model_3d` (le type existe, le
filtre fonctionne) mais n'en contient aucune, et l'interface ne promet pas de 3D qu'elle ne sait pas
afficher. Le visualiseur 3D existant (3Dmol.js) continue de servir pour les structures moléculaires.

---

## 5. Ce qui n'a pas été réalisé, et pourquoi

| Fonction demandée | État | Raison |
| --- | --- | --- |
| Bibliothèque de schémas 2D | ✅ | **23 ressources** vérifiées, **les 12 organites du modèle couverts** (noyau, Golgi, mitochondrie, réticulum, vacuole, membrane, cytosquelette, paroi, ribosome, chloroplaste, lysosome, flagelle) |
| Annotations cliquables sur l'illustration | ❌ | Des coordonnées d'annotation devraient être saisies à la main sur chaque SVG ; les inventer produirait des étiquettes fausses |
| Mode plein écran | ❌ | L'API Fullscreen est disponible, mais le gain est faible face au zoom déjà présent ; non prioritaire |
| Explorateur 3D GLB/glTF | ❌ | Voir §4.4 : décision structurante à valider |
| Galerie de microscopie | ❌ | Aucune image de microscopie intégrable : licences non vérifiables (Cell Image Library) |
| Fiches d'organites étendues | ⚠️ Partiel | Les 25 organites existants ont déjà rôle, fonctions, partenaires et notes de taille ; le brief en demande 12 champs. En ajouter sans source vérifiée serait de la fabrication |
| Collections personnelles, annotations, historique | ❌ | Explicitement listées comme « extensions secondaires » (§10 du brief) |
| Comparateur biologique | ✅ | Déjà présent et opérationnel avant ce palier |
| Recherche transversale | ✅ | Recherche texte + filtres licence/type/organite |
| Provenance et licences | ✅ | Visible au même niveau que l'image, avec la méthode de vérification |
| Cache sélectif hors ligne | ✅ | Chaque SVG est dans un chunk dédié, donc précaché sans bloquer l'ouverture du module |

---

## 6. Tests exécutés

| Suite | Nombre | Ce qui est vérifié |
| --- | --- | --- |
| `atlasCatalog.test.ts` | 17 | Intégrité de la provenance (licence connue, auteur, URL, date, méthode), aucune ressource « en attente » dans le catalogue, sécurité SVG (script, `on*`, `javascript:`, `foreignObject`, ENTITY), chargement réel d'un fichier, recherche et filtres |
| `atlas.test.tsx` | 5 | Le mode Schéma reste par défaut, bascule vers la galerie, provenance affichée, sources en attente signalées, état vide explicite |
| **Total du dépôt** | **446** | Contre 404 avant ce palier (mesure sur `main` après merge 0.15.0) |

`typecheck` : 0 erreur, 14 paquets. `build` : 13,2 Mio, **141 entrées de précache** — dont un chunk
distinct par SVG, et les fichiers SwissBioPics les plus lourds (`servier-cell-complete` 760 Kio,
`3Dmol` 564 Kio, `swissbiopics-plant-cell` 536 Kio) hors du chunk BioLab.

Deux défauts réels ont été trouvés par ces tests et corrigés :

1. **La galerie s'ouvrait vide.** L'organite sélectionné par défaut (« membrane ») n'a aucune
   ressource rattachée, et le filtre s'appliquait sans condition. Correction : le filtre ne s'applique
   que s'il donne au moins un résultat, avec une phrase expliquant le repli.
2. **`activeOrganelle` ne correspondait pas toujours à ce qui est affiché.** Le repli se faisait sur
   `organelles[0]` au lieu du premier organite de la visite guidée de la cellule courante.

---

## 7. Limites connues

- **23 ressources** : c'est une base solide, pas encore un atlas exhaustif. Le socle (provenance,
  licences, sécurité, recherche, offline) est en place ; le contenu peut désormais croître sans
  changer une ligne de code.
- **Les 12 organites du modèle sont couverts**, mais très inégalement : mitochondrie 7 vues, membrane
  7, noyau 6, réticulum 6, cytosquelette 6, Golgi 5 — contre **une seule** pour le ribosome, le
  lysosome et la paroi, deux pour la vacuole, le chloroplaste et le flagelle. Un atlas utile en classe
  demanderait au moins trois vues par organite.
- **Quatre organites du modèle restent sans illustration dédiée** : chloroplaste, lysosome, flagelle et
  paroi ne sont visibles que **dans une vue d'ensemble** (cellule végétale ou animale annotée), jamais
  isolés. Cherchés dans BioIcons : `lysosome`, `chloroplast`, `flagell*`, `peroxisome`, `nucleolus`
  renvoient **zéro** résultat sous licence réutilisable.
- **Les fichiers SwissBioPics sont volumineux** (270 à 534 Kio). Ils sont chargés à la demande, chunk
  par fichier, mais pèsent sur le précache. Un SVG contient des centaines de tracés annotés : c'est le
  prix de la précision morphologique.
- **Aucune microscopie**, **aucun modèle 3D** : les licences correspondantes ne sont pas vérifiables
  ici, et le rendu 3D GLB demanderait une dépendance lourde.
- **Aucune annotation sur les schémas** : elle exigerait des coordonnées relevées à la main.
- **Rien n'est vérifié visuellement** : toujours pas de navigateur dans l'environnement de
  développement. Le rendu des SVG dans la visionneuse (centrage, taille, zoom) n'a été validé que par
  les tests DOM, jamais à l'écran.
- **Les agents infectieux nommés restent bloqués** (Ebola, variole, VIH, anthrax) dans les deux
  garde-fous : la catégorie « Viruses » de BioArt reste hors périmètre.

## 8. Prochaines étapes proposées

1. **Décider du rendu 3D** (three.js + GLB, ou lien externe vers NIH 3D) — décision structurante.
2. **Vérifier les licences une par une** sur un poste ayant un accès réseau, puis compléter le
   catalogue : c'est la seule voie pour passer de 4 à 50 ressources sans mentir.
3. **Ajouter les annotations** sur les 4 SVG existants, en relevant les coordonnées à la main.
4. **Décider du périmètre des agents infectieux nommés** si la catégorie « Viruses » de BioArt doit
   entrer dans l'atlas (règle du cahier des charges, donc décision produit).
