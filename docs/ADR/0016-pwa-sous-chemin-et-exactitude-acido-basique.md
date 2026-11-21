# ADR-0016 — PWA en sous-chemin, exactitude acido-basique et révision transverse 0.11.1

- **Statut** : acceptée
- **Date** : 2026-11-15
- **Version** : 0.11.1
- **Remplace** : rien (complète [ADR-0013](0013-labo-de-chimie-virtuel.md) sur le modèle de pH et [ADR-0015](0015-biolab-schemas-scenarios-atlas.md) sur la description de BioLab)

## Contexte

L'application est publiée non pas à la racine d'un domaine mais sous le sous-chemin
`/nexus-lab/app/` du portail Arkanos (`VITE_BASE=/nexus-lab/app/`, workflow
`nexus-publish.yml`). Le retour d'usage signalait que « certaines fonctions ne fonctionnent pas »
sans préciser lesquelles. Un audit complet a donc été conduit, en trois angles : moteurs
scientifiques, interface, et artefact publié.

L'audit a isolé quatre défauts de nature différente :

1. **Le service worker était enregistré hors périmètre.** `vite-plugin-pwa` n'était pas configuré
   avec `base`/`scope` explicites : le bundle généré appelait
   `new Workbox("/sw.js", { scope: "/" })`. Or l'application est servie depuis
   `/nexus-lab/app/` ; l'enregistrement visait la racine du portail, donc un fichier inexistant à
   cet emplacement, et un périmètre qui n'aurait jamais couvert les pages de l'application. Le mode
   hors ligne, l'installation PWA et la détection de mise à jour étaient de fait inopérants.
2. **Le pH des électrolytes forts était faux de 0,30 unité.** L'ion spectateur d'une espèce forte
   (Cl⁻ de HCl, Na⁺ de NaOH) était injecté deux fois dans l'électroneutralité : une fois via
   `SPECIES_FIXED_CHARGE`, une fois via la boucle « espèce forte ». HCl 0,1 mol/L donnait pH 0,70
   au lieu de 1,00 ; NaOH 0,1 mol/L, 13,30 au lieu de 13,00. Les couples faibles étant justes, le
   défaut ne se voyait que sur les solutions d'électrolytes forts — précisément celles qu'un
   utilisateur teste en premier.
3. **La conductivité était divisée par 100.** Un facteur `0,1` multiplicatif s'ajoutait au facteur
   10 des mobilités relatives. HCl 0,1 mol/L affichait 0,78 mS/cm au lieu de ≈ 42,6 mS/cm.
   S'y ajoutait une seconde erreur de modèle : les ions des couples faibles étaient comptés comme
   totalement dissociés, ce qui aurait surestimé un acide faible d'un facteur ≈ 50 une fois le
   facteur d'échelle corrigé.
4. **Des parcours d'interface terminaux morts** : le bouton « Comparer » restait cliquable sous
   deux sélections (`aria-disabled` sur un `Link`, sans neutralisation du clic) et menait à une
   page vide ; le journal d'expériences de l'accueil affichait des comptes rendus **sans aucun
   moyen de les supprimer ni de les rouvrir**, jusqu'à saturation à 25 entrées ; trois exports
   (PDB, CSV BioLab, MOL de maille) étaient servis en `application/json`.

## Décision

1. **La configuration PWA suit le point de montage.** `base` et `scope` de `VitePWA` sont dérivés
   de `VITE_BASE` (variable déjà utilisée par `base` de Vite). Le comportement reste identique pour
   un déploiement à la racine (`/sw.js`, `scope: "/"`), et devient correct pour le portail
   (`/nexus-lab/app/sw.js`, `scope: "/nexus-lab/app/"`). Le chemin est vérifié dans les deux
   configurations à chaque build de release.
2. **Une seule source de charge par espèce.** La boucle « espèce forte » n'ajoute plus aucune
   charge : `SPECIES_FIXED_CHARGE` demeure l'unique table des ions spectateurs, et `computePh`
   traite H₃O⁺/HO⁻ par son terme `Kw/x`. Si une espèce forte n'a pas d'ion déclaré, le moteur émet
   un **avertissement explicite** au lieu d'inventer une charge — la règle « aucune valeur
   inventée » prime sur la continuité numérique.
3. **Conductivité en unités SI homogènes.** `IONIC_MOBILITY` stocke Λ/10, où Λ désigne la
   conductivité ionique limite à 25 °C en S·cm²·mol⁻¹ (H₃O⁺ 350, HO⁻ 199, Cl⁻ 76,1, Na⁺ 50,1). La
   formule appliquée est σ (mS/cm) = Σ c_i · |z_i| · Λ_i, avec c_i pondérée par la fraction
   dissociée pour les couples faibles (`dissociatedFraction` pour un acide, son complément pour une
   base). Aucun facteur d'échelle caché ne subsiste.
4. **Les actions terminales doivent être honnêtes.** Un contrôle indisponible est un `button`
   `disabled`, pas un lien neutralisé par attribut. Toute donnée persistée doit être révocable
   depuis l'écran où elle apparaît. Tout export binaire ou tabulaire déclare son type MIME réel.

## Conséquences

- **Positives** : les valeurs affichées par le labo de chimie deviennent physiquement exactes là où
  elles étaient fausses (pH ±0,01, conductivités aux ordres de grandeur mesurés) ; la PWA publiée
  gagne réellement le mode hors ligne, l'installation et la mise à jour ; l'utilisateur peut
  nettoyer son journal et ne rencontre plus de cul-de-sac de navigation ; les fichiers exportés
  s'ouvrent dans les logiciels attendus.
- **Négatives / coûts** : deux valeurs de référence changent d'ordre de grandeur (conductivités) —
  tout document pédagogique antérieur citant 0,78 mS/cm pour HCl 0,1 mol/L est obsolète. Les
  seuils de test `toBeCloseTo(..., 1)` sur le pH ont dû être resserrés, ce qui durcit la suite.
- **Neutres** : aucune structure de module ni aucun contrat de moteur n'est modifié ; le schéma
  IndexedDB reste en v3 ; le registre des moteurs garde ses neuf entrées.

## Vérifications

- `packages/wetlab-engine` : nouveau test « ne double pas la charge des électrolytes forts »
  (pH exacts à 0,01, bornes de conductivité physiques, équivalence acide fort / base forte).
- `apps/web` : deux tests d'interface 0.11.1 (comparaison inactive puis active, suppression
  effective d'une expérience du journal).
- Build de release dans les deux configurations (`VITE_BASE` absent puis `/nexus-lab/app/`) avec
  inspection du chemin de service worker généré.
- `typecheck` 13/13, **260 tests** (31 fichiers), `build` PWA à 107 entrées précachées.

## Suites envisagées

- Vérification manuelle sur téléphone et ordinateur réels (installation, hors ligne, gestes 3D,
  lecteur d'écran), toujours ouverte faute de navigateur dans l'environnement de développement.
- Extrapolation de la conductivité au-delà de 0,1 mol/L : la loi de Kohlrausch simplifiée reste
  explicitement hors domaine (aucun coefficient d'activité).
