-- =====================================================================
-- Run this ONCE in the Supabase SQL Editor, AFTER `prisma migrate deploy`
-- has created the tables (it refers to them).
-- Safe to re-run.
-- =====================================================================

-- 1) Lock the database. Our server code connects with Prisma as the `postgres`
--    role (which bypasses Row Level Security). Browsers use the public "anon"
--    key, so we turn RLS ON for every table and give the browser NO access,
--    except the single realtime signal table granted below.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

revoke all on all tables in schema public from anon, authenticated;

-- 2) Helper: is the signed-in user an active staff member?
--    SECURITY DEFINER lets it read "Staff" even though the browser cannot.
create or replace function public.is_active_staff()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public."Staff" s
    where s."authUserId" = auth.uid()::text and s."isActive" = true
  );
$$;

-- 3) Realtime signal table: contains ONLY order id + statuses (no customer data).
grant select on public."OrderEvent" to authenticated;

drop policy if exists "staff can read order events" on public."OrderEvent";
create policy "staff can read order events"
  on public."OrderEvent" for select to authenticated
  using (public.is_active_staff());

-- 4) Trigger: keep "OrderEvent" up to date whenever an order is created or its status changes.
create or replace function public.touch_order_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public."OrderEvent" ("orderId", status, "paymentStatus", "updatedAt")
  values (new.id, new.status::text, new."paymentStatus"::text, now() at time zone 'utc')
  on conflict ("orderId") do update
    set status = excluded.status,
        "paymentStatus" = excluded."paymentStatus",
        "updatedAt" = now() at time zone 'utc';
  return new;
end;
$$;

drop trigger if exists order_event_touch on public."Order";
create trigger order_event_touch
  after insert or update of status, "paymentStatus" on public."Order"
  for each row execute function public.touch_order_event();

-- 5) Turn on Supabase Realtime for that table.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'OrderEvent'
  ) then
    alter publication supabase_realtime add table public."OrderEvent";
  end if;
end $$;

-- 6) Public storage bucket for food photos and the logo.
--    Anyone can VIEW images; only our server (service role key) can upload.
insert into storage.buckets (id, name, public)
values ('menu-images', 'menu-images', true)
on conflict (id) do nothing;
