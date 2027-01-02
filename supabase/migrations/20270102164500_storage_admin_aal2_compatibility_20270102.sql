drop policy if exists "Admin image operations require MFA" on storage.objects;
create policy "Admin image operations require MFA" on storage.objects as restrictive for all to authenticated
using(bucket_id <> 'product-images' or private.admin_session_aal2_ok())
with check(bucket_id <> 'product-images' or private.admin_session_aal2_ok());
