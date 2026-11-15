# ADR-0001 — Monorepo pnpm, paquets internes consommés en source

- **Statut** : acceptée — 2026-11-14
- **Portée** : organisation du dépôt, outillage

## Contexte

La version 0.1.0 était une application Vite unique (npm, `package-lock.json`). Le cahier des charges (§3.2, §4.7) impose une arborescence monorepo `apps/*` + `packages/*` avec pnpm workspaces, pour permettre d'ajouter des coques Android/bureau et des paquets partagés sans réécriture. L'audit a montré que l'application existante était saine (typage strict, 62 tests, build PWA) : il fallait la conserver telle quelle.

Environnement constaté : Node 20.20.2, corepack 0.34.6, pnpm absent du système (`corepack enable` refusé sans droits sur `/usr/bin`), ~2 Go de RAM.

## Décision

1. Adopter **pnpm 10.34.9** épinglé par `packageManager` (corepack), `pnpm-workspace.yaml` = `apps/*` + `packages/*`, `.npmrc` avec `engine-strict` et `save-exact`.
2. Déplacer l'application **sans la réécrire** dans `apps/web/` (`git mv`, historique conservé).
3. Les paquets internes (`@nexus-lab/domain`, `@nexus-lab/simulation-contracts`) sont **consommés en source** : `exports` → `./src/index.ts`, pas d'étape de build, typés par le `tsconfig.base.json` commun. Vite/Vitest/tsc les résolvent via les liens `workspace:*`.
4. Les seuls paquets créés sont ceux qui ont un contenu réel aujourd'hui. Les autres dossiers de la cible §3.2 (`ui`, `design-system`, `chemistry`, `molecular-engine`, `visualization`, `data-sources`, `storage`, `i18n`, `test-fixtures`, `apps/android`, `apps/desktop`, `apps/api`) **ne sont pas créés vides** : ils apparaîtront lors de la première extraction de code qui les justifie (voir ROADMAP).

## Conséquences

- `pnpm install` produit un `pnpm-lock.yaml` unique ; la résolution stricte de pnpm a révélé une dépendance implicite (`workbox-window` requise par le registre `virtual:pwa-register/react`), désormais déclarée explicitement.
- Toute commande passe par la racine : `pnpm dev`, `pnpm build`, `pnpm -r typecheck`, `pnpm -r test`.
- Les raccourcis pnpm créés par corepack dans `~/.local/bin` ne font pas partie du dépôt : documenter `corepack enable --install-directory ~/.local/bin` (README).
- Rejeté : Turborepo/Nx (aucun besoin de cache distribué à cette échelle, dépendance supplémentaire non justifiée) ; paquets compilés en `dist/` (double build inutile tant qu'aucun consommateur externe n'existe).
