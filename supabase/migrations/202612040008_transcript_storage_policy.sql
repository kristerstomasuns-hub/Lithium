begin;
create policy lithium_transcripts_no_browser_access on storage.objects as restrictive for all to public using (bucket_id <> 'lithium-transcripts') with check (bucket_id <> 'lithium-transcripts');
commit;
