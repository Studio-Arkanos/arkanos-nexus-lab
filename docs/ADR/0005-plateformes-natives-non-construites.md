# ADR-0005 — Android (Capacitor) et bureau (Tauri 2) : configuration différée, aucune compatibilité annoncée sans build réel

- **Statut** : acceptée — 2026-11-14
- **Portée** : plateformes cibles, communication

## Contexte

Le cahier des charges vise Web, PWA, Android (Capacitor, y compris ARMv7 modeste) et Windows/Linux (Tauri 2). Audit de l'environnement de développement disponible (2026-11-14) :

| Prérequis | Présent | Conséquence |
|---|---|---|
| Node 20.20.2, pnpm 10.34.9 | oui | Web/PWA constructibles et testés |
| Navigateur réel | non | PWA : installation, hors ligne, WebGL, tactile non vérifiables ici |
| Android SDK / `ANDROID_HOME` | non (Java 11 seul) | aucun APK ne peut être construit ni testé |
| Rust (`cargo`, `rustc`), WebView2/WebKitGTK | non | aucun binaire Tauri ne peut être construit |

Le cahier interdit d'annoncer une compatibilité native avant un build réel et un test sur appareil (§20, §21).

## Décision

1. Ne créer ni `apps/android` ni `apps/desktop` tant qu'aucun environnement ne permet de les construire **et** de les exécuter. Les créer vides ou avec une configuration non testée reviendrait à documenter comme existant ce qui ne l'est pas.
2. Le périmètre livré et vérifié est : **Web + PWA**. Toute mention d'Android/Windows/Linux dans la documentation est au futur et renvoie à cette ADR.
3. Préparer le terrain sans promesse : code sans dépendance à Node côté client, stockage derrière une abstraction (IndexedDB aujourd'hui, SQLite/FS possibles demain), aucune URL absolue, CSP documentée (3Dmol.js contient un `eval` direct → repli 2D si CSP stricte).
4. Phase 4 : ajouter Capacitor puis Tauri 2 **avec** une matrice de tests sur appareils réels (au moins un Android ARMv7 modeste, un Windows, un Linux) avant toute annonce.

## Conséquences

- Les indicateurs de succès §19 liés aux plateformes natives sont explicitement « non mesurés » dans les rapports.
- Les scripts `pnpm android:*` / `pnpm desktop:*` n'existent pas encore (ne pas les ajouter avant d'avoir pu les exécuter).
