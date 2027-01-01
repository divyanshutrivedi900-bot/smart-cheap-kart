-- Cover foreign-key lookups used by customer order history and order item joins.
create index if not exists order_items_order_id_idx
  on public.order_items (order_id);

create index if not exists order_items_product_id_idx
  on public.order_items (product_id);

create index if not exists orders_user_id_idx
  on public.orders (user_id);