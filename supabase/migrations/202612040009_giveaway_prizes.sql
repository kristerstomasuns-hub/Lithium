begin;
-- Giveaway keys are created only when the exact winner claims privately.
-- Registry and issuance are backend-only; paid/order issuance remains unchanged.
create table if not exists public.giveaway_awards (
 giveaway_ref text not null check (giveaway_ref ~ '^[A-Za-z0-9_-]{16,80}$'),
 discord_id text not null check (discord_id ~ '^[0-9]{17,20}$'),
 plan text not null check (plan in ('starter','pro','lifetime')),
 license_key text not null unique references public.license_keys(key) on delete restrict,
 issued_at timestamptz not null default now(),
 primary key(giveaway_ref,discord_id)
);
alter table public.giveaway_awards enable row level security;
revoke all on public.giveaway_awards from public,anon,authenticated;
grant select,insert,update,delete on public.giveaway_awards to service_role;

create or replace function public.issue_giveaway_prize(p_giveaway text,p_discord text,p_plan text)
returns text language plpgsql security definer set search_path=public,auth,extensions
as $$
declare v_key text; v_buyer uuid; v_plan text;
begin
 if p_giveaway is null or p_giveaway !~ '^[A-Za-z0-9_-]{16,80}$'
 or p_discord is null or p_discord !~ '^[0-9]{17,20}$'
 or p_plan is null or p_plan not in ('starter','pro','lifetime') then raise exception 'INVALID_GIVEAWAY'; end if;
 perform pg_advisory_xact_lock(hashtextextended('giveaway:'||p_giveaway||':'||p_discord,0));
 select license_key,plan into v_key,v_plan from public.giveaway_awards
 where giveaway_ref=p_giveaway and discord_id=p_discord;
 if found then
  if v_plan<>p_plan then raise exception 'GIVEAWAY_PRIZE_MISMATCH'; end if;
  return v_key;
 end if;
 select i.user_id into v_buyer from auth.identities i
 where i.provider='discord' and coalesce(i.identity_data->>'provider_id',i.identity_data->>'sub',i.provider_id)=p_discord
 order by i.created_at limit 1;
 loop
  v_key:=public.new_license_key();
  begin
   insert into public.license_keys(key,plan,note,buyer_user)
   values(v_key,p_plan,'giveaway',v_buyer);
   exit;
  exception when unique_violation then null;
  end;
 end loop;
 insert into public.giveaway_awards(giveaway_ref,discord_id,plan,license_key)
 values(p_giveaway,p_discord,p_plan,v_key);
 return v_key;
end;
$$;
revoke all on function public.issue_giveaway_prize(text,text,text) from public,anon,authenticated;
grant execute on function public.issue_giveaway_prize(text,text,text) to service_role;

-- buyer_user normally allows gifting. Giveaway awards are explicitly winner-bound.
-- Enforce inside the existing atomic redemption UPDATE so both redemption entry
-- points obey it without trusting the caller-provided Discord ID or browser.
create or replace function public.guard_giveaway_redemption()
returns trigger language plpgsql security definer set search_path=public,auth
as $$
declare v_winner text;
begin
 if new.redeemed_by is not null and old.redeemed_at is null then
  select discord_id into v_winner from public.giveaway_awards where license_key=old.key;
  if found and not exists (
   select 1 from auth.identities i where i.user_id=new.redeemed_by and i.provider='discord'
   and coalesce(i.identity_data->>'provider_id',i.identity_data->>'sub',i.provider_id)=v_winner
  ) then raise exception 'KEY_INVALID'; end if;
 end if;
 return new;
end;
$$;
revoke all on function public.guard_giveaway_redemption() from public,anon,authenticated;
drop trigger if exists guard_giveaway_redemption on public.license_keys;
create trigger guard_giveaway_redemption before update of redeemed_by on public.license_keys
for each row execute function public.guard_giveaway_redemption();

commit;
