begin;

-- 1) Remove duplicate policies and keep one clear rule per operation.
drop policy if exists "Admins can view their own record" on public.admin_users;
drop policy if exists "Admins can view own admin record" on public.admin_users;
create policy "Admins can view own admin record"
on public.admin_users
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Customers view own profile" on public.customer_profiles;
create policy "Customers view own profile"
on public.customer_profiles
for select
to authenticated
using ((select auth.uid()) = id);

drop policy if exists "Customers insert own profile" on public.customer_profiles;
create policy "Customers insert own profile"
on public.customer_profiles
for insert
to authenticated
with check ((select auth.uid()) = id);

drop policy if exists "Customers update own profile" on public.customer_profiles;
create policy "Customers update own profile"
on public.customer_profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists "Customers view own order items" on public.order_items;
create policy "Customers view own order items"
on public.order_items
for select
to authenticated
using (
  exists (
    select 1
    from public.orders o
    where o.id = order_items.order_id
      and o.user_id = (select auth.uid())
  )
);

drop policy if exists "Admins can view orders" on public.orders;
drop policy if exists "Customers view own orders" on public.orders;
drop policy if exists "Customers create own orders" on public.orders;
create policy "Customers and admins can view orders"
on public.orders
for select
to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1
    from public.admin_users au
    where au.user_id = (select auth.uid())
  )
);

drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update order status"
on public.orders
for update
to authenticated
using (
  exists (
    select 1
    from public.admin_users au
    where au.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.admin_users au
    where au.user_id = (select auth.uid())
  )
);

drop policy if exists "Admins can manage products" on public.products;
drop policy if exists "Admins can insert products" on public.products;
drop policy if exists "Admins can update products" on public.products;
drop policy if exists "Admins can delete products" on public.products;

create policy "Admins can insert products"
on public.products
for insert
to authenticated
with check (
  exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid())
  )
);

create policy "Admins can update products"
on public.products
for update
to authenticated
using (
  exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid())
  )
);

create policy "Admins can delete products"
on public.products
for delete
to authenticated
using (
  exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid())
  )
);

-- Public visitors can only read active products. Keep this existing policy.
-- RLS on all five exposed tables remains enabled.

-- 2) Apply least-privilege table grants.
revoke all on table
  public.products,
  public.admin_users,
  public.customer_profiles,
  public.orders,
  public.order_items
from anon, authenticated;

grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

grant select on table public.admin_users to authenticated;

grant select on table public.customer_profiles to authenticated;
grant insert (id, full_name, phone, address)
  on table public.customer_profiles to authenticated;
grant update (full_name, phone, address)
  on table public.customer_profiles to authenticated;

grant select on table public.orders to authenticated;
grant update (status) on table public.orders to authenticated;

grant select on table public.order_items to authenticated;

-- 3) Make the trusted order function resistant to search_path shadowing and
-- malformed item payloads. Prices and stock are always read/locked in Postgres.
create or replace function public.place_order_secure(
  p_customer_name text,
  p_phone text,
  p_shipping_address text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_name text;
  v_price numeric;
  v_stock integer;
  v_total numeric := 0;
  v_items jsonb := '[]'::jsonb;
  v_order_id uuid;
  v_item_count integer;
begin
  if v_user_id is null then
    raise exception 'Please login first';
  end if;

  if p_customer_name is null
     or length(trim(p_customer_name)) < 2
     or length(trim(p_customer_name)) > 120
     or p_phone is null
     or length(trim(p_phone)) < 10
     or length(trim(p_phone)) > 20
     or p_shipping_address is null
     or length(trim(p_shipping_address)) < 10
     or length(trim(p_shipping_address)) > 500 then
    raise exception 'Invalid customer details';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Cart must be a JSON array';
  end if;

  v_item_count := jsonb_array_length(p_items);
  if v_item_count < 1 or v_item_count > 20 then
    raise exception 'Cart must contain between 1 and 20 products';
  end if;

  for v_item in
    select value from jsonb_array_elements(p_items) as items(value)
  loop
    if jsonb_typeof(v_item) is distinct from 'object' then
      raise exception 'Invalid cart item';
    end if;

    if coalesce(v_item->>'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Invalid product identifier';
    end if;

    if coalesce(v_item->>'quantity', '') !~ '^[0-9]{1,2}$' then
      raise exception 'Invalid product quantity';
    end if;

    v_product_id := (v_item->>'product_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;

    if v_quantity < 1 or v_quantity > 20 then
      raise exception 'Invalid product quantity';
    end if;

    select name, price, stock
      into v_name, v_price, v_stock
      from public.products
     where id = v_product_id
       and is_active = true
     for update;

    if not found then
      raise exception 'Product unavailable';
    end if;

    if v_stock < v_quantity then
      raise exception 'Insufficient stock for %', v_name;
    end if;

    v_total := v_total + (v_price * v_quantity);
    v_items := v_items || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product_id,
        'name', v_name,
        'quantity', v_quantity,
        'unit_price', v_price,
        'line_total', v_price * v_quantity
      )
    );

    update public.products
       set stock = stock - v_quantity
     where id = v_product_id;
  end loop;

  insert into public.orders (
    user_id, total_amount, status,
    shipping_address, customer_name, phone, items
  )
  values (
    v_user_id, round(v_total, 2), 'Pending',
    trim(p_shipping_address), trim(p_customer_name),
    trim(p_phone), v_items
  )
  returning id into v_order_id;

  return jsonb_build_object(
    'order_id', v_order_id,
    'total_amount', round(v_total, 2)
  );
end;
$function$;

alter function public.place_order_secure(text, text, text, jsonb)
  set search_path = '';

-- Trigger/event functions do not need browser/API EXECUTE grants.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

-- Only signed-in customers may invoke the verified order RPC.
revoke all on function public.place_order_secure(text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.place_order_secure(text, text, text, jsonb)
  to authenticated;

-- Future tables/functions created by the postgres migration owner should not
-- automatically become public API objects. Grant access explicitly per table.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public;

commit;
