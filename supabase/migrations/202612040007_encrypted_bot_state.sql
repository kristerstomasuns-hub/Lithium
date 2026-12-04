begin;
create table if not exists public.lithium_bot_state (
 scope text primary key,
 revision bigint not null check(revision>0),
 envelope jsonb not null,
 updated_at timestamptz not null default now(),
 check(octet_length(envelope::text)<=16777216)
);
alter table public.lithium_bot_state enable row level security;
revoke all on public.lithium_bot_state from public,anon,authenticated;
grant select,insert,update on public.lithium_bot_state to service_role;
create or replace function public.save_lithium_bot_state(p_scope text,p_revision bigint,p_envelope jsonb)
returns bigint language plpgsql security definer set search_path=public as $$
declare next_revision bigint;
begin
 if p_scope<>'1547954845154148393:1522242278624727041' or p_revision<0 or p_envelope->>'version'<>'1' or octet_length(p_envelope::text)>16777216 then raise exception 'invalid state';end if;
 if p_revision=0 then
  insert into lithium_bot_state(scope,revision,envelope) values(p_scope,1,p_envelope) on conflict do nothing returning revision into next_revision;
 else
  update lithium_bot_state set revision=revision+1,envelope=p_envelope,updated_at=now() where scope=p_scope and revision=p_revision returning revision into next_revision;
 end if;
 if next_revision is null then raise exception 'state revision conflict';end if;
 return next_revision;
end;$$;
revoke all on function public.save_lithium_bot_state(text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.save_lithium_bot_state(text,bigint,jsonb) to service_role;
commit;
