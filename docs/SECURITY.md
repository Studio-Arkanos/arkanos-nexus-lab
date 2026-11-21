# SECURITY — règles de sécurité et validation des entrées (NEXUS LAB 0.9.0)

## 1. Sécurité par conception (contenu)

NEXUS LAB est un outil pédagogique. Les règles suivantes s'appliquent à l'interface, aux données embarquées, aux moteurs, aux imports/exports et à tout futur assistant ou backend :

- **Jamais** de recette, de quantité pratique, de condition opératoire (température, pression, durée, concentration), d'étape de synthèse, de purification ou de concentration, d'instruction de manipulation ou d'élimination.
- **Jamais** de données sur des substances dangereuses ou réglementées au-delà de leur identité chimique publique ; aucune donnée de toxicité, de dosage ou d'administration ; aucun conseil médical.
- **Reaction Engine & Virtual Lab (Phase 3)** : garde-fou explicite dans `packages/reaction-engine/src/safety.ts` bloquant dès le parsing toute espèce explosive, toxique ou réglementée ainsi que toute requête opératoire (`synthèse`, `recette`, `protocole`, `purifier`, `concentrer`, …) ; distinction permanente entre équilibrage mathématique et faisabilité expérimentale ; avertissements explicites contre toute transposition réelle des valeurs simulées.
- **BioLab (Phase 4)** : garde-fou explicite dans `packages/biolab-engine/src/safety.ts` bloquant avant exécution toute mention d'agent pathogène, toxine, modification génétique (`CRISPR`, clonage, plasmide, vecteur viral), culture cellulaire, posologie ou diagnostic clinique. Seuls des scénarios pédagogiques abstraits prédéfinis et des séquences `A/T/G/C` ≤ 90 nt sont autorisés ; aucun test libre de composé sur organisme n'existe dans BioLab (ce cas d'usage est explicitement délégué au Labo de chimie, §1 ci-dessous).
- **Materials Lab (Phase 4)** : refus strict d'extrapoler toute propriété mécanique, électrique ou thermique macroscopique à partir d'une seule maille cristalline ; les propriétés absentes ou sans objet sont conservées `null`.
- **Labo de chimie (Phase 6)** : liste **fermée** de 22 espèces courantes et inoffensives (eau, acides faibles usuels, carbonate/hydrogénocarbonate, éthanol, ions métalliques de démonstration) ; aucune substance explosive, toxique, inflammable réglementée ou réglementée n'est proposable, et aucune quantité pratique, condition opératoire ou étape de synthèse n'est jamais affichée. Les mélanges ne sont calculés qu'à l'équilibre (25 °C, volumes additifs). L'« effet sur organisme » est une **fonction mathématique bornée** (`organism-response-v1`) appliquée à 4 organismes *modèles* (paramécie, daphnie, levure, plantule) : elle ne produit ni toxicité, ni DL50, ni dose létale, ni donnée écotoxicologique, et chaque résultat porte un avertissement explicite. L'export MOL du motif est étiqueté comme schéma et non comme structure validée.
- **NEXUS AI (Phase 5)** : garde-fou unifié dans `packages/assistant-engine/src/safety.ts` bloquant dès la requête en langage naturel toute demande opératoire, substance dangereuse, pathogène, modification génétique, posologie, diagnostic médical ou contournement de sécurité ; connecteur IA distant facultatif strictement désactivé par défaut et à clé conservée uniquement en mémoire de session.
- La bibliothèque moléculaire est une **liste fermée** de 30 composés courants (eau, gaz atmosphériques, hydrocarbures simples, biomolécules, médicaments grand public identifiés par leur seule fiche PubChem). Toute extension passe par une revue de la liste `LIBRARY` dans `scripts/fetch-molecules.mjs`.
- Les textes d'interface rappellent ces limites (bandeau de sécurité dans Paramètres › À propos, notices « ne constitue pas une validation expérimentale »).

## 2. Modèle de menace

| Risque | Mesure |
|---|---|
| Injection de contenu via un projet importé (JSON) | validation stricte de structure, types, bornes et références (`validateProjectImport`) ; champs inconnus ignorés ; JSON jamais exécuté ; taille max 2 Mio ; bundle ≤ 200 projets |
| XSS via notes/titres ou rendu SVG | rendu exclusivement en texte (React échappe), aucun `dangerouslySetInnerHTML` dans le code applicatif (la prévisualisation SVG RDKit passe par `<img src="data:image/svg+xml;charset=utf-8,...">`) ; caractères de contrôle supprimés (`sanitizeText`) |
| Dépassement de quota IndexedDB | détection `QuotaExceededError` → `Result.fail("QUOTA")` → message explicite, aucune perte silencieuse |
| Dépendance tierce compromise | versions épinglées exactes dans `package.json`, `pnpm-lock.yaml` versionné, aucun CDN à l'exécution (polices, scripts et `RDKit_minimal.wasm` auto-hébergés) |
| Fuite de données | pas de suivi ni de cookies ; les seules requêtes réseau sortantes sont manuelles (liens PubChem, recherche PubChem optionnelle dans Molecule Studio avec timeout/quota, ou sync Arkanos ONE ID explicitement configurée et activée) |
| Service worker obsolète ou cassé | `registerType: "prompt"` (mise à jour sur action utilisateur), `clientsClaim`/`skipWaiting` au moment choisi, bouton « Vider les caches » dans Paramètres |
| Fichiers moléculaires malveillants (import SMILES / MOL / SDF) | taille max 2 Mio dans l'UI ; parseur synchrone L1 (`parseSdf`) borné à 2 000 atomes ; moteur RDKit.js L2 isolé en Web Worker avec capture d'erreurs, timeout et annulation `AbortSignal` |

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
| Verrerie et espèces du Labo (`/labo`) | identifiants résolus dans `VESSELS` / `SPECIES` (listes fermées) ; volumes et concentrations bornés (0–500 mL par versement, 0–5 mol/L, total 2 000 mL) puis `NaN`/`Infinity` rejetés ; espèce inconnue écartée et avertissement ajouté ; formule de l'atelier limitée aux 118 éléments du répertoire, 99 atomes par élément et 1 200 atomes au total (interface) |
| Organisme modèle (`/labo`) | identifiant `modelOrganismId` résolu dans `MODEL_ORGANISMS` (4 entrées) ; aucun champ libre (pas de nom d'espèce, de pathogène ni de dose) |

## 4. Données personnelles

- Aucun compte, aucune collecte. Le seul champ libre à caractère personnel est le « nom d'accueil » optionnel, stocké localement.
- « Supprimer toutes les données locales » (Paramètres) efface projets, historique et caches après confirmation.
- Les exports sont des fichiers produits à la demande de l'utilisateur ; NEXUS LAB n'en conserve pas de copie.

## 5. Points d'attention connus

- **3Dmol.js et WebAssembly (RDKit.js)** : `3Dmol.js` contient un appel `eval` sur un chemin de rappel interne inutilisé par NEXUS LAB ; de son côté, RDKit.js nécessite `'wasm-unsafe-eval'` et `worker-src 'self'` pour compiler `RDKit_minimal.wasm` dans un Web Worker. Ne pas activer `'unsafe-eval'` JavaScript en production. Voir le guide complet des en-têtes dans [`docs/DEPLOYMENT_CSP.md`](DEPLOYMENT_CSP.md).
- Les en-têtes HTTP de sécurité (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) relèvent de l'hébergeur et sont documentés avec exemples Nginx / statique dans `docs/DEPLOYMENT_CSP.md`.
- Aucune signature des exports : un fichier de projet ou une structure moléculaire importée est re-validée intégralement sans jamais être exécutée.

## 6. Signalement

Signaler toute faille ou tout contenu contraire aux règles ci-dessus à l'équipe Studio-Arkanos (canal à préciser avant la première publication). Ne pas publier de détails exploitables avant correction.
