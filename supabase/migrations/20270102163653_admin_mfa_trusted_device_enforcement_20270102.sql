create table if not exists private.admin_trusted_devices (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash bytea not null,
  device_label text not null default 'Trusted browser',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);
alter table private.admin_trusted_devices enable row level security;
revoke all on table private.admin_trusted_devices from public, anon, authenticated, service_role;

create or replace function private.admin_session_aal2_ok()
returns boolean language sql stable security definer set search_path = ''
as $function$
  select not exists (select 1 from public.admin_users au where au.user_id = auth.uid())
    or coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2';
$function$;

create or replace function private.admin_session_security_ok()
returns boolean language plpgsql stable security definer set search_path = ''
as $function$
declare v_user_id uuid := auth.uid(); v_headers jsonb; v_token text;
begin
  if v_user_id is null or not exists (select 1 from public.admin_users au where au.user_id=v_user_id) then return true; end if;
  if coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then return false; end if;
  v_headers := coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
  v_token := coalesce(v_headers->>'x-sck-admin-device','');
  if v_token !~ '^[a-f0-9]{64}$' then return false; end if;
  return exists(select 1 from private.admin_trusted_devices d where d.user_id=v_user_id and d.revoked_at is null and d.token_hash=extensions.digest(v_token,'sha256'));
end;
$function$;

create or replace function private.register_admin_device(p_device_label text default 'Trusted browser')
returns boolean language plpgsql security definer set search_path = ''
as $function$
declare v_user_id uuid:=auth.uid(); v_headers jsonb; v_token text; v_label text:=coalesce(nullif(trim(p_device_label),''),'Trusted browser'); v_registered uuid;
begin
 if v_user_id is null or not exists(select 1 from public.admin_users au where au.user_id=v_user_id) then raise exception 'Admin access required'; end if;
 if coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then raise exception 'Complete authenticator MFA before registering this browser'; end if;
 if char_length(v_label)>80 then raise exception 'Device label must be 80 characters or fewer'; end if;
 v_headers:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
 v_token:=coalesce(v_headers->>'x-sck-admin-device','');
 if v_token !~ '^[a-f0-9]{64}$' then raise exception 'Trusted browser token is missing or invalid'; end if;
 insert into private.admin_trusted_devices as current_device(user_id,token_hash,device_label,last_seen_at,revoked_at)
 values(v_user_id,extensions.digest(v_token,'sha256'),v_label,now(),null)
 on conflict(user_id) do update set token_hash=excluded.token_hash,device_label=excluded.device_label,last_seen_at=now(),revoked_at=null
 where current_device.revoked_at is not null or current_device.token_hash=excluded.token_hash
 returning user_id into v_registered;
 if v_registered is null then raise exception 'A different browser is already registered. Admin device recovery is required.'; end if;
 return true;
end;
$function$;
revoke all on function private.admin_session_aal2_ok() from public,anon;
revoke all on function private.admin_session_security_ok() from public,anon;
revoke all on function private.register_admin_device(text) from public,anon;
grant execute on function private.admin_session_aal2_ok() to authenticated;
grant execute on function private.admin_session_security_ok() to authenticated;

create or replace function public.admin_register_device(p_device_label text default 'Trusted browser')
returns boolean language sql security invoker set search_path = ''
as $function$ select private.register_admin_device(p_device_label); $function$;
revoke all on function public.admin_register_device(text) from public,anon;
grant execute on function public.admin_register_device(text) to authenticated;

drop policy if exists "Admin MFA and trusted browser gate" on public.campaigns;
create policy "Admin MFA and trusted browser gate" on public.campaigns as restrictive for all to authenticated using(private.admin_session_security_ok()) with check(private.admin_session_security_ok());
drop policy if exists "Admin MFA and trusted browser gate" on public.orders;
create policy "Admin MFA and trusted browser gate" on public.orders as restrictive for all to authenticated using(private.admin_session_security_ok()) with check(private.admin_session_security_ok());
drop policy if exists "Admin MFA and trusted browser gate" on public.products;
create policy "Admin MFA and trusted browser gate" on public.products as restrictive for all to authenticated using(private.admin_session_security_ok()) with check(private.admin_session_security_ok());
drop policy if exists "Admin MFA and trusted browser gate" on public.product_reviews;
create policy "Admin MFA and trusted browser gate" on public.product_reviews as restrictive for all to authenticated using(private.admin_session_security_ok()) with check(private.admin_session_security_ok());
drop policy if exists "Admin MFA and trusted browser gate" on public.shipments;
create policy "Admin MFA and trusted browser gate" on public.shipments as restrictive for all to authenticated using(private.admin_session_security_ok()) with check(private.admin_session_security_ok());
drop policy if exists "Admin MFA and trusted browser gate" on public.shipment_events;
create policy "Admin MFA and trusted browser gate" on public.shipment_events as restrictive for all to authenticated using(private.admin_session_security_ok()) with check(private.admin_session_security_ok());
drop policy if exists "Admin MFA and trusted browser gate" on public.staff_members;
create policy "Admin MFA and trusted browser gate" on public.staff_members as restrictive for all to authenticated using(private.admin_session_security_ok()) with check(private.admin_session_security_ok());

drop policy if exists "Admin image operations require MFA" on storage.objects;
create policy "Admin image operations require MFA" on storage.objects as restrictive for all to authenticated using(bucket_id <> 'product-images' or private.admin_session_aal2_ok()) with check(bucket_id <> 'product-images' or private.admin_session_aal2_ok());

create or replace function private.enforce_admin_session_security()
returns trigger language plpgsql security definer set search_path = ''
as $function$
begin
 if auth.uid() is not null and exists(select 1 from public.admin_users au where au.user_id=auth.uid()) and not private.admin_session_security_ok() then
   raise exception 'Admin MFA and registered browser verification required';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end;
$function$;
revoke all on function private.enforce_admin_session_security() from public,anon,authenticated;

drop trigger if exists enforce_admin_mfa_device_gate on public.campaigns;
create trigger enforce_admin_mfa_device_gate before insert or update or delete on public.campaigns for each row execute function private.enforce_admin_session_security();
drop trigger if exists enforce_admin_mfa_device_gate on public.orders;
create trigger enforce_admin_mfa_device_gate before insert or update or delete on public.orders for each row execute function private.enforce_admin_session_security();
drop trigger if exists enforce_admin_mfa_device_gate on public.products;
create trigger enforce_admin_mfa_device_gate before insert or update or delete on public.products for each row execute function private.enforce_admin_session_security();
drop trigger if exists enforce_admin_mfa_device_gate on public.product_reviews;
create trigger enforce_admin_mfa_device_gate before insert or update or delete on public.product_reviews for each row execute function private.enforce_admin_session_security();
drop trigger if exists enforce_admin_mfa_device_gate on public.shipments;
create trigger enforce_admin_mfa_device_gate before insert or update or delete on public.shipments for each row execute function private.enforce_admin_session_security();
drop trigger if exists enforce_admin_mfa_device_gate on public.shipment_events;
create trigger enforce_admin_mfa_device_gate before insert or update or delete on public.shipment_events for each row execute function private.enforce_admin_session_security();
drop trigger if exists enforce_admin_mfa_device_gate on public.staff_members;
create trigger enforce_admin_mfa_device_gate before insert or update or delete on public.staff_members for each row execute function private.enforce_admin_session_security();
