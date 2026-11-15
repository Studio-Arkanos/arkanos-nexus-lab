# ADR-0006 — Profils de performance Essentiel / Standard / Avancé et dégradation gracieuse

- **Statut** : acceptée — 2026-11-14
- **Portée** : performance, appareils modestes (§12)
- **Remplacée partiellement par** : [ADR-0007](0007-visualiseur-3d.md) (point 3 — effets `auto3d` et `effects3d` introduits en 0.3.0)

## Contexte

Le cahier des charges demande trois profils (§12.2), une détection des capacités et une dégradation gracieuse (§12.4) pour les appareils modestes (Android ARMv7, peu de mémoire, sans WebGL).

## Décision

1. `apps/web/src/services/capabilities.ts` détecte : WebGL/WebGL2, WebAssembly (compilation d'un module minimal, donc aussi la CSP), IndexedDB, service worker, Web Crypto, Workers, `deviceMemory`, `hardwareConcurrency`, `saveData`, `prefers-reduced-motion`, tactile, largeur de fenêtre. Une information non exposée par le navigateur vaut `null` et **ne pénalise pas** l'appareil.
2. Règle de recommandation déterministe (`recommendProfile`) : Essentiel si WebGL absent, mémoire annoncée ≤ 2 Go, ≤ 2 cœurs, économiseur de données actif ou WebAssembly absent ; Avancé si WebGL2 et ≥ 8 Go et ≥ 8 cœurs annoncés ; Standard sinon. L'utilisateur peut forcer un profil dans les Paramètres (préférence persistée).
3. **Seuls les effets réellement implémentés sont documentés** (`PROFILE_EFFECTS`) : dans cette version, la vue 3D n'est jamais chargée automatiquement (tous profils) et l'anticrénelage 3D est désactivé en profil Essentiel. Les futurs moteurs liront le profil via `EngineContext.profile`.
4. Les Paramètres affichent le profil effectif, le profil recommandé avec ses raisons et le détail des capacités détectées.

## Conséquences

- Les seuils sont des conventions NEXUS LAB, documentées dans `SCIENTIFIC_MODELS.md` (§ « Profils de performance ») ; ils seront ajustés à partir de mesures sur appareils réels (phase 4), jamais à partir d'estimations.
- Les tests fixent le comportement de la règle (`modules.test.ts`).
