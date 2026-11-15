-- NEXUS LAB — synchronisation explicite des projets (phase 3 ONE ID)
-- Schéma nexus_lab non exposé à PostgREST : accès uniquement par les RPC ci-dessous.
-- Garde : compte actif + accès nexus_lab (identity.has_app_access). Propriété : owner_id = auth.uid().
-- Rollback : supabase/rollback/nexus_lab_0001_down.sql

create schema if not exists nexus_lab;
comment on schema nexus_lab is 'NEXUS LAB : données métier synchronisées (projets). Non exposé à PostgREST ; RPC public.nexus_* uniquement.';
revoke all on schema nexus_lab from public, anon;
grant usage on schema nexus_lab to authenticated, service_role;

create table if not exists nexus_lab.projects (
  id                text primary key,
  owner_id          uuid not null references auth.users(id) on delete cascade,
  title             text not null default '',
  payload           jsonb not null check (jsonb_typeof(payload) = 'object'),
  client_updated_at timestamptz not null,
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  unique (owner_id, id)
);
create index if not exists nexus_projects_owner_idx on nexus_lab.projects(owner_id, updated_at desc);

alter table nexus_lab.projects enable row level security;

drop policy if exists nexus_projects_owner on nexus_lab.projects;
create policy nexus_projects_owner on nexus_lab.projects
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

revoke all on table nexus_lab.projects from public, anon, authenticated;
grant select, insert, update, delete on table nexus_lab.projects to service_role;

create or replace function public.nexus_projects_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = nexus_lab, identity, public
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'data', null, 'error', jsonb_build_object('code','not_authenticated','message','Session requise.'));
  end if;
  if not identity.has_app_access('nexus_lab') then
    return jsonb_build_object('ok', false, 'data', null, 'error', jsonb_build_object('code','no_access','message','Accès NEXUS LAB non actif pour ce compte.'));
  end if;
  return jsonb_build_object('ok', true, 'error', null, 'data', coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'payload', p.payload,
                                        'client_updated_at', p.client_updated_at, 'updated_at', p.updated_at) order by p.updated_at desc)
    from nexus_lab.projects p
    where p.owner_id = auth.uid() and p.deleted_at is null
  ), '[]'::jsonb));
end;
$$;

create or replace function public.nexus_project_sync(p_id text, p_payload jsonb, p_client_updated_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = nexus_lab, identity, public
as $$
declare
  v_existing nexus_lab.projects%rowtype;
  v_found boolean := false;
  v_title text := coalesce(p_payload->>'title', '');
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'data', null, 'error', jsonb_build_object('code','not_authenticated','message','Session requise.'));
  end if;
  if not identity.has_app_access('nexus_lab') then
    return jsonb_build_object('ok', false, 'data', null, 'error', jsonb_build_object('code','no_access','message','Accès NEXUS LAB non actif pour ce compte.'));
  end if;
  if p_id is null or char_length(p_id) > 128 or jsonb_typeof(p_payload) <> 'object' then
    return jsonb_build_object('ok', false, 'data', null, 'error', jsonb_build_object('code','invalid_project','message','Projet invalide.'));
  end if;

  select * into v_existing from nexus_lab.projects where owner_id = auth.uid() and id = p_id;
  v_found := found;
  if v_found and v_existing.deleted_at is null and v_existing.client_updated_at > p_client_updated_at then
    -- Conflit : le serveur est plus récent. On n'écrase rien ; le client conserve sa copie locale.
    return jsonb_build_object('ok', true, 'error', null, 'data', jsonb_build_object(
      'result', 'conflict', 'server_client_updated_at', v_existing.client_updated_at));
  end if;

  insert into nexus_lab.projects (id, owner_id, title, payload, client_updated_at, deleted_at)
  values (p_id, auth.uid(), left(v_title, 300), p_payload, p_client_updated_at, null)
  on conflict (owner_id, id) do update
    set title = excluded.title, payload = excluded.payload,
        client_updated_at = excluded.client_updated_at, deleted_at = null, updated_at = now();

  perform identity.log('nexus.project_synced', auth.uid(), 'nexus_lab', jsonb_build_object('project_id', p_id));
  return jsonb_build_object('ok', true, 'error', null, 'data', jsonb_build_object(
    'result', case when v_found and v_existing.deleted_at is null then 'synced' else 'created' end, 'id', p_id));
end;
$$;

create or replace function public.nexus_project_delete(p_id text)
returns jsonb
language plpgsql
security definer
set search_path = nexus_lab, identity, public
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'data', null, 'error', jsonb_build_object('code','not_authenticated','message','Session requise.'));
  end if;
  if not identity.has_app_access('nexus_lab') then
    return jsonb_build_object('ok', false, 'data', null, 'error', jsonb_build_object('code','no_access','message','Accès NEXUS LAB non actif pour ce compte.'));
  end if;
  update nexus_lab.projects set deleted_at = now(), updated_at = now()
   where owner_id = auth.uid() and id = p_id and deleted_at is null;
  perform identity.log('nexus.project_deleted', auth.uid(), 'nexus_lab', jsonb_build_object('project_id', p_id));
  return jsonb_build_object('ok', true, 'error', null, 'data', jsonb_build_object('deleted', found));
end;
$$;

revoke all on function public.nexus_projects_list(), public.nexus_project_sync(text, jsonb, timestamptz), public.nexus_project_delete(text) from public, anon;
grant execute on function public.nexus_projects_list(), public.nexus_project_sync(text, jsonb, timestamptz), public.nexus_project_delete(text) to authenticated, service_role;
