-- Vstore. Run once after customer-orders.sql and telegram-orders.sql.
-- All accounting amounts are integer kopecks. Quoted items.price is in rubles.
begin;
create schema if not exists vstore_private;
revoke all on schema vstore_private from public, anon, authenticated;

-- Keep the completed lines and handler even if the original account is deleted.
create table if not exists public.finance_sales (
  order_id uuid primary key,
  completed_at timestamptz not null,
  manager_id uuid,
  manager text not null,
  items jsonb not null,
  actual jsonb,
  fee bigint not null default 0 check (fee between 0 and 999999999999),
  revision integer not null default 0,
  edited_by uuid,
  edited_at timestamptz
);
create index if not exists finance_period on public.finance_sales(completed_at desc, order_id);
create table if not exists public.finance_expenses (
  id uuid primary key default gen_random_uuid(),
  spent_on date not null,
  note text not null check(length(trim(note)) between 1 and 120),
  amount bigint not null check(amount between 1 and 999999999999),
  revision integer not null default 0,
  voided boolean not null default false,
  edited_by uuid not null default auth.uid(),
  edited_at timestamptz not null default now()
);
create index if not exists expense_period on public.finance_expenses(spent_on desc, id) where not voided;

alter table public.finance_sales enable row level security;
alter table public.finance_expenses enable row level security;
revoke all on public.finance_sales, public.finance_expenses from public, anon, authenticated;
grant select, update(actual, fee, revision) on public.finance_sales to authenticated;
grant select, insert(id,spent_on,note,amount), update(spent_on,note,amount,revision,voided)
  on public.finance_expenses to authenticated;
drop policy if exists finance_admin on public.finance_sales;
create policy finance_admin on public.finance_sales for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists expenses_admin on public.finance_expenses;
create policy expenses_admin on public.finance_expenses for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- The only automatic writer. Runs for completions from the web and Telegram.
create or replace function vstore_private.record_completion() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.finance_sales(order_id,completed_at,items,manager_id,manager)
    select new.id,new.updated_at,new.items,h.user_id,
      coalesce(nullif(split_part(u.email,'@',1),''),left(h.user_id::text,8),'Без менеджера')
    from (select new.id as order_id) o
    left join public.order_handlers h on h.order_id=o.order_id
    left join auth.users u on u.id=h.user_id
    on conflict(order_id) do nothing;
  return new;
end $$;
revoke all on function vstore_private.record_completion() from public,anon,authenticated;
drop trigger if exists record_completion on public.customer_orders;
create trigger record_completion after insert or update of status on public.customer_orders
  for each row when (new.status='done') execute function vstore_private.record_completion();

insert into public.finance_sales(order_id,completed_at,items,manager_id,manager)
  select o.id,o.updated_at,o.items,h.user_id,
    coalesce(nullif(split_part(u.email,'@',1),''),left(h.user_id::text,8),'Без менеджера')
  from public.customer_orders o left join public.order_handlers h on h.order_id=o.id
  left join auth.users u on u.id=h.user_id where o.status='done'
  on conflict(order_id) do nothing;

create or replace function vstore_private.check_finance_edit() returns trigger
language plpgsql security invoker set search_path='' as $$
declare line jsonb;
begin
  if new.revision <> old.revision+1 then raise exception 'finance_conflict'; end if;
  if tg_table_name='finance_sales' then
    if new.actual is null or jsonb_typeof(new.actual)<>'array'
       or jsonb_array_length(new.actual)<>jsonb_array_length(old.items) then
      raise exception 'Invalid line count';
    end if;
    for line in select value from jsonb_array_elements(new.actual) loop
      if jsonb_typeof(line)<>'object' or not (line ?& array['price','cost'])
        or line - array['price','cost'] <> '{}'::jsonb
        or jsonb_typeof(line->'price')<>'number' or jsonb_typeof(line->'cost')<>'number'
        or (line->>'price') !~ '^[0-9]{1,12}$' or (line->>'cost') !~ '^[0-9]{1,12}$'
        then raise exception 'Invalid sale amount'; end if;
    end loop;
  end if;
  new.edited_by:=auth.uid();
  new.edited_at:=clock_timestamp();
  return new;
end $$;
revoke all on function vstore_private.check_finance_edit() from public,anon,authenticated;
drop trigger if exists finance_edit on public.finance_sales;
create trigger finance_edit before update on public.finance_sales
  for each row execute function vstore_private.check_finance_edit();
drop trigger if exists expense_edit on public.finance_expenses;
create trigger expense_edit before update on public.finance_expenses
  for each row execute function vstore_private.check_finance_edit();
notify pgrst,'reload schema';
commit;

-- Installation summary in SQL Editor. No customer data or amounts.
select
  (select count(*) from public.finance_sales where actual is null) as pending_review,
  (select count(*) from public.customer_orders o
    where o.status='done' and not exists (
      select 1 from public.finance_sales s where s.order_id=o.id
    )) as missing_orders,
  (select count(*)=2 and bool_and(relrowsecurity)
    from pg_class where oid in ('public.finance_sales'::regclass,
                                'public.finance_expenses'::regclass)) as rls_enabled,
  exists(select 1 from pg_trigger where tgrelid='public.customer_orders'::regclass
    and tgname='record_completion' and tgenabled in ('O','A')) as trigger_enabled;
