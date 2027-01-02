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
