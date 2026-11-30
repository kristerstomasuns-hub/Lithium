-- =============================================================================
-- Lithium licences: keys, plans and redemptions
-- Run this once in Supabase → SQL Editor (paste the whole file, click Run).
-- Safe to re-run: everything uses IF NOT EXISTS / CREATE OR REPLACE.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- License keys. Generated here, uploaded to Komerza as stock, emailed to buyers.
-- No RLS policies: browsers can never read or list keys.
-- -----------------------------------------------------------------------------
create table if not exists public.license_keys (
  key          text primary key,
  plan         text not null check (plan in ('starter', 'pro', 'lifetime')),
  note         text,
  created_at   timestamptz not null default now(),
  redeemed_by  uuid references auth.users (id) on delete set null,
  redeemed_at  timestamptz,
  -- Filled when Komerza's Dynamic delivery asked for the key:
  order_id     text,
  line_item_id text,
  buyer_email  text
);
alter table public.license_keys enable row level security;
alter table public.license_keys add column if not exists order_id text;
alter table public.license_keys add column if not exists line_item_id text;
alter table public.license_keys add column if not exists buyer_email text;
alter table public.license_keys add column if not exists dm_sent_at timestamptz;
alter table public.license_keys add column if not exists sale_announced_at timestamptz;
alter table public.license_keys add column if not exists buyer_user uuid references auth.users (id) on delete set null;
create index if not exists license_keys_line_item_idx on public.license_keys (line_item_id);

-- -----------------------------------------------------------------------------
-- One row per user: their current plan and when it ends (NULL = lifetime).
-- -----------------------------------------------------------------------------
create table if not exists public.entitlements (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  discord_id   text not null,
  plan         text not null check (plan in ('starter', 'pro', 'lifetime')),
  starts_at    timestamptz not null default now(),
  expires_at   timestamptz,
  role_synced  boolean not null default false,
  reminded_at  timestamptz,
  updated_at   timestamptz not null default now()
);
alter table public.entitlements enable row level security;
alter table public.entitlements add column if not exists reminded_at timestamptz;

drop policy if exists "Users read their own entitlement" on public.entitlements;
create policy "Users read their own entitlement"
  on public.entitlements for select to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- History of every redeemed key.
-- -----------------------------------------------------------------------------
create table if not exists public.redemptions (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  key          text not null,
  plan         text not null,
  redeemed_at  timestamptz not null default now(),
  expires_at   timestamptz
);
alter table public.redemptions enable row level security;

drop policy if exists "Users read their own redemptions" on public.redemptions;
create policy "Users read their own redemptions"
  on public.redemptions for select to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- One new random key: LITH-XXXXX-XXXXX-XXXXX-XXXXX (100 random bits, no 0/O/1/I)
-- -----------------------------------------------------------------------------
create or replace function public.new_license_key()
returns text
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := gen_random_bytes(20);
  k text := 'LITH';
  g int;
begin
  for g in 0..19 loop
    if g % 5 = 0 then k := k || '-'; end if;
    k := k || substr(alphabet, (get_byte(b, g) % 32) + 1, 1);
  end loop;
  return k;
end;
$$;
revoke all on function public.new_license_key() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Keys for a Komerza order line (called by the komerza-delivery function).
-- Asking again for the same line item returns the SAME keys, so Komerza's
-- retries never create duplicates.
-- -----------------------------------------------------------------------------
create or replace function public.issue_license_keys(
  p_plan text, p_count int, p_line_item text, p_order text default null, p_email text default null)
returns setof text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_have int;
  k text;
begin
  if p_plan not in ('starter', 'pro', 'lifetime') then raise exception 'BAD_PLAN'; end if;
  if p_count < 1 or p_count > 100 then raise exception 'BAD_COUNT'; end if;
  if coalesce(p_line_item, '') = '' then raise exception 'NO_LINE_ITEM'; end if;

  -- Serialise concurrent retries of the same line item.
  perform pg_advisory_xact_lock(hashtext('lithium-line:' || p_line_item));

  select count(*) into v_have from public.license_keys where line_item_id = p_line_item;
  while v_have < p_count loop
    k := public.new_license_key();
    begin
      insert into public.license_keys (key, plan, note, order_id, line_item_id, buyer_email)
      values (k, p_plan, 'komerza', p_order, p_line_item, p_email);
      v_have := v_have + 1;
    exception when unique_violation then
      -- astronomically unlikely; loop makes a new one
    end;
  end loop;

  return query
    select key from public.license_keys where line_item_id = p_line_item order by created_at, key limit p_count;
end;
$$;
revoke all on function public.issue_license_keys(text, int, text, text, text) from public, anon, authenticated;
grant execute on function public.issue_license_keys(text, int, text, text, text) to service_role;

-- -----------------------------------------------------------------------------
-- Manual keys (giveaways, support, testing):
--   select * from public.generate_license_keys('pro', 5, 'giveaway');
-- -----------------------------------------------------------------------------
create or replace function public.generate_license_keys(p_plan text, p_count int, p_note text default null)
returns setof text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  k text;
  i int;
begin
  if p_plan not in ('starter', 'pro', 'lifetime') then
    raise exception 'Plan must be starter, pro or lifetime';
  end if;
  if p_count < 1 or p_count > 1000 then
    raise exception 'Count must be between 1 and 1000';
  end if;
  for i in 1..p_count loop
    loop
      k := public.new_license_key();
      begin
        insert into public.license_keys (key, plan, note) values (k, p_plan, p_note);
        exit;
      exception when unique_violation then
      end;
    end loop;
    return next k;
  end loop;
end;
$$;
revoke all on function public.generate_license_keys(text, int, text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Redeem a key (called only by the redeem-key Edge Function).
--  * Starter adds 7 days, Pro adds 30 days, Lifetime never expires.
--  * Time stacks: redeeming while active extends from the current end date.
--  * An active Pro stays Pro if a Starter key is added on top.
-- Errors: KEY_INVALID, KEY_USED, ALREADY_LIFETIME
-- -----------------------------------------------------------------------------
create or replace function public.redeem_license_key(p_key text, p_user uuid, p_discord text)
returns table (r_plan text, r_expires_at timestamptz, r_previous_plan text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key      text := upper(regexp_replace(coalesce(p_key, ''), '\s', '', 'g'));
  v_cur      public.entitlements%rowtype;
  v_has      boolean;
  v_active   boolean;
  v_plan     text;
  v_new_plan text;
  v_new_exp  timestamptz;
  v_base     timestamptz;
begin
  select * into v_cur from public.entitlements where user_id = p_user for update;
  v_has := found;
  v_active := v_has and (v_cur.expires_at is null or v_cur.expires_at > now());

  -- Only an ACTIVE lifetime plan blocks a new key (an ended one is just old data).
  if v_active and v_cur.plan = 'lifetime' then
    raise exception 'ALREADY_LIFETIME';
  end if;

  update public.license_keys
     set redeemed_by = p_user, redeemed_at = now()
   where key = v_key and redeemed_by is null
  returning license_keys.plan into v_plan;

  if v_plan is null then
    if exists (select 1 from public.license_keys where key = v_key) then
      raise exception 'KEY_USED';
    end if;
    raise exception 'KEY_INVALID';
  end if;

  if v_plan = 'lifetime' then
    v_new_plan := 'lifetime';
    v_new_exp := null;
  else
    v_base := case when v_active and v_cur.plan <> 'free' then v_cur.expires_at else now() end;
    v_new_exp := v_base + case v_plan when 'starter' then interval '7 days' else interval '30 days' end;
    v_new_plan := case when v_active and v_cur.plan = 'pro' then 'pro' else v_plan end;
  end if;

  insert into public.entitlements as e (user_id, discord_id, plan, starts_at, expires_at, role_synced, updated_at)
  values (p_user, p_discord, v_new_plan, now(), v_new_exp, false, now())
  on conflict (user_id) do update
    set discord_id  = excluded.discord_id,
        plan        = excluded.plan,
        starts_at   = case when v_active and e.plan <> 'free' then e.starts_at else now() end,
        expires_at  = excluded.expires_at,
        role_synced = false,
        reminded_at = null,
        updated_at  = now();

  insert into public.redemptions (user_id, key, plan, expires_at)
  values (p_user, v_key, v_plan, v_new_exp);

  return query select v_new_plan, v_new_exp, case when v_active then v_cur.plan end;
end;
$$;

revoke all on function public.redeem_license_key(text, uuid, text) from public, anon, authenticated;
grant execute on function public.redeem_license_key(text, uuid, text) to service_role;

-- -----------------------------------------------------------------------------
-- Find the Lithium (Discord) account that uses an email address.
-- Used to activate a Komerza purchase automatically for signed-in buyers.
-- -----------------------------------------------------------------------------
create or replace function public.find_discord_user_by_email(p_email text)
returns table (user_id uuid, discord_id text)
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.id,
         coalesce(i.identity_data ->> 'provider_id', i.identity_data ->> 'sub', i.provider_id)
    from auth.users u
    join auth.identities i on i.user_id = u.id and i.provider = 'discord'
   where lower(u.email) = lower(trim(coalesce(p_email, '')))
     and coalesce(p_email, '') <> ''
     -- only a Discord account whose email Discord has verified, so nobody can
     -- receive a buyer's key by putting the buyer's email on an unverified account
     and lower(coalesce(i.identity_data ->> 'email_verified', u.raw_user_meta_data ->> 'email_verified', 'false')) = 'true'
   order by u.last_sign_in_at desc nulls last
   limit 1;
$$;
revoke all on function public.find_discord_user_by_email(text) from public, anon, authenticated;
grant execute on function public.find_discord_user_by_email(text) to service_role;

-- -----------------------------------------------------------------------------
-- Same, but by Lithium account ID (from the checkout's metadata).
-- -----------------------------------------------------------------------------
create or replace function public.find_discord_user_by_id(p_user uuid)
returns table (user_id uuid, discord_id text)
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.id,
         coalesce(i.identity_data ->> 'provider_id', i.identity_data ->> 'sub', i.provider_id)
    from auth.users u
    join auth.identities i on i.user_id = u.id and i.provider = 'discord'
   where u.id = p_user
   limit 1;
$$;
revoke all on function public.find_discord_user_by_id(uuid) from public, anon, authenticated;
grant execute on function public.find_discord_user_by_id(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- Device lock (HWID). The desktop app's license-check locks a plan to the
-- first PC that uses it (stored as a SHA-256 hash). Users can reset it from
-- the dashboard once every 3 days.
-- -----------------------------------------------------------------------------
alter table public.entitlements add column if not exists hwid_hash text;
alter table public.entitlements add column if not exists hwid_bound_at timestamptz;
alter table public.entitlements add column if not exists hwid_reset_at timestamptz;
alter table public.entitlements add column if not exists hwid_last_seen_at timestamptz;

create or replace function public.reset_hwid_for(p_user uuid)
returns table (ok boolean, next_reset_at timestamptz, reason text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.entitlements%rowtype;
  cooldown constant interval := interval '3 days';
begin
  select * into v from public.entitlements where user_id = p_user for update;
  if not found or (v.expires_at is not null and v.expires_at <= now()) then
    return query select false, null::timestamptz, 'NO_PLAN'::text; return;
  end if;
  if v.hwid_hash is null then
    return query select false, null::timestamptz, 'NO_DEVICE'::text; return;
  end if;
  if v.hwid_reset_at is not null and v.hwid_reset_at > now() - cooldown then
    return query select false, v.hwid_reset_at + cooldown, 'COOLDOWN'::text; return;
  end if;
  update public.entitlements
     set hwid_hash = null, hwid_bound_at = null, hwid_reset_at = now(), updated_at = now()
   where user_id = p_user;
  return query select true, now() + cooldown, null::text;
end;
$$;
revoke all on function public.reset_hwid_for(uuid) from public, anon, authenticated;
grant execute on function public.reset_hwid_for(uuid) to service_role;

-- Dashboard button: resets the signed-in user's own HWID.
create or replace function public.reset_my_hwid()
returns table (ok boolean, next_reset_at timestamptz, reason text)
language sql
security definer
set search_path = public
as $$
  select * from public.reset_hwid_for(auth.uid());
$$;
revoke all on function public.reset_my_hwid() from public, anon;
grant execute on function public.reset_my_hwid() to authenticated;

-- Discord panel: find the Lithium account for a Discord user ID.
create or replace function public.find_user_by_discord_id(p_discord text)
returns table (user_id uuid, discord_id text)
language sql
stable
security definer
set search_path = public, auth
as $$
  select i.user_id,
         coalesce(i.identity_data ->> 'provider_id', i.identity_data ->> 'sub', i.provider_id)
    from auth.identities i
   where i.provider = 'discord'
     and p_discord <> ''
     and (i.provider_id = p_discord
          or i.identity_data ->> 'provider_id' = p_discord
          or i.identity_data ->> 'sub' = p_discord)
   limit 1;
$$;
revoke all on function public.find_user_by_discord_id(text) from public, anon, authenticated;
grant execute on function public.find_user_by_discord_id(text) to service_role;

-- Used by the license-check function (desktop app).
create or replace function public.check_license(p_key text, p_hwid_hash text)
returns table (ok boolean, reason text, plan text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v public.entitlements%rowtype;
begin
  select redeemed_by into v_user
    from public.license_keys
   where key = upper(regexp_replace(coalesce(p_key, ''), '\s', '', 'g'));
  if not found then
    return query select false, 'KEY_INVALID'::text, null::text, null::timestamptz; return;
  end if;
  if v_user is null then
    return query select false, 'KEY_NOT_REDEEMED'::text, null::text, null::timestamptz; return;
  end if;

  select * into v from public.entitlements where user_id = v_user for update;
  if not found or (v.expires_at is not null and v.expires_at <= now()) then
    return query select false, 'EXPIRED'::text, null::text, null::timestamptz; return;
  end if;

  if v.hwid_hash is null then
    update public.entitlements set hwid_hash = p_hwid_hash, hwid_bound_at = now(), hwid_last_seen_at = now(), updated_at = now()
     where user_id = v_user;
  elsif v.hwid_hash <> p_hwid_hash then
    return query select false, 'HWID_MISMATCH'::text, v.plan, v.expires_at; return;
  else
    update public.entitlements set hwid_last_seen_at = now() where user_id = v_user;
  end if;

  return query select true, null::text, v.plan, v.expires_at;
end;
$$;
revoke all on function public.check_license(text, text) from public, anon, authenticated;
grant execute on function public.check_license(text, text) to service_role;

-- -----------------------------------------------------------------------------
-- Free plan: 24-hour keys earned through ad checkpoints (Work.ink + LootLabs).
-- -----------------------------------------------------------------------------
-- Allow 'free' as a plan name (constraints were created inline above).
do $$
declare c record;
begin
  for c in
    select conrelid::regclass as tbl, conname
      from pg_constraint
     where contype = 'c'
       and conrelid in ('public.license_keys'::regclass, 'public.entitlements'::regclass)
       and pg_get_constraintdef(oid) like '%plan%starter%pro%lifetime%'
       and pg_get_constraintdef(oid) not like '%free%'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
    execute format('alter table %s add constraint %I check (plan in (''starter'', ''pro'', ''lifetime'', ''free''))', c.tbl, c.conname);
  end loop;
end $$;

-- Checkpoint progress per user (only the free-key function touches this).
create table if not exists public.free_checkpoints (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  wk_done_at     timestamptz,
  ll_nonce       text,
  ll_started_at  timestamptz,
  ll_done_at     timestamptz,
  updated_at     timestamptz not null default now()
);
alter table public.free_checkpoints add column if not exists ll_count int not null default 0;
alter table public.free_checkpoints enable row level security;
revoke all on public.free_checkpoints from anon, authenticated;
grant all on public.free_checkpoints to service_role;

-- Issue a free key and activate it for 24 hours.
-- Errors: PAID_ACTIVE (a paid plan is running), FREE_ACTIVE (free plan has more than an hour left).
create or replace function public.grant_free_key(p_user uuid, p_discord text, p_hours int default 24)
returns table (r_key text, r_expires_at timestamptz)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v public.entitlements%rowtype;
  v_has boolean;
  v_key text;
  v_exp timestamptz := now() + make_interval(hours => greatest(1, least(p_hours, 168)));
begin
  select * into v from public.entitlements where user_id = p_user for update;
  v_has := found and (v.expires_at is null or v.expires_at > now());
  if v_has and v.plan <> 'free' then raise exception 'PAID_ACTIVE'; end if;
  if v_has and v.expires_at > now() + interval '1 hour' then raise exception 'FREE_ACTIVE'; end if;

  loop
    v_key := public.new_license_key();
    begin
      insert into public.license_keys (key, plan, note, redeemed_by, redeemed_at, buyer_user)
      values (v_key, 'free', 'free checkpoint', p_user, now(), p_user);
      exit;
    exception when unique_violation then
      -- extremely unlikely; pick another key
    end;
  end loop;

  insert into public.entitlements as e (user_id, discord_id, plan, starts_at, expires_at, role_synced, reminded_at, updated_at)
  values (p_user, p_discord, 'free', now(), v_exp, true, now(), now())
  on conflict (user_id) do update
    set discord_id = excluded.discord_id, plan = 'free', starts_at = now(), expires_at = v_exp,
        role_synced = true, reminded_at = now(), updated_at = now();

  insert into public.redemptions (user_id, key, plan, expires_at) values (p_user, v_key, 'free', v_exp);
  delete from public.free_checkpoints where user_id = p_user;

  return query select v_key, v_exp;
end;
$$;
revoke all on function public.grant_free_key(uuid, text, int) from public, anon, authenticated;
grant execute on function public.grant_free_key(uuid, text, int) to service_role;

-- -----------------------------------------------------------------------------
-- Dashboard: keys you bought but haven't redeemed yet (yours to redeem or gift).
-- Matches the account the checkout was tagged with, or the email you paid with.
-- -----------------------------------------------------------------------------
create or replace function public.my_unused_keys()
returns table (key text, plan text, created_at timestamptz, order_id text)
language sql
stable
security definer
set search_path = public
as $$
  select k.key, k.plan, k.created_at, k.order_id
    from public.license_keys k
   where k.redeemed_by is null
     and auth.uid() is not null
     and (
       k.buyer_user = auth.uid()
       or (k.buyer_email is not null
           and lower(k.buyer_email) = (
             select lower(u.email)
               from auth.users u
               join auth.identities i on i.user_id = u.id and i.provider = 'discord'
              where u.id = auth.uid()
                and lower(coalesce(i.identity_data ->> 'email_verified', u.raw_user_meta_data ->> 'email_verified', 'false')) = 'true'
              limit 1))
     )
   order by k.created_at desc
   limit 20;
$$;
revoke all on function public.my_unused_keys() from public, anon;
grant execute on function public.my_unused_keys() to authenticated;

-- -----------------------------------------------------------------------------
-- Table access for the Data API. Newer Supabase projects don't grant this
-- automatically: signed-in users may READ their own plan and history (RLS
-- above limits it to their own rows); keys are never readable from the browser.
-- -----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.entitlements, public.redemptions to authenticated;
-- Belt and braces: signed-in users and visitors can never write plan data
-- themselves (RLS already blocks it; this removes the privilege entirely).
revoke insert, update, delete, truncate on public.entitlements, public.redemptions from anon, authenticated;
revoke all on public.entitlements, public.redemptions from anon;
revoke all on public.license_keys from anon, authenticated;
grant all on public.license_keys, public.entitlements, public.redemptions to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Make the Data API notice new columns/functions right away.
notify pgrst, 'reload schema';


-- =============================================================================
-- Keep Discord roles linked to plans, both ways.
-- The database is the source of truth; the sync-roles job makes Discord match.
-- =============================================================================

-- When a plan row disappears (expired, ended by an admin, or deleted by hand in
-- the table editor), queue its Discord roles for removal.
create table if not exists public.role_removals (
  discord_id text primary key,
  queued_at  timestamptz not null default now()
);
alter table public.role_removals enable row level security;
revoke all on public.role_removals from anon, authenticated;
grant all on public.role_removals to service_role;

create or replace function public.queue_role_removal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.plan <> 'free' and coalesce(old.discord_id, '') <> '' then
    insert into public.role_removals (discord_id) values (old.discord_id)
    on conflict (discord_id) do update set queued_at = now();
  end if;
  return old;
end;
$$;
revoke all on function public.queue_role_removal() from public, anon, authenticated;

drop trigger if exists entitlements_queue_role_removal on public.entitlements;
create trigger entitlements_queue_role_removal
  after delete on public.entitlements
  for each row execute function public.queue_role_removal();

-- When the sync job last checked this member's role in Discord.
alter table public.entitlements add column if not exists role_checked_at timestamptz;

-- Admin helper: end someone's plan right now (SQL editor only).
--   select * from public.end_plan('DISCORD_USER_ID');
-- Removes the plan; their Discord role is taken away on the next sync run.
-- Their key history stays, so they can buy and redeem a new key straight away.
create or replace function public.end_plan(p_discord text)
returns table (ended_plan text, user_id uuid)
language sql
security definer
set search_path = public
as $$
  delete from public.entitlements e
   where e.discord_id = trim(p_discord)
  returning e.plan, e.user_id;
$$;
revoke all on function public.end_plan(text) from public, anon, authenticated;
grant execute on function public.end_plan(text) to service_role;
