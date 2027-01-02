create or replace function public.admin_verify_access()
returns boolean language sql stable security invoker set search_path = ''
as $function$ select private.admin_session_security_ok(); $function$;
revoke all on function public.admin_verify_access() from public, anon;
grant execute on function public.admin_verify_access() to authenticated;
