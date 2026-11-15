# TECHNICAL_SPEC — NEXUS LAB 0.3.0

Spécification technique **de l'existant** (ce document décrit ce qui est implémenté et vérifié à la version 0.3.0 ; la cible complète est le cahier des charges technique v1.0 ; les écarts sont listés en §10). Documents liés : `docs/ARCHITECTURE.md`, `docs/SCIENTIFIC_MODELS.md`, `docs/DATA_SOURCES.md`, `docs/SECURITY.md`, `docs/ROADMAP.md`, `docs/ADR/`.

## 1. Périmètre et plateformes

| Plateforme | État 0.3.0 | Vérification |
|---|---|---|
| Web (navigateurs evergreen) | livrée | `pnpm build` + tests automatisés ; vérification manuelle navigateur recommandée |
| PWA installable, hors ligne | livrée (build de production) | service worker généré ; **non testé dans un navigateur réel depuis l'environnement de développement** (procédure README §6) |
| Android (Capacitor), ARMv7 | **non livrée** | aucun SDK Android disponible — ADR-0005 |
| Windows / Linux (Tauri 2) | **non livrée** | aucune chaîne Rust disponible — ADR-0005 |
| API FastAPI `/api/v1` | **non livrée** (facultative) | — |

## 2. Pile technique (versions verrouillées dans `pnpm-lock.yaml`)

| Rôle | Paquet | Version | Licence | Justification |
|---|---|---|---|---|
| Gestionnaire | pnpm (corepack) | 10.34.9 | MIT | workspaces, résolution stricte (§4.7) |
| Langage | typescript | 5.9.3 | Apache-2.0 | dernière 5.x ; TS 7 (Go) non adopté : écosystème Vite/Vitest non aligné |
| UI | react, react-dom | 19.3.1 | MIT | — |
| Routage | react-router-dom | 7.18.5 | MIT | — |
| Build | vite | 8.3.8 (Rolldown) | MIT | — |
| Plugin React | @vitejs/plugin-react | 6.3.0 | MIT | — |
| PWA | vite-plugin-pwa + workbox-window | 2.0.0 / 7.4.1 | MIT | `workbox-window` déclaré explicitement (résolution stricte pnpm) |
| IndexedDB | idb | 8.0.4 | ISC | — |
| 3D | 3dmol | 2.5.5 | BSD-3-Clause | chargé à la demande via l'adaptateur `viewer3d/engine3dmol.ts` (3 tentatives) ; contient un `eval` direct (CSP : repli 2D expliqué + « Réessayer ») |
| Polices | @fontsource/orbitron, rajdhani, share-tech-mono | 5.3.0 | SIL OFL 1.1 | auto-hébergées, aucun CDN |
| Tests | vitest, happy-dom, fake-indexeddb | 4.1.12 / 21.0.4 / 6.2.8 | MIT / MIT / Apache-2.0 | Node 20 → vitest 4, happy-dom (jsdom 31 exige Node ≥ 22) |

Non introduits (candidats du cahier des charges, à justifier par un besoin réel) : Zod, Zustand, TanStack Query, RDKit.js, Three.js, Capacitor, Tauri, FastAPI.

Prérequis : Node ≥ 20.19, pnpm ≥ 10 (`engines` + `engine-strict`).

## 3. Structure du dépôt

Voir `docs/ARCHITECTURE.md` §2–§3 et ADR-0001. Résumé : `apps/web` (application), `packages/domain`, `packages/simulation-contracts`, `scientific-data/`, `scripts/`, `docs/`.

## 4. Contrats de calcul (cahier des charges §6)

### 4.1 Niveaux

`L0` visualisation/illustration · `L1` calcul déterministe simple · `L2` chimio-informatique · `L3` modèle physique simplifié · `L4` calcul avancé ou distant. Chaque moteur déclare son niveau ; l'interface l'affiche.

### 4.2 Métadonnées obligatoires (`CalculationMetadata`)

```ts
interface CalculationMetadata {
  calculationId: string;      // UUID v4 (crypto.randomUUID, repli horodaté identifiable)
  engine: string;             // ex. "nexus-mass"
  engineVersion: string;      // SemVer du moteur, indépendant de l'application
  method: string;             // description lisible de la méthode
  modelLevel: ModelLevel;     // L0..L4
  status: "pending" | "running" | "completed" | "cancelled" | "error" | "unsupported";
  inputHash: string;          // SHA-256 hex de stableStringify(input) ; "sha256-unavailable" si Web Crypto absent
  units: Record<string, string>;
  assumptions: string[];
  limitations: string[];
  warnings: string[];
  createdAt: string;          // ISO 8601
  durationMs: number;
}
```

### 4.3 Interface `ScientificEngine<I, O>`

`id`, `version`, `name`, `modelLevel`, `capabilities`, `isAvailable(): Promise<boolean>`, `validateInput(input): ValidationResult`, `run(input, context?): Promise<EngineResult<O>>` avec `EngineContext { locale?, profile?, signal?, now? }`.

`EngineResult<O>` = `{ ok: true, value, metadata }` | `{ ok: false, error, unsupported, metadata }`. Les métadonnées sont présentes **dans les deux cas**.

### 4.4 Moteurs livrés

| id | version | niveau | entrée | sortie | garanties |
|---|---|---|---|---|---|
| `nexus-mass` | 1.0.0 | L1 | `{ formula: string }` (≤ 200 caractères) | `MolarMassResult` (g/mol, 3 décimales, contributions) | refus explicite si masse atomique absente ; avertissement si élément sans masse atomique standard IUPAC ; charge ignorée signalée |
| `nexus-structure-check` | 1.0.0 | L1 | `{ text: string, format?: MoleculeFormat }` (≤ 2 Mio) | `StructuralValidation` | SDF/MOL V2000 uniquement ; valence/aromaticité/stéréo **non pris en charge** |

Moteurs enregistrés comme **prévus** (toujours indisponibles) : `rdkit-js` (L2, phase 2), `equation-balancer` (L1, phase 3).

### 4.5 Exécution asynchrone (§6.3)

Les moteurs actuels s'exécutent en moins de 5 ms sur le fil principal ; le contrat est asynchrone et accepte un `AbortSignal`. Le passage en Web Worker est obligatoire pour tout moteur dont l'exécution dépasse 50 ms (premier cas attendu : RDKit.js).

## 5. Données et stockage (§7, §8)

- **Entités locales** : `Project`, `HistoryEntry`, `Preferences` (voir `docs/ARCHITECTURE.md` §7). Identifiants UUID, dates ISO 8601, `schemaVersion` sur les projets et les exports.
- **Formats d'échange** : `nexus-lab.project` (un projet) et `nexus-lab.projects-bundle` (≤ 200 projets), JSON validé strictement à l'import (types, bornes, 2 Mio max), jamais exécuté.
- **Migration de schéma** (politique) : toute évolution incompatible du schéma IndexedDB incrémente la version de base ; la fonction `upgrade` migre store par store ; avant migration, un export automatique du contenu (bundle) est proposé à l'utilisateur ; les préférences sont lues via `normalizePreferences()` (tolérant). État 0.2.0 : base version 1, aucune migration exécutée à ce jour.
- **Abstraction de stockage** : les stores (`projectStore`, `historyStore`, `settingsStore`) sont les seules portes d'accès à IndexedDB ; aucune requête IndexedDB dans les composants. L'extraction en `packages/storage` est prévue au second backend (ADR-0001).

## 6. Données scientifiques (§9)

- Jeux embarqués : `nexus-lab.elements` (118 éléments, PubChem, version 2026-11-14) ; `nexus-lab.molecules.initial-library` (30 composés, PubChem, version 2026-11-14).
- Provenance : chaque jeu porte `source` (fournisseur, URL, licence, date) ; chaque fiche molécule porte `provenance[]` ; les manifestes (`scientific-data/manifests/`) ajoutent transformations, état de vérification (`automated-checks`), politique de débit PubChem et empreintes SHA-256 (test `datasets.test.ts`).
- Politique PubChem : récupération **à la construction uniquement**, séquentielle, ≤ 5 requêtes/s ; aucune requête pendant la navigation dans cette version ; la recherche en ligne optionnelle (phase 2) passera par un `ScientificDataProvider` avec cache daté.
- Statuts de valeur : PubChem → `database` ; géométrie 3D PubChem → `computed` ; géométries expérimentales (re NIST, a COD) → `measured`, ce qui en est déduit (structures construites de H₂/NaCl, a/2, longueur de liaison affichée, mesures interactives) → `computed` ; rayons ioniques Shannon → `database` ; modèle de Bohr → `illustrative` ; valeur absente → `unknown` (« donnée indisponible »).

## 7. Modules (§3.3, §5)

Registre `apps/web/src/app/modules.ts` ; statut effectif résolu à l'exécution (ADR-0004). Tableau dans `docs/ARCHITECTURE.md` §5.

## 8. Performance (§12)

- Profils Essentiel / Standard / Avancé : détection (`capabilities.ts`), recommandation déterministe, choix manuel persistant. Effets implémentés (`PROFILE_EFFECTS`) : Essentiel → fiche ouverte en 2D (3D à la demande), sans anticrénelage ni effets 3D ; Standard/Avancé → 3D automatique, anticrénelage, occlusion ambiante + contours (ADR-0006 mis à jour, ADR-0007).
- Visualiseur 3D : un seul rendu coûteux au chargement (vue « maison » calculée avant les styles ; observateurs de taille de 3Dmol.js remplacés par un observateur gardé) ; mesuré en WebGL logiciel (Chromium sans écran, 2 cœurs) : ≈ 2 s par fiche avec effets, ≈ 0,5 s sans ; tas JS stable (32 Mo) sur 12 fiches successives ; 30/30 fiches rendues en 3D sans erreur console (sondage automatisé, non versionné).
- Budget : chunk React 256 Ko (81 Ko gzip) ; 3Dmol 574 Ko (164 Ko gzip) différé ; précache ≈ 1,78 Mo (86 entrées). Aucune mesure sur appareil réel n'est disponible : **les indicateurs §19 (temps de démarrage, fluidité ARMv7) ne sont pas mesurés**.

## 9. Sécurité (§10)

Voir `docs/SECURITY.md`. Points clés : aucun secret côté client ; aucune connexion sortante pendant la navigation ; import JSON validé ; limites de taille ; aucun contenu de type protocole/quantité/condition opératoire dans les données ni dans l'interface ; CSP recommandée documentée (3Dmol → repli 2D si `unsafe-eval` refusé).

## 10. Écarts connus avec le cahier des charges (à la date du 2026-11-14)

| Exigence | État | Référence |
|---|---|---|
| Arborescence complète §3.2 | partielle (2 paquets, 1 application) | ADR-0001, ARCHITECTURE §6 |
| Android / bureau | non construits | ADR-0005 |
| Web Workers pour calculs | non nécessaires encore (moteurs < 5 ms) | §4.5 |
| `ScientificDataProvider` | non implémenté (données au build) | ROADMAP phase 2 |
| `packages/storage` | abstraction locale, non extraite | §5 |
| API `/api/v1` | non livrée (facultative) | ROADMAP phase 5 |
| Locale `en` | déclarée indisponible dans l'interface | ROADMAP |
| Jeux de données de test avec incertitudes (§13.2) | valeurs de référence PubChem avec arrondi documenté ; pas d'incertitudes publiées par la source | SCIENTIFIC_MODELS |
| Mesures de performance §19 | non mesurées | §8 |
