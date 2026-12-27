-- Vstore. Apply after schema.sql and customer-orders.sql.
begin;
create extension if not exists pg_net;
create schema if not exists vstore_private;
revoke all on schema vstore_private from public, anon, authenticated;

-- One short-lived pairing code per private chat, separate buyer and manager opt-ins.
create table if not exists vstore_private.bot_codes (
  chat bigint primary key, code uuid unique not null, manager boolean not null,
  expires timestamptz not null
);
create table if not exists vstore_private.bot_links (
  owner_id uuid references auth.users(id) on delete cascade,
  manager boolean not null, chat bigint not null check(chat>0),
  primary key(owner_id,manager), unique(chat,manager)
);
create table if not exists vstore_private.bot_events (
  ticket uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders on delete cascade,
  buyer boolean not null, expires timestamptz not null default now()+interval '10 minutes'
);
create index if not exists bot_events_expiry on vstore_private.bot_events(expires);
revoke all on vstore_private.bot_codes,vstore_private.bot_links,vstore_private.bot_events from public,anon,authenticated;

create table if not exists public.order_handlers (
  order_id uuid primary key references public.customer_orders on delete cascade,
  user_id uuid not null references public.admin_users(user_id) on delete cascade
);
alter table public.order_handlers enable row level security;
revoke all on public.order_handlers from public,anon,authenticated;
grant select on public.order_handlers to authenticated;
drop policy if exists team_handlers on public.order_handlers;
create policy team_handlers on public.order_handlers for select to authenticated using ((select public.is_admin()));

-- Removing a manager also revokes the Telegram grant, even if later re-added.
create or replace function vstore_private.bot_revoke() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from vstore_private.bot_links where owner_id=old.user_id and manager;
  return old;
end $$;
drop trigger if exists bot_revoke on public.admin_users;
create trigger bot_revoke before delete on public.admin_users
for each row execute function vstore_private.bot_revoke();

create or replace function public.tg_settings(p_manager boolean, p_action text, p_code uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); c bigint;
begin
  if u is null or p_manager is null or (p_manager and not public.is_admin()) then raise exception 'Forbidden'; end if;
  if p_action='link' then
    delete from vstore_private.bot_codes where code=p_code and manager=p_manager and expires>now() returning chat into c;
    if not found then raise exception 'Invalid code'; end if;
    insert into vstore_private.bot_links(owner_id,manager,chat) values(u,p_manager,c);
  elsif p_action='stop' then
    delete from vstore_private.bot_links where owner_id=u and manager=p_manager;
  end if;
  select chat into c from vstore_private.bot_links where owner_id=u and manager=p_manager;
  return jsonb_build_object('linked',c is not null,'me',u);
end $$;

-- Every writer locks the same order first. A claim does not imply payment.
create or replace function vstore_private.order_action(u uuid, oid uuid, expected text, action text)
returns void language plpgsql set search_path='' as $$
declare current_status text; handler uuid;
begin
  if not exists(select from public.admin_users where user_id=u) then raise exception 'Forbidden'; end if;
  select status into current_status from public.customer_orders where id=oid for update;
  if not found or current_status is distinct from expected or current_status in ('done','cancelled') then
    raise exception 'Order changed';
  end if;
  select user_id into handler from public.order_handlers where order_id=oid;
  if handler is not null and handler<>u then raise exception 'Already assigned'; end if;
  if action='release' then
    if handler is null then raise exception 'Order changed'; end if;
    delete from public.order_handlers where order_id=oid;
  elsif handler is null then
    insert into public.order_handlers values(oid,u);
  elsif action='claim' then
    raise exception 'Order changed';
  end if;
  if action in ('claim','release') then
    update public.customer_orders set updated_at=clock_timestamp() where id=oid;
  elsif (expected='new' and action in ('waiting','cancelled'))
     or (expected='waiting' and action in ('paid','cancelled'))
     or (expected='paid' and action='working') or (expected='working' and action='done') then
    update public.customer_orders set status=action, updated_at=clock_timestamp() where id=oid;
  else raise exception 'Invalid transition';
  end if;
end $$;

create or replace function public.change_order_status(p_id uuid,p_from text,p_to text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform vstore_private.order_action(auth.uid(),p_id,p_from,p_to);
end $$;

-- pg_net runs after commit. Send only a single-use event ticket, never order data or bot keys.
create or replace function vstore_private.bot_notify() returns trigger
language plpgsql security definer set search_path='' as $$
declare token uuid; notify_buyer boolean := tg_op='INSERT' or new.status is distinct from old.status;
begin
  if not exists(select from vstore_private.bot_links where manager or (notify_buyer and owner_id=new.user_id))
    then return null; end if;
  delete from vstore_private.bot_events where expires<now();
  insert into vstore_private.bot_events(order_id,buyer) values(new.id,notify_buyer) returning ticket into token;
  perform net.http_post(
    url:='https://eiyloljrxobeeotjzgqe.supabase.co/functions/v1/vstore-orders',
    body:=jsonb_build_object('ticket',token), timeout_milliseconds:=20000);
  return null;
exception when others then
  raise warning 'Vstore notification enqueue failed (%)',sqlstate;
  return null;
end $$;
drop trigger if exists bot_notify on public.customer_orders;
create trigger bot_notify after insert or update of updated_at,status on public.customer_orders
for each row execute function vstore_private.bot_notify();

-- Only the Edge Function may exchange tickets or act on Telegram identities.
create or replace function public.tg_event(p_ticket uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e vstore_private.bot_events;
begin
  delete from vstore_private.bot_events where ticket=p_ticket and expires>now() returning * into e;
  if not found then return null; end if;
  return (select jsonb_build_object('id',o.id,'status',o.status,'items',o.items,
    'buyer',case when e.buyer then (select chat from vstore_private.bot_links where owner_id=o.user_id and not manager) end,
    'team',(select coalesce(jsonb_agg(jsonb_build_object('chat',l.chat,
      'assignment',case when h.user_id is null then 'free' when h.user_id=l.owner_id then 'mine' else 'other' end)), '[]')
      from vstore_private.bot_links l join public.admin_users a on a.user_id=l.owner_id where l.manager))
    from public.customer_orders o left join public.order_handlers h on h.order_id=o.id where o.id=e.order_id);
end $$;

create or replace function public.tg_inbox(p_chat bigint,p_action text,p_order uuid default null,p_from text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid; token uuid;
begin
  if p_chat is null or p_chat<=0 then raise exception 'Private chat required'; end if;
  if p_action in ('team','buyer') then
    delete from vstore_private.bot_codes where expires<=now();
    token:=gen_random_uuid();
    insert into vstore_private.bot_codes values(p_chat,token,p_action='team',now()+interval '5 minutes')
    on conflict(chat) do update set code=excluded.code,manager=excluded.manager,expires=excluded.expires;
    return jsonb_build_object('code',token);
  elsif p_action='stop' then
    delete from vstore_private.bot_links where chat=p_chat;
    delete from vstore_private.bot_codes where chat=p_chat;
    return '{}'::jsonb;
  end if;
  select l.owner_id into u from vstore_private.bot_links l join public.admin_users a on a.user_id=l.owner_id
    where l.chat=p_chat and l.manager;
  if u is null then return null; end if;
  if p_action='orders' then
    return (select coalesce(jsonb_agg(x),'[]') from (
      select o.id,o.status,o.items,case when h.user_id=u then 'mine' else 'free' end as assignment
      from public.customer_orders o left join public.order_handlers h on h.order_id=o.id
      where o.status not in ('done','cancelled') and (h.user_id is null or h.user_id=u)
      order by o.created_at desc limit 5) x);
  end if;
  perform 1 from public.customer_orders where id=p_order for update;
  if p_action<>'claim' and not exists(select from public.order_handlers where order_id=p_order and user_id=u)
    then return null; end if;
  perform vstore_private.order_action(u,p_order,p_from,p_action);
  return jsonb_build_object('ok',true);
end $$;

revoke all on function vstore_private.bot_revoke(), vstore_private.order_action(uuid,uuid,text,text),
  vstore_private.bot_notify(), public.tg_settings(boolean,text,uuid),public.change_order_status(uuid,text,text),
  public.tg_event(uuid),public.tg_inbox(bigint,text,uuid,text) from public,anon,authenticated;
grant execute on function public.tg_settings(boolean,text,uuid),public.change_order_status(uuid,text,text) to authenticated;
grant execute on function public.tg_event(uuid),public.tg_inbox(bigint,text,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
