begin;
create schema if not exists private;
create table public.website_health_status (
  id smallint primary key check (id = 1),
  availability text not null check (availability in ('unknown','operational','degraded','unavailable')),
  note text not null default '' check (char_length(note) <= 140)
);
insert into public.website_health_status (id, availability) values (1, 'unknown');
alter table public.website_health_status enable row level security;
revoke all on public.website_health_status from public, anon, authenticated;
grant select on public.website_health_status to anon, authenticated;
grant update (availability, note) on public.website_health_status to authenticated;
create policy website_health_public_read on public.website_health_status for select to anon, authenticated using (true);
create function private.can_edit_website_health() returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.identities
    where user_id = auth.uid() and provider = 'discord' and provider_id = '805839629315604550'
  );
$$;
revoke all on function private.can_edit_website_health() from public;
grant execute on function private.can_edit_website_health() to authenticated;
create policy website_health_admin_update on public.website_health_status for update to authenticated
  using ((select private.can_edit_website_health()))
  with check ((select private.can_edit_website_health()) and availability in ('operational','degraded','unavailable'));
commit;
