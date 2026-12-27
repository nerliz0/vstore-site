-- Run once after schema.sql and variant-photos.sql in the Supabase SQL Editor.
begin;
create schema if not exists vstore_private;
revoke all on schema vstore_private from public, anon, authenticated;

create table if not exists public.catalog_history (
  id bigint generated always as identity primary key,
  happened_at timestamptz not null default clock_timestamp(),
  entity text not null,
  record_id uuid not null,
  title text not null,
  action text not null,
  author text not null,
  changed text[] not null,
  previous jsonb,
  changes jsonb,
  restored boolean not null default false
);
create index if not exists catalog_history_time on public.catalog_history(happened_at);
create index if not exists catalog_history_trash on public.catalog_history(entity, record_id)
  where action = 'DELETE' and not restored;
alter table public.catalog_history enable row level security;
revoke all on public.catalog_history from anon, authenticated, public;
grant select on public.catalog_history to authenticated;
drop policy if exists "Admin history" on public.catalog_history;
create policy "Admin history" on public.catalog_history for select to authenticated
using ((select public.is_admin()) and happened_at >= now() - interval '30 days');

-- Only triggers can write the journal. Keep one old snapshot and changed fields.
create or replace function vstore_private.catalog_log() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  prior jsonb := to_jsonb(old);
  current_row jsonb := to_jsonb(new);
  diff jsonb;
  record_data jsonb := coalesce(current_row,prior);
begin
  if tg_table_schema <> 'public' or tg_table_name not in ('products','steam_keys') then
    raise exception 'Unexpected catalog trigger';
  end if;
  select jsonb_object_agg(key,value) into diff
    from jsonb_each(record_data - 'updated_at' - 'created_at' - 'id')
    where tg_op <> 'UPDATE' or value is distinct from prior -> key;
  if diff is null then return null; end if;
  if tg_op = 'INSERT' then
    update public.catalog_history set restored = true
    where entity=tg_table_name and record_id=new.id and action='DELETE' and not restored;
  end if;
  insert into public.catalog_history(entity,record_id,title,action,author,changed,previous,changes)
  values(tg_table_name,(record_data->>'id')::uuid,record_data->>'title',tg_op,
    coalesce(nullif(auth.jwt()->>'email',''),auth.uid()::text,'SQL'),
    array(select jsonb_object_keys(diff)),prior,case when tg_op <> 'DELETE' then diff end);
  delete from public.catalog_history where happened_at < now() - interval '30 days';
  return null;
end;
$$;
revoke all on function vstore_private.catalog_log() from public, anon, authenticated;
drop trigger if exists product_history on public.products;
create trigger product_history after insert or update or delete on public.products
for each row execute function vstore_private.catalog_log();
drop trigger if exists key_history on public.steam_keys;
create trigger key_history after insert or update or delete on public.steam_keys
for each row execute function vstore_private.catalog_log();

-- Visible administrators only. One row per account, no log of heartbeats.
create table if not exists public.catalog_presence (
  user_id uuid primary key default auth.uid() references public.admin_users(user_id) on delete cascade,
  label text not null default coalesce(auth.jwt()->>'email',auth.uid()::text),
  editing uuid,
  seen_at timestamptz not null default now()
);
alter table public.catalog_presence enable row level security;
revoke all on public.catalog_presence from public, anon, authenticated;
grant select,insert(user_id,editing,seen_at),update(user_id,editing,seen_at) on public.catalog_presence to authenticated;
drop policy if exists "See team" on public.catalog_presence;
create policy "See team" on public.catalog_presence for select to authenticated using ((select public.is_admin()));
drop policy if exists "Own presence" on public.catalog_presence;
create policy "Own presence" on public.catalog_presence for all to authenticated
using ((select public.is_admin()) and user_id=(select auth.uid()))
with check ((select public.is_admin()) and user_id=(select auth.uid()) and seen_at=now());
create or replace function public.admin_heartbeat(target uuid)
returns table(user_id uuid,label text,editing uuid)
language plpgsql security invoker set search_path='' as $$
begin
  if not public.is_admin() then raise exception 'Forbidden'; end if;
  insert into public.catalog_presence(user_id,editing,seen_at) values(auth.uid(),target,now())
  on conflict on constraint catalog_presence_pkey do update set editing=excluded.editing,seen_at=now();
  return query select p.user_id,p.label,p.editing from public.catalog_presence p
    where seen_at > now() - interval '75 seconds';
end;
$$;
revoke all on function public.admin_heartbeat(uuid) from public, anon;
grant execute on function public.admin_heartbeat(uuid) to authenticated;

-- One transaction: a conflict on any row rolls the entire batch back.
create or replace function public.admin_product_batch(batch jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare r record; n integer := 0;
begin
  if not public.is_admin() then raise exception 'Forbidden'; end if;
  for r in select * from jsonb_to_recordset(batch)
    as x(id uuid, version timestamptz, active boolean, position integer) order by id
  loop
    update public.products p set active=coalesce(r.active,p.active), sort_order=coalesce(r.position,p.sort_order)
      where p.id=r.id and p.updated_at=r.version;
    if not found then raise exception 'catalog_conflict'; end if;
    n := n+1;
  end loop;
  return n;
end;
$$;
revoke all on function public.admin_product_batch(jsonb) from public, anon;
grant execute on function public.admin_product_batch(jsonb) to authenticated;

drop policy if exists "Vstore admin photo library" on storage.objects;
create policy "Vstore admin photo library" on storage.objects for select to authenticated
using (bucket_id='variant-photos' and (select public.is_admin()));
notify pgrst, 'reload schema';
commit;
