# Registre des décisions d'architecture (ADR)

Format : *Contexte → Décision → Conséquences*. Une ADR n'est jamais modifiée après acceptation ; elle est remplacée par une nouvelle ADR qui la référence (« remplace ADR-00xx »).

| N° | Titre | Statut | Date |
|---|---|---|---|
| [0001](0001-monorepo-pnpm.md) | Monorepo pnpm, paquets internes consommés en source | acceptée | 2026-11-14 |
| [0002](0002-donnees-scientifiques-hors-application.md) | Jeux de données scientifiques hors de l'application (`scientific-data/`), versionnés séparément | acceptée | 2026-11-14 |
| [0003](0003-contrat-moteur-et-metadonnees.md) | Contrat `ScientificEngine` et métadonnées de calcul obligatoires | acceptée | 2026-11-14 |
| [0004](0004-registre-modules-statut-verifie.md) | Registre de modules à statut vérifié à l'exécution | acceptée | 2026-11-14 |
| [0005](0005-plateformes-natives-non-construites.md) | Android (Capacitor) et bureau (Tauri 2) : configuration différée, aucune compatibilité annoncée sans build réel | acceptée | 2026-11-14 |
| [0006](0006-profils-de-performance.md) | Profils de performance Essentiel / Standard / Avancé et dégradation gracieuse | acceptée (point 3 remplacé par [ADR-0007](0007-visualiseur-3d.md)) | 2026-11-14 |
| [0007](0007-visualiseur-3d.md) | Visualiseur 3D : adaptateur 3Dmol.js, structures construites à partir de mesures, repli 2D non permanent | acceptée | 2026-11-14 |
| [0008](0008-gouvernance-adr-ci-et-versions-correctives.md) | Régularisation des ADR, intégration continue et versionnement des lots Drive | acceptée | 2026-11-15 |
| [0009](0009-rdkit-web-worker-et-molecule-studio.md) | RDKit.js en Web Worker, extraction des paquets Phase 2 et Molecule Studio | acceptée | 2026-11-15 |
| [0010](0010-reaction-engine-et-virtual-lab.md) | Phase 3 : Reaction Engine (BigInt exact) et Virtual Lab en Web Worker | acceptée | 2026-11-15 |
| [0011](0011-materials-lab-et-biolab-phase-4.md) | Phase 4 : Materials Lab (L2) et BioLab éducatif abstrait (L0/L3) en Web Worker | acceptée | 2026-11-15 |
| [0012](0012-nexus-ai-assistant-local-dabord.md) | Phase 5 : NEXUS AI, assistant scientifique pédagogique local-d'abord | acceptée | 2026-11-15 |
| [0013](0013-labo-de-chimie-virtuel.md) | Phase 6 : Labo de chimie virtuel (`wetlab-simulator`), verrerie, mélanges et organismes modèles | acceptée | 2026-11-21 |
| [0014](0014-structure-connectee-compartiments-et-parite.md) | Extension 0.10.0 : structure connectée, compartiments sanguins et parité des modules | acceptée | 2026-11-22 |
| [0015](0015-biolab-schemas-scenarios-atlas.md) | BioLab 0.11.0 : schémas calculés (`bio-scene-v2`), quatre scénarios supplémentaires et atlas cellulaire enrichi | acceptée | 2026-11-15 |
| [0016](0016-pwa-sous-chemin-et-exactitude-acido-basique.md) | PWA en sous-chemin, exactitude acido-basique et révision transverse 0.11.1 | acceptée | 2026-11-15 |
| [0017](0017-perf-profil-honore-et-garde-fous-uis.md) | Profil de performance réellement appliqué et garde-fous contre le gel de l'interface (0.11.2) | acceptée | 2026-11-15 |
| [0018](0018-physique-briques-transversales-et-solutions-analytiques.md) | Physique 0.12 : briques transversales (dimensions, incertitudes) d'abord, solutions analytiques plutôt qu'intégration numérique | acceptée | 2026-11-15 |
| [0019](0019-mode-etude-parcours-guides.md) | Mode Étude 0.13 : parcours guidés, trois niveaux de lecture et défis vérifiés par calcul | acceptée | 2026-11-15 |
| [0020](0020-atlas-biolab-ressources-verifiees.md) | Atlas biologique : catalogue de ressources vérifiées, placé dans l'application | acceptée | 2026-11-15 |
| [0021](0021-garde-fou-biolab-requete-et-libelle.md) | BioLab : le garde-fou de sécurité distingue la requête du libellé | acceptée | 2026-11-15 |
| [0022](0022-mode-etude-en-pause.md) | Mode Étude mis en pause : un statut distinct, aucune suppression | remplacée par 0023 | 2026-11-15 |
| [0023](0023-etude-contenu-separe-progression-locale.md) | Étude 0.15 : contenu pédagogique séparé, correction calculée, progression locale (lève la pause, révisée par 0024) | acceptée | 2026-11-25 |
| [0024](0024-mode-etude-nouvelle-pause.md) | Étude remise en pause : décision éditoriale, aucune suppression | acceptée | 2026-11-25 |
| [0025](0025-experience-utilisateur-navigation.md) | Expérience utilisateur : titres d'onglet, cohérence des statuts, défilement, focus, polices allégées | acceptée | 2026-11-25 |
