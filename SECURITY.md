# SECURITY — règles de sécurité et validation des entrées (NEXUS LAB 0.1.0)

## 1. Sécurité par conception (contenu)

NEXUS LAB est un outil pédagogique. Les règles suivantes s'appliquent à l'interface, aux données embarquées, aux moteurs, aux imports/exports et à tout futur assistant ou backend :

- **Jamais** de recette, de quantité, de condition opératoire (température, pression, durée, concentration), d'étape de synthèse, de purification ou de concentration, d'instruction de manipulation ou d'élimination.
- **Jamais** de données sur des substances dangereuses ou réglementées au-delà de leur identité chimique publique ; aucune donnée de toxicité, de dosage ou d'administration ; aucun conseil médical.
- Les futurs modules (réactions, laboratoire virtuel, BioLab) n'offriront que des **scénarios prédéfinis et abstraits** : pas d'expérimentation libre de composés sur des organismes, pas de procédure de modification génétique.
- La bibliothèque moléculaire est une **liste fermée** de 30 composés courants (eau, gaz atmosphériques, hydrocarbures simples, biomolécules, médicaments grand public identifiés par leur seule fiche PubChem). Toute extension passe par une revue de la liste `LIBRARY` dans `scripts/fetch-molecules.mjs`.
- Les textes d'interface rappellent ces limites (bandeau de sécurité dans Paramètres › À propos, notices « ne constitue pas une validation expérimentale »).

## 2. Modèle de menace

| Risque | Mesure |
|---|---|
| Injection de contenu via un projet importé (JSON) | validation stricte de structure, types, bornes et références (`validateProjectImport`) ; champs inconnus ignorés ; JSON jamais exécuté ; taille max 2 Mio ; bundle ≤ 200 projets |
| XSS via notes/titres | rendu exclusivement en texte (React échappe), aucun `dangerouslySetInnerHTML` dans le code applicatif ; caractères de contrôle supprimés (`sanitizeText`) |
| Dépassement de quota IndexedDB | détection `QuotaExceededError` → `Result.fail("QUOTA")` → message explicite, aucune perte silencieuse |
| Dépendance tierce compromise | versions épinglées exactes dans `package.json`, `package-lock.json` versionné, aucun CDN à l'exécution (polices et scripts auto-hébergés) |
| Fuite de données | pas de backend, pas de télémétrie, pas de cookies ; les seules requêtes réseau sortantes sont les liens PubChem ouverts volontairement (`rel="noopener noreferrer"`) |
| Service worker obsolète ou cassé | `registerType: "prompt"` (mise à jour sur action utilisateur), `clientsClaim`/`skipWaiting` au moment choisi, bouton « Vider les caches » dans Paramètres |
| Fichiers moléculaires malveillants (futur import) | `parseSdf` borne la lecture au premier enregistrement, rejette V3000 et toute incohérence ; `validateStructure` limite à 2 000 atomes |

## 3. Validation des entrées (état réel du code)

| Entrée | Validation |
|---|---|
| Recherche éléments / molécules | chaîne normalisée (accents retirés, minuscules), filtrage côté client uniquement |
| Numéro atomique dans l'URL (`/elements/:z`) | `Number()` puis recherche dans le répertoire ; inconnu → page « Élément introuvable » |
| Identifiant de molécule (`/molecules/:id`) | recherche dans l'index ; inconnu → « Molécule introuvable » ; import dynamique protégé par `Result` |
| Formule brute (calculateur) | grammaire stricte (`parseFormula`), messages d'erreur explicites, formes ambiguës refusées |
| Projet (titre, description, notes) | bornes 200 / 4 000 / 50 000 caractères, contrôle des caractères de contrôle |
| Import de projet | format `nexus-lab.project` ou `nexus-lab.projects-bundle`, schéma 1, dates ISO, `kind ∈ {element, molecule}`, références existantes dans les jeux de données, éléments invalides écartés et comptés |
| Préférences | valeurs énumérées (`fontScale`, `elementsView`, `moleculeStyle`, `locale`), fusion avec les valeurs par défaut |

## 4. Données personnelles

- Aucun compte, aucune collecte. Le seul champ libre à caractère personnel est le « nom d'accueil » optionnel, stocké localement.
- « Supprimer toutes les données locales » (Paramètres) efface projets, historique et caches après confirmation.
- Les exports sont des fichiers produits à la demande de l'utilisateur ; NEXUS LAB n'en conserve pas de copie.

## 5. Points d'attention connus

- **3Dmol.js contient un appel `eval` direct** (code interne de la bibliothèque, chemin de rappel non utilisé par NEXUS LAB). Conséquence : une politique CSP stricte sans `'unsafe-eval'` pourrait empêcher le chargement du chunk 3D ; la vue 2D resterait disponible. Une CSP sera définie lors du premier déploiement et le comportement vérifié ; à défaut, 3Dmol pourra être remplacé ou patché.
- Les en-têtes HTTP de sécurité (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) relèvent de l'hébergeur ; une configuration de référence sera fournie avec le guide de déploiement (phase 2).
- Aucune signature des exports : un fichier de projet peut être modifié hors de l'application ; l'import le re-valide intégralement.

## 6. Signalement

Signaler toute faille ou tout contenu contraire aux règles ci-dessus à l'équipe Studio-Arkanos (canal à préciser avant la première publication). Ne pas publier de détails exploitables avant correction.
