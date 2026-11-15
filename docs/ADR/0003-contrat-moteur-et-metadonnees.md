# ADR-0003 — Contrat `ScientificEngine` et métadonnées de calcul obligatoires

- **Statut** : acceptée — 2026-11-14
- **Portée** : moteurs scientifiques, traçabilité des résultats

## Contexte

Le cahier des charges impose des niveaux de calcul explicites L0–L4 (§6.1), des métadonnées obligatoires pour tout résultat (`calculationId`, `engine`, `engineVersion`, `method`, `modelLevel`, `status`, `inputHash` SHA-256, `units`, `assumptions`, `limitations`, `warnings`, `createdAt`, `durationMs`) et une interface commune `ScientificEngine` (§6.2). En 0.1.0, les fonctions `molarMass`, `parseMolecule`, `validateStructure` renvoyaient un `Result<T>` sans ces métadonnées.

## Décision

1. Créer `packages/simulation-contracts` (`@nexus-lab/simulation-contracts`) contenant : `ModelLevel`, `CalculationStatus`, `CalculationMetadata`, `ScientificEngine<I,O>` (`isAvailable`, `validateInput`, `run`), `EngineResult`, `EngineRegistry`, utilitaires `startMetadata`/`finishMetadata`/`isCompleteMetadata`, `stableStringify` + `sha256Hex` (Web Crypto ; si indisponible, la valeur sentinelle `sha256-unavailable` est écrite — **jamais une empreinte inventée**), `plannedEngine()`.
2. **Envelopper, pas réécrire** : les modèles validés en 0.1.0 (`formula-v1`, `mass-v1`, `parser-v1`, `validator-v1`) restent la source de vérité ; `apps/web/src/scientific/engines/massEngine.ts` et `structureEngine.ts` les exposent sous le contrat et y ajoutent méthode, hypothèses, limites et avertissements (ex. éléments sans masse atomique standard IUPAC).
3. Un moteur prévu mais non intégré (RDKit.js, équilibrage) est enregistré via `plannedEngine()` : `isAvailable() === false`, `run()` → `unsupported` avec métadonnées complètes. Il n'existe aucun chemin de code produisant une approximation « à la place » d'un moteur absent (principe §0.2-10 et règle « ne jamais coder une approximation présentée comme équivalente à un moteur validé »).
4. L'interface affiche les métadonnées de chaque résultat (`CalculationMeta`) : moteur, version, niveau, méthode, unités, hypothèses, limites, avertissements, statut, durée, empreinte.

## Conséquences

- Chaque nouveau calcul visible doit passer par un moteur enregistré ; un test vérifie que la liste des moteurs « disponibles » est exactement `OPERATIONAL_ENGINE_IDS`.
- Les versions de moteurs (`nexus-mass 1.0.0`, `nexus-structure-check 1.0.0`) évoluent indépendamment de l'application ; un changement de résultat pour une même entrée exige une version majeure de moteur et une entrée dans `SCIENTIFIC_MODELS.md`.
- L'exécution asynchrone en Web Worker (§6.3) n'est pas encore nécessaire : les moteurs actuels s'exécutent en < 5 ms. Le contrat (`run` asynchrone, `AbortSignal` dans `EngineContext`, statuts `pending/running/cancelled`) est prêt pour le premier moteur coûteux (RDKit.js, phase 2).
