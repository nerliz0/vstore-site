-- Run after schema.sql in the Vstore Supabase SQL Editor.
begin;

create table if not exists public.customer_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1,
  cart jsonb not null check (jsonb_typeof(cart) = 'array' and jsonb_array_length(cart) <= 30),
  favorites jsonb not null check (jsonb_typeof(favorites) = 'array' and jsonb_array_length(favorites) <= 60),
  cover text not null check (cover in ('lilac','mint','apricot')),
  check (octet_length(cart::text) + octet_length(favorites::text) <= 196608)
);

create table if not exists public.customer_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','waiting','paid','working','done','cancelled')),
  items jsonb not null,
  unique (user_id, request_id)
);
create index if not exists customer_orders_person on public.customer_orders(user_id, created_at desc);
create index if not exists customer_orders_time on public.customer_orders(created_at desc);

alter table public.customer_state enable row level security;
alter table public.customer_orders enable row level security;
revoke all on public.customer_state, public.customer_orders from public, anon, authenticated;
grant select on public.customer_state, public.customer_orders to authenticated;

drop policy if exists own_state on public.customer_state;
create policy own_state on public.customer_state for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists visible_orders on public.customer_orders;
create policy visible_orders on public.customer_orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Lost connections and concurrent devices must not overwrite a newer revision.
create or replace function public.save_customer_state(p_owner uuid, p_revision bigint, p_cart jsonb, p_favorites jsonb, p_cover text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_revision bigint;
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner then raise exception 'Unauthorized'; end if;
  if p_revision = 0 then
    insert into public.customer_state(user_id,cart,favorites,cover)
    values (auth.uid(),p_cart,p_favorites,p_cover)
    on conflict do nothing returning revision into v_revision;
  else
    update public.customer_state set revision = revision + 1, cart=p_cart, favorites=p_favorites, cover=p_cover
    where user_id=auth.uid() and revision=p_revision returning revision into v_revision;
  end if;
  return coalesce(v_revision,0);
end $$;

-- A buyer submits a request, never a proof of payment. Prices are indicative.
create or replace function public.request_order(p_owner uuid, p_request uuid, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; line jsonb;
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner then raise exception 'Unauthorized'; end if;
  if p_request is null or p_items is null or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) not between 1 and 30 or octet_length(p_items::text)>65536
    then raise exception 'Invalid order'; end if;
  for line in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(line) <> 'object'
      or not (line ?& array['title','option','region','quantity','price'])
      or line - array['title','option','region','quantity','price'] <> '{}'::jsonb
      or jsonb_typeof(line->'title') <> 'string' or length(trim(line->>'title')) not between 1 and 120
      or jsonb_typeof(line->'option') <> 'string' or length(line->>'option') not between 1 and 180
      or jsonb_typeof(line->'region') <> 'string' or length(line->>'region') > 80
      or jsonb_typeof(line->'quantity') <> 'number' or (line->>'quantity') !~ '^[1-9][0-9]?$'
      or jsonb_typeof(line->'price') <> 'number' or (line->>'price') !~ '^[0-9]{1,9}$'
      then raise exception 'Invalid order item'; end if;
  end loop;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  select id into v_id from public.customer_orders where user_id=auth.uid() and request_id=p_request;
  if found then return v_id; end if;
  if (select count(*) from public.customer_orders where user_id=auth.uid()
    and created_at > now()-interval '10 minutes') >= 10 then raise exception 'Order limit'; end if;
  insert into public.customer_orders(user_id,request_id,items) values (auth.uid(),p_request,p_items)
    returning id into v_id;
  return v_id;
end $$;

create or replace function public.change_order_status(p_id uuid, p_from text, p_to text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() is not true then raise exception 'Unauthorized'; end if;
  if not ( (p_from='new' and p_to in ('waiting','cancelled'))
        or (p_from='waiting' and p_to in ('paid','cancelled'))
        or (p_from='paid' and p_to='working')
        or (p_from='working' and p_to='done') )
    then raise exception 'Invalid transition'; end if;
  update public.customer_orders set status=p_to, updated_at=now() where id=p_id and status=p_from;
  if not found then raise exception 'Order changed'; end if;
end $$;

revoke all on function public.save_customer_state(uuid,bigint,jsonb,jsonb,text),
  public.request_order(uuid,uuid,jsonb), public.change_order_status(uuid,text,text) from public,anon,authenticated;
grant execute on function public.save_customer_state(uuid,bigint,jsonb,jsonb,text),
  public.request_order(uuid,uuid,jsonb), public.change_order_status(uuid,text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
