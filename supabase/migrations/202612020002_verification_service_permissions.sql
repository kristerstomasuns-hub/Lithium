begin;
grant select,insert,update,delete on public.verification_policy,public.verification_challenges,public.verification_jobs,public.verification_assoc,public.verification_audit to service_role;
do $$ declare s record; begin
 for s in select distinct pg_get_serial_sequence('public.'||t.tablename,a.attname) as seq from pg_tables t join pg_class c on c.relname=t.tablename join pg_namespace n on n.oid=c.relnamespace and n.nspname='public' join pg_attribute a on a.attrelid=c.oid and a.attnum>0 where t.schemaname='public' and t.tablename in ('verification_policy','verification_challenges','verification_jobs','verification_assoc','verification_audit') loop
 if s.seq is not null then execute format('grant usage,select on sequence %s to service_role',s.seq);end if;
 end loop;
end $$;
commit;
