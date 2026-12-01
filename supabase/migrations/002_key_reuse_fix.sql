-- Security fix: a key stays used forever once redeemed.
-- Before: deleting an account set license_keys.redeemed_by to NULL, which made
-- that account's keys redeemable again. Now "used" = redeemed_at is set.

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

  if v_active and v_cur.plan = 'lifetime' then
    raise exception 'ALREADY_LIFETIME';
  end if;

  update public.license_keys
     set redeemed_by = p_user, redeemed_at = now()
   where key = v_key and redeemed_by is null and redeemed_at is null and plan <> 'free'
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

create or replace function public.check_license(p_key text, p_hwid_hash text)
returns table (ok boolean, reason text, plan text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_redeemed timestamptz;
  v public.entitlements%rowtype;
begin
  select redeemed_by, redeemed_at into v_user, v_redeemed
    from public.license_keys
   where key = upper(regexp_replace(coalesce(p_key, ''), '\s', '', 'g'));
  if not found then
    return query select false, 'KEY_INVALID'::text, null::text, null::timestamptz; return;
  end if;
  if v_user is null then
    -- Used by an account that no longer exists: the key is dead.
    if v_redeemed is not null then
      return query select false, 'KEY_INVALID'::text, null::text, null::timestamptz; return;
    end if;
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
