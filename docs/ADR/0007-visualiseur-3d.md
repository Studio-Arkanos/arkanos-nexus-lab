# ADR-0007 — Visualiseur 3D : adaptateur 3Dmol.js, structures construites à partir de mesures, repli 2D non permanent

- **Statut** : acceptée — 2026-11-14
- **Portée** : Molecule Studio (§5.2), moteurs de visualisation (§4.5), dégradation gracieuse (§12.4), données (§9)
- **Remplace partiellement** : ADR-0006 point 3 (effets des profils sur la 3D, mis à jour ci-dessous)

## Contexte

Audit de la version 0.2.0 (sondage automatisé des 30 fiches dans Chromium sans écran, `playwright`) :

1. **Repli 2D abusif.** `MoleculeDetailPage` verrouillait définitivement la vue 2D (« 2D de secours ») dès qu'un
   signal `webgl`/`error` remontait. Or le pré-test `detectWebGL()` créait puis perdait un contexte WebGL
   (faux négatifs fréquents), le profil Essentiel n'ouvrait jamais la 3D, et aucun nouvel essai n'était proposé.
   Les 28 conformères PubChem se rendaient pourtant correctement en WebGL logiciel.
2. **Deux fiches sans structure 3D** : PubChem ne fournit pas de conformère pour H₂ (CID 783) ni NaCl (CID 5234).
3. **Cadrage et rendu.** `zoomTo()` de 3Dmol.js impose une demi-hauteur visible d'au moins 5 Å : l'eau ou H₂
   apparaissaient minuscules ; une diatomique vue dans l'axe n'était qu'un trait ; pas de survol, de mesure, de
   rotation automatique, de plein écran, d'export, ni de gestion de la perte de contexte.

## Décision

1. **Adaptateur dédié** `apps/web/src/features/molecules/viewer3d/engine3dmol.ts` : toute la logique 3Dmol.js
   (chargement différé avec 3 tentatives, sondage WebGL *sans* perdre le contexte, styles, palette, sélection,
   mesures, rotation automatique, projection, cadrage, export PNG, redimensionnement, libération du contexte)
   est hors du composant React. `Viewer3D.tsx` ne contient que l'état d'interface. La géométrie (étendue,
   distances, angles, cadrage) vit dans `src/scientific/geometry3d.ts`, la palette dans
   `src/scientific/elementColors.ts` (partagée avec la vue 2D) — règle « logique scientifique dans des
   adaptateurs, jamais dans les composants ».
2. **Le repli 2D n'est jamais permanent.** Le composant a trois états : démarrage, prêt, échec. En cas d'échec
   (WebGL indisponible, chargement impossible, erreur d'exécution, contexte perdu), la 2D est affichée **avec la
   raison** et un bouton « Réessayer » ; la page ne mémorise aucun verrou. Le profil Essentiel ouvre la fiche
   en 2D, la 3D restant disponible à la demande (ADR-0006 point 3 mis à jour : effets réels des profils =
   `auto3d`, `antialias3d`, `effects3d`).
3. **Structures 3D construites à partir de mesures** (schéma 2 des fiches, `structures.sdf3dOrigin`) :
   - `pubchem-conformer` (28 fiches) : géométrie calculée par PubChem, statut `computed` (inchangé) ;
   - `nexus-diatomic-from-measured-re` (H₂) : deux atomes placés sur l'axe x à ±re/2, re = 0,74144 Å mesuré
     (NIST Chemistry WebBook, constantes des molécules diatomiques, Huber & Herzberg) ;
   - `nexus-unit-cell-from-measured-lattice` (NaCl) : bloc 3×3×3 sites (27 ions, 54 contacts Na⁺–Cl⁻ à a/2)
     construit à partir du paramètre de maille a = 5,6401 Å mesuré par diffraction (COD 9003308, halite,
     Fm‑3m, 298,15 K ; Walker et al., Am. Mineral. 89 (2004) 204–210) ; rayons ioniques de Shannon (1976)
     pour l'« espace rempli ».
   Ces structures sont **générées par un script versionné** (`scripts/build-3d-structures.mjs`, idempotent,
   paramètres dans `scripts/experimental-geometries.json`), annoncées comme construites dans l'interface
   (badge, note sous la vue, bloc « Géométrie expérimentale » avec statut `measured` pour la valeur source et
   `computed` pour ce qui en est déduit), tracées dans `provenance` et dans le fichier SDF lui-même
   (`NEXUS_LAB_ORIGIN`, `NEXUS_LAB_SOURCE`). Quatre autres diatomiques (HCl, N₂, O₂, CO) gardent leur conformère
   PubChem mais affichent re mesuré à côté de la longueur de liaison du conformère.
4. **Cadrage déterministe** : facteur de zoom calculé (`framing()`) pour que la structure, sphères comprises,
   remplisse le cadre quel que soit le style ; inclinaison initiale pour les structures construites (une maille
   vue dans l'axe paraît plate). Vue « maison » calculée avant l'application des styles (un seul rendu coûteux
   au chargement : mesuré 15 s → 2 s en WebGL logiciel avec effets).
5. **Effets** (occlusion ambiante + contours de 3Dmol.js) et anticrénelage uniquement hors profil Essentiel ;
   rotation automatique désactivée quand « réduire les animations » est actif ; cibles tactiles ≥ 44 px ;
   couleur jamais seule (légende, survol, étiquettes).
6. **Hors périmètre de cette version** (non disponibles, non simulés) : génération de conformères locale
   (OpenChemLib 9.26.0, BSD‑3, a été évalué puis retiré : son champ de force MMFF94 ne type pas H₂, ses
   ressources pèsent 1,3 Mo et aucune fonction visible ne l'utilisait), rendu personnalisé Three.js (évalué,
   retiré pour la même raison : aucune dépendance sans usage réel), surfaces moléculaires, orbitales,
   trajectoires, recherche PubChem en ligne (reste désactivée, décision reportée faute de besoin exprimé).

## Conséquences

- Tests : `structures3d.test.ts` (30 structures lisibles, H₂ et NaCl reproduisent exactement leurs mesures
  sources), `geometry3d.test.ts` (mesures, cadrage), `elementColors.test.ts` (contraste ≥ 3:1), tests de rendu
  mis à jour (repli explicite avec « Réessayer », NaCl sans notice « pas de 3D »).
- Dépendances : aucune nouvelle dépendance d'exécution ; 3Dmol.js 2.5.5 (BSD‑3) reste la seule bibliothèque
  3D. `playwright` + Chromium ont servi aux sondages visuels hors dépôt (non ajoutés au projet).
- Les scripts de données doivent être relancés dans l'ordre `fetch-molecules` → `build-3d-structures` →
  `build-manifests` ; le test des manifestes échoue sinon.
