# ADR-0004 — Registre de modules à statut vérifié à l'exécution

- **Statut** : acceptée — 2026-11-14
- **Portée** : interface, modularité

## Contexte

Le cahier des charges (§3.3) exige qu'un module déclare un manifeste (identifiant, version, capacités, dépendances, statut `available | experimental | planned | disabled`, prérequis de plateforme, limites) et que **l'interface n'affiche jamais un module comme disponible si son moteur n'est pas opérationnel**. En 0.1.0 le statut était un simple booléen `available` dans la navigation.

## Décision

1. Type `ModuleManifest` dans `@nexus-lab/domain` ; registre `apps/web/src/app/modules.ts` (liste fermée `MODULES`).
2. `resolveModuleStatus(manifest, engines, capabilities)` calcule le **statut effectif** : un module `available`/`experimental` dont un moteur requis répond `isAvailable() === false`, ou dont une capacité de plateforme obligatoire manque (`indexedDb`, `webgl`, `wasm`, `serviceWorker`, `online`), devient `disabled` ; un module `planned` n'est jamais promu.
3. L'accueil et les Paramètres lisent ce statut effectif (`useModules()`), pas la déclaration. Les Paramètres listent aussi les moteurs (nom, identifiant, version, niveau, disponibilité, note).
4. Les prérequis de plateforme concernent **l'ensemble** du module : la 3D n'est pas un prérequis du module Molécules (repli 2D explicite), donc `webgl` n'y figure pas.

## Conséquences

- Ajouter un module = ajouter une entrée `MODULES` + une route + des libellés ; les tests (`modules.test.ts`) vérifient l'unicité des identifiants, la dégradation et l'absence de promotion des modules prévus.
- La navigation (`NAV_ITEMS`) conserve pour l'instant son drapeau `available` pour l'ordre et l'icône ; il sera remplacé par le registre lors de l'extraction de `packages/ui`.
