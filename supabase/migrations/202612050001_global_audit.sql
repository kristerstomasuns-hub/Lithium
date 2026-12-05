begin;
create table if not exists public.lithium_audit_events (
 id bigint generated always as identity primary key,
 event_id uuid not null unique,
 guild_id text not null check (guild_id='1522242278624727041'),
 category text not null check (category in ('admin','tickets','giveaways','verification','moderation')),
 action text not null check (action ~ '^[a-z0-9_.:-]{1,80}$'),
 actor_id text check (actor_id ~ '^[0-9]{17,20}$'),
 target_id text check (target_id ~ '^[0-9]{17,20}$'),
 resource_id text check (length(resource_id)<=100),
 outcome text not null check (outcome in ('success','failed','blocked','observed')),
 occurred_at timestamptz not null,
 recorded_at timestamptz not null default clock_timestamp(),
 before_data jsonb,
 after_data jsonb,
 detail jsonb not null default '{}'::jsonb,
 check (octet_length(coalesce(before_data::text,'') || coalesce(after_data::text,'') || detail::text)<=20000)
);
create index if not exists lithium_audit_member_target on public.lithium_audit_events(guild_id,target_id,id desc);
create index if not exists lithium_audit_member_actor on public.lithium_audit_events(guild_id,actor_id,id desc);
create index if not exists lithium_audit_category on public.lithium_audit_events(guild_id,category,id desc);
alter table public.lithium_audit_events enable row level security;
revoke all on public.lithium_audit_events from public,anon,authenticated,service_role;
grant select,insert on public.lithium_audit_events to service_role;
revoke all on sequence public.lithium_audit_events_id_seq from public,anon,authenticated;
grant usage,select on sequence public.lithium_audit_events_id_seq to service_role;
comment on table public.lithium_audit_events is 'Backend-only append-only audit history. Runtime cannot update/delete. Secrets/raw network identifiers must not be inserted. Before/after snapshots aid investigation; no automatic rollback is implied.';
notify pgrst,'reload schema';
commit;
