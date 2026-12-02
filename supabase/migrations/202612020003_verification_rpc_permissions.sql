begin;
revoke all on function public.start_verification_challenge(text,text,text,text,text,timestamptz),public.claim_verification_challenge(text,text,text,jsonb,text),public.verification_cleanup() from public,anon,authenticated;
grant execute on function public.start_verification_challenge(text,text,text,text,text,timestamptz),public.claim_verification_challenge(text,text,text,jsonb,text),public.verification_cleanup() to service_role;
commit;
