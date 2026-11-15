# Base de données — NEXUS LAB

Les données synchronisées de NEXUS LAB vivent dans le projet Supabase Arkanos
(même projet que le site et Arkanos ONE ID), schéma `nexus_lab`, **non exposé
à PostgREST** : l'application ne parle qu'aux RPC publiques `nexus_*`, gardées
par `identity.has_app_access('nexus_lab')` (schéma `identity`, dépôt
`arkanos-one-id`). Les migrations `identity` (ONE ID) ne vivent **pas** ici.

- `migrations/nexus_lab_0001_projects.sql` — table `projects` + RPC list/sync/delete.
- `migrations/nexus_lab_0002_sync_result.sql` — correctif du libellé de résultat de `nexus_project_sync`.
- `rollback/` — scripts de retour arrière associés.

Appliquées en base le 15 nov. 2026 (migrations Supabase `nexus_lab_0001_projects`,
`nexus_lab_0002_sync_result`). Synchronisation toujours explicite côté client :
aucun envoi automatique, conflit = copie locale conservée.
