-- Rollback Nexus Lab sync (supprime les projets synchronisés !)
drop function if exists public.nexus_project_delete(text);
drop function if exists public.nexus_project_sync(text, jsonb, timestamptz);
drop function if exists public.nexus_projects_list();
drop table if exists nexus_lab.projects;
drop schema if exists nexus_lab restrict;
