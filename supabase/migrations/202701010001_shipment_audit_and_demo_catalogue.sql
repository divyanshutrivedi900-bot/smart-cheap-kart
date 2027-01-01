-- Applied to Supabase project lxuvisuylgtxnhplwjgc on 2027-01-01.
-- Admin-only shipment detail updates with role-aware staff assignment and an audit event.
create or replace function public.admin_update_shipment_details(
  p_shipment_id uuid,
  p_carrier text,
  p_tracking_number text,
  p_tracking_url text,
  p_estimated_delivery_at timestamptz,
  p_assigned_staff_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_admin uuid := auth.uid();
  v_old public.shipments%rowtype;
  v_new public.shipments%rowtype;
  v_required_role text;
  v_event_id uuid;
  v_parts text[] := array[]::text[];
begin
  if v_admin is null or not exists (select 1 from public.admin_users au where au.user_id=v_admin) then
    raise exception 'Admin access required';
  end if;
  if p_carrier is not null and (length(trim(p_carrier))<2 or length(trim(p_carrier))>80) then
    raise exception 'Carrier name must be between 2 and 80 characters';
  end if;
  if p_tracking_number is not null and (length(trim(p_tracking_number))<3 or length(trim(p_tracking_number))>80) then
    raise exception 'Tracking number must be between 3 and 80 characters';
  end if;
  if p_tracking_url is not null and (length(trim(p_tracking_url))>500 or trim(p_tracking_url) !~* '^https://[^[:space:]]+$') then
    raise exception 'Tracking URL must be a valid HTTPS URL';
  end if;
  select * into v_old from public.shipments where id=p_shipment_id for update;
  if not found then raise exception 'Shipment not found'; end if;
  if p_assigned_staff_id is not null then
    v_required_role := case
      when v_old.shipment_status='processing' then 'warehouse'
      when v_old.shipment_status in ('packed','manifested') then 'dispatch'
      when v_old.shipment_status in ('picked_up','in_transit','at_destination','out_for_delivery','delivery_failed','exception','rto_initiated','rto_in_transit') then 'delivery'
      else null end;
    if v_required_role is null or not exists (
      select 1 from public.staff_members sm where sm.user_id=p_assigned_staff_id and sm.is_active=true and sm.role=v_required_role
    ) then raise exception 'Choose an active staff member for the current shipment stage'; end if;
  end if;
  update public.shipments set
    carrier=nullif(trim(coalesce(p_carrier,'')),''),
    tracking_number=nullif(trim(coalesce(p_tracking_number,'')),''),
    tracking_url=nullif(trim(coalesce(p_tracking_url,'')),''),
    estimated_delivery_at=p_estimated_delivery_at,
    assigned_staff_id=p_assigned_staff_id,
    updated_at=now()
  where id=p_shipment_id returning * into v_new;
  if v_old.carrier is distinct from v_new.carrier then v_parts:=array_append(v_parts,'Courier: '||coalesce(v_new.carrier,'not set')); end if;
  if v_old.tracking_number is distinct from v_new.tracking_number then v_parts:=array_append(v_parts,'Tracking number: '||coalesce(v_new.tracking_number,'removed')); end if;
  if v_old.estimated_delivery_at is distinct from v_new.estimated_delivery_at then
    v_parts:=array_append(v_parts,'Estimated delivery: '||coalesce(to_char(v_new.estimated_delivery_at at time zone 'UTC','YYYY-MM-DD HH24:MI')||' UTC','not set'));
  end if;
  if v_old.assigned_staff_id is distinct from v_new.assigned_staff_id then v_parts:=array_append(v_parts,'Delivery assignment updated'); end if;
  if cardinality(v_parts)>0 then
    insert into public.shipment_events(shipment_id,status,title,description,source,occurred_at,created_by)
    values(p_shipment_id,v_new.shipment_status,'Shipment details updated',array_to_string(v_parts,' · '),'staff',now(),v_admin)
    returning id into v_event_id;
  end if;
  return v_event_id;
end;
$function$;
revoke all on function public.admin_update_shipment_details(uuid,text,text,text,timestamptz,uuid) from public,anon;
grant execute on function public.admin_update_shipment_details(uuid,text,text,text,timestamptz,uuid) to authenticated;

-- Hide obvious test/demo products, preserving products referenced by historical orders.
update public.products p
set is_active=false
where lower(btrim(p.name)) in ('test product','smart cheap kart demo product')
  and p.is_active=true
  and not exists (select 1 from public.order_items oi where oi.product_id=p.id);