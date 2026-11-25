# Audit — transformation du mode ETUDE (phase 0)

**Date :** 2026-11-15
**Objet :** rapport d'audit exigé par `PROMPT D'IMPLÉMENTATION — NEXUS LAB ETUDE.md` §3.4, avant toute modification.
**Règle appliquée :** aucun fichier n'a été modifié pour produire ce rapport.

---

## 0. Avertissement préalable — trois contradictions à trancher avant de coder

Le brief contient trois points incompatibles avec l'état actuel du dépôt. Ils ne sont pas des
détails : chacun détermine l'architecture.

### 0.1. Le brief exige l'inverse de la décision prise deux jours plus tôt

`nexus_lab-mode etude.md` §2 décrit un environnement complet (dashboard, curriculums, leçons,
exercices, évaluations, révision espacée, assistant, espace personnel, progression).
`PROMPT D'IMPLÉMENTATION` §3 impose d'auditer « le mode ETUDE actuel » et de le faire évoluer
**sans le détruire**.

Or le mode Étude a été **volontairement mis en pause** le 2026-11-15 (ADR 0022, branche
`arena/b2cb0527`, PR #15 non fusionnée) : entrée de menu retirée, route `/etude` remplacée par un
écran de pause, statut `paused`.

**Conséquence : il n'y a rien à auditer « dans l'application » — le module est hors ligne.** Le code
existe, il est complet et testé, mais il n'est pas accessible. Le brief suppose un module actif.

### 0.2. Le brief cible la chimie ; le module actuel est générique

Les trois parcours existants couvrent atomes/molécules (chimie), équilibrage de réactions (chimie) et
chute libre (**physique**). Le brief veut **chimie uniquement**, Seconde → Terminale, référentiel
international adapté. Les trois parcours actuels sont de niveau collège/lycée, sans découpage par
classe ni par domaine.

### 0.3. Le brief suppose Supabase comme source de contenus ; ce dépôt n'a qu'un schéma de projets

Le brief cite des tables `study_curricula`, `study_lessons`, `study_progress`, etc., et demande
« d'examiner les tables et RPC existantes ». **État réel** : deux migrations seulement
(`nexus_lab_0001_projects`, `nexus_lab_0002_sync_result`), qui ne concernent que la synchronisation
explicite des **projets**. Aucune table pédagogique, aucune RPC Étude.

Le schéma cible est donc à **créer intégralement** — et le brief lui-même (§9.2) précise que sa liste
d'entités est « indicative » et qu'il ne faut pas créer une table si l'existant suffit. L'existant ne
suffit pas : il n'y a rien.

---

## 1. Architecture actuelle du mode Étude

| Élément | État |
| --- | --- |
| Route | `/etude`, `/etude/:pathId`, `/etude/:pathIndex` — **désactivées** (écran de pause) |
| Page | `apps/web/src/features/study/StudyPage.tsx` (362 lignes) |
| Contenu des parcours | `packages/physics-engine/src/study/studyPath.ts` (419 lignes) |
| Styles | `apps/web/src/features/study/study.css` |
| Écran de pause | `apps/web/src/features/study/StudyPausedNotice.tsx` |
| Statut registre | `MODULES` → `status: "paused"` ; `NAV_ITEMS` → `available: false` |
| Tests | `study.test.tsx` (7), `studyPaused.test.tsx` (5) |

**Incohérence d'architecture à corriger** : les parcours Étude vivent dans `@nexus-lab/physics-engine`,
dont les seules dépendances sont `simulation-contracts`. Un moteur de physique héberge donc du contenu
pédagogique **de chimie**. C'est un défaut de classement : le jour où un parcours de biologie est
ajouté, il n'y a plus de moteur légitime pour l'accueillir.

---

## 2. Fonctionnalités déjà disponibles

| Fonction | Où | Réutilisable pour ETUDE ? |
| --- | --- | --- |
| Parcours guidés (3) | `studyPath.ts` | Oui, comme **modèle de données**, pas comme contenu cible |
| Trois niveaux de lecture | `StudyPage.tsx` | Oui, directement |
| Défis vérifiés par calcul | `physics-engine`, `reaction-engine` | Oui — c'est le point fort existant |
| Table périodique (118 éléments) | `scientific-data/periodic-table/` | Oui |
| 30 molécules documentées | `scientific-data/reference-compounds/` | Oui |
| 14 réactions cataloguées | `reaction-engine` | Oui |
| Équilibrage d'équations (BigInt exact) | `reaction-engine` (`equation-balancer 1.0.0`) | Oui — cœur du programme de Seconde |
| Calculs de masse molaire, moles, stœchiométrie | `chemistry` (`mass`, `formula`) | Oui |
| Géométrie moléculaire 3D | `chemistry` (`geometry3d`), `Viewer3D` | Oui |
| Labo virtuel (5 expériences) | `wetlab-engine` | Oui |
| Métadonnées de calcul obligatoires | `CalculationMeta`, `simulation-contracts` | **À conserver absolument** |
| Mode hors ligne | Workbox + IndexedDB `nexus-lab` v3 | Oui, avec extension du schéma |

**Ce qui n'existe pas et est demandé par le brief** : curriculums structurés, leçons rédigées,
exercices avec correction pédagogique, évaluations, progression persistée, révision espacée,
diagnostic, assistant contextuel, espace personnel.

---

## 3. Composants réutilisables

`Panel`, `Badge`, `Notice`, `Icon`, `Loading`, `useToast`, `CalculationMeta`, `Viewer2D`, `Viewer3D`,
`PreferencesProvider` (niveaux de lecture), `useDict` (i18n FR), `useModules`, `NavLink`.

Conventions à respecter : paquets de calcul pur dans `packages/*`, données dans `scientific-data/`,
chargement paresseux par `import.meta.glob` (précédent : `moleculeRepository`, `atlasCatalog`),
i18n en français par clés dans `i18n/fr.ts`.

---

## 4. Moteurs scientifiques exploitables

| Moteur | Identifiant | Usage pédagogique |
| --- | --- | --- |
| Équilibrage d'équations | `equation-balancer` | Seconde : équations, conservation |
| Labo virtuel | `wetlab-simulator` | Solutions, dilutions, titrages |
| Réaction | `nexus-reaction` | Transformations chimiques |
| Masse / moles | `nexus-mass` | Quantité de matière |
| Structure | `nexus-structure-check` | Géométrie, liaisons |
| Physique | `nexus-mechanics` | (hors discipline cible) |
| Assistant | `nexus-assistant` | Aide contextuelle locale |
| BioLab | `nexus-biolab` | (hors discipline cible) |

**Aucun moteur n'a besoin d'être créé pour la chimie de Seconde** : tout existe. Le travail est du
contenu et de l'organisation, pas du calcul.

---

## 5. Structures de données existantes

- **IndexedDB locale** `nexus-lab`, version **3** : `projects`, `history`, `settings`, `pubchemCache`.
  Aucun magasin pédagogique.
- **Supabase** : schéma `nexus_lab`, une table `projects`, RPC `nexus_projects_list` /
  `nexus_project_sync`, garde `identity.has_app_access('nexus_lab')`, RLS sur `owner_id = auth.uid()`.
- **Fichiers** : `scientific-data/` (atlas BioLab, table périodique, composés de référence, manifestes).
- **Préférences** : `storage/settings.ts`, dont le niveau de lecture (`discovery` / `lycee` / `superieur`).

---

## 6. Lacunes identifiées

1. Aucune hiérarchie programme → classe → domaine → chapitre → leçon.
2. Aucun contenu de cours (texte, formules, exemples résolus).
3. Aucun exercice à correction pédagogique (seuls des défis vérifiés par calcul existent).
4. Aucune évaluation, aucun suivi d'acquis.
5. Aucune révision espacée, aucun diagnostic initial.
6. Aucune persistance de progression (ni locale, ni distante).
7. Aucun rendu de formules chimiques et mathématiques (pas de KaTeX).
8. Aucune illustration chimique vérifiée (l'atlas BioLab est biologique).
9. Le contenu vit dans un paquet inadapté (`physics-engine`).

---

## 7. Modifications nécessaires (proposées, non appliquées)

| # | Modification | Risque |
| --- | --- | --- |
| 1 | Déplacer le contenu des parcours vers un paquet neutre `@nexus-lab/study-content` | Faible — déplacement mécanique, tests existants à suivre |
| 2 | Créer le modèle de curriculum (types + données JSON dans `scientific-data/`) | Nul |
| 3 | Ajouter un magasin IndexedDB `studyProgress` (version 4) | **Migration additive**, sans destruction |
| 4 | Créer les pages : curriculum, leçon, exercice, progression | Moyen — nouvelles routes |
| 5 | Intégrer un rendu de formules | Moyen — dépendance à justifier (poids) |
| 6 | Migrations Supabase pour les contenus partagés | **À valider séparément** — le brief l'exige |

---

## 8. Risques de régression

| Risque | Parades |
| --- | --- |
| Casser les 192 tests existants | Suite complète avant chaque étape |
| Migrer IndexedDB en perdant des données | Version 4 **additive**, aucune suppression de magasin, test de non-régression sur les données existantes |
| Toucher à l'authentification | **Interdit** par le brief — aucun changement prévu |
| Dupliquer un moteur | Interdit — tout calcul passe par les paquets existants |
| Réintroduire le module sans décision | La pause est une décision produit : la lever est un acte explicite |
| Alourdir le bundle | Chargement paresseux obligatoire, mesure du précache à chaque étape |

---

## 9. Plan d'intégration proposé

**Étape 0 — cette contradiction à trancher** : la pause. Voir §0.1.

**Étape 1 — Fondations sans contenu** (non destructif, réversible) :
types de curriculum, paquet `study-content`, réintégration du module avec une page d'accueil
structurée (classe → domaine → chapitre), sans aucune leçon rédigée.

**Étape 2 — Une leçon verticale complète**, pour valider la chaîne de bout en bout :
« Quantité de matière et mole » (Seconde, domaine C). Contenu, formule, exemple résolu, exercice
corrigé par le moteur `nexus-mass`, progression enregistrée localement.

**Étape 3 — Extension** aux autres chapitres de Seconde, puis Première, puis Terminale.

**Étape 4 — Évaluation et révision espacée**, une fois qu'il existe assez de contenu pour que ce soit
utile.

**Étape 5 — Synchronisation Supabase**, sur validation explicite séparée (migrations).

Justification de cet ordre : le brief exige la qualité avant la quantité, et interdit de publier du
contenu scientifique non vérifié. Une seule leçon complète et juste vaut mieux que trente squelettes.

---

## 10. Migrations nécessaires

**Aucune migration Supabase n'est nécessaire pour les étapes 1 à 4** : tout peut vivre en local
(fichiers versionnés + IndexedDB). Les migrations ne deviennent utiles que pour partager des contenus
entre appareils et comptes — ce que le brief place en phase ultérieure.

Une seule migration locale est prévue : IndexedDB **v3 → v4**, ajout du magasin `studyProgress`.
**Additive** : aucun magasin existant n'est touché, aucune donnée n'est supprimée.

---

## Ce qui bloque le démarrage

Rien de technique. Trois décisions produit :

1. **La pause** : la lève-t-on pour ce chantier, et sous quelle forme (module complet, ou section
   « Étude » repensée) ?
2. **Le périmètre de la première livraison** : une leçon verticale complète, ou la structure complète
   avec des contenus vides ?
3. **Les formules** : KaTeX (≈ 60 Kio gzip, licence MIT) ou rendu maison limité ?

Je n'ai modifié aucun fichier, conformément au §3.4 du brief.
