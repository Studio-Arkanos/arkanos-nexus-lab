-- Correctif libellé résultat nexus_project_sync : created / synced fiable.
-- (FOUND est réévalué par l''INSERT : on fige le résultat du SELECT préalable.)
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
revoke all on function public.nexus_project_sync(text, jsonb, timestamptz) from public, anon;
grant execute on function public.nexus_project_sync(text, jsonb, timestamptz) to authenticated, service_role;
