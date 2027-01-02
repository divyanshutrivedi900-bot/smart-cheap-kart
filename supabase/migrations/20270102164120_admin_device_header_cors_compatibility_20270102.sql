create or replace function private.admin_session_security_ok()
returns boolean language plpgsql stable security definer set search_path = ''
as $function$
declare v_user_id uuid:=auth.uid(); v_headers jsonb; v_client_info text; v_token text;
begin
 if v_user_id is null or not exists(select 1 from public.admin_users au where au.user_id=v_user_id) then return true; end if;
 if coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then return false; end if;
 v_headers:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
 v_client_info:=coalesce(v_headers->>'x-client-info','');
 v_token:=substring(v_client_info from '(?:^|[ ;])sck-device=([a-f0-9]{64})(?:$|[ ;])');
 if v_token is null then return false; end if;
 return exists(select 1 from private.admin_trusted_devices d where d.user_id=v_user_id and d.revoked_at is null and d.token_hash=extensions.digest(v_token,'sha256'));
end;
$function$;

create or replace function private.register_admin_device(p_device_label text default 'Trusted browser')
returns boolean language plpgsql security definer set search_path = ''
as $function$
declare v_user_id uuid:=auth.uid(); v_headers jsonb; v_client_info text; v_token text; v_label text:=coalesce(nullif(trim(p_device_label),''),'Trusted browser'); v_registered uuid;
begin
 if v_user_id is null or not exists(select 1 from public.admin_users au where au.user_id=v_user_id) then raise exception 'Admin access required'; end if;
 if coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then raise exception 'Complete authenticator MFA before registering this browser'; end if;
 if char_length(v_label)>80 then raise exception 'Device label must be 80 characters or fewer'; end if;
 v_headers:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
 v_client_info:=coalesce(v_headers->>'x-client-info','');
 v_token:=substring(v_client_info from '(?:^|[ ;])sck-device=([a-f0-9]{64})(?:$|[ ;])');
 if v_token is null then raise exception 'Trusted browser token is missing or invalid'; end if;
 insert into private.admin_trusted_devices as current_device(user_id,token_hash,device_label,last_seen_at,revoked_at)
 values(v_user_id,extensions.digest(v_token,'sha256'),v_label,now(),null)
 on conflict(user_id) do update set token_hash=excluded.token_hash,device_label=excluded.device_label,last_seen_at=now(),revoked_at=null
 where current_device.revoked_at is not null or current_device.token_hash=excluded.token_hash
 returning user_id into v_registered;
 if v_registered is null then raise exception 'A different browser is already registered. Admin device recovery is required.'; end if;
 return true;
end;
$function$;

drop policy if exists "Admin image operations require MFA" on storage.objects;
create policy "Admin image operations require MFA" on storage.objects as restrictive for all to authenticated
using(bucket_id <> 'product-images' or private.admin_session_security_ok())
with check(bucket_id <> 'product-images' or private.admin_session_security_ok());
