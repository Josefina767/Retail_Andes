-- Ejecuta este archivo en el SQL Editor de tu proyecto Supabase.
create table if not exists public.products (
  id text primary key,
  name text not null,
  price integer not null check (price >= 0),
  emoji text not null default '🛍️',
  description text not null default '',
  active boolean not null default true
);

create table if not exists public.inventory (
  product_id text not null references public.products(id) on delete cascade,
  location text not null,
  quantity integer not null default 0 check (quantity >= 0),
  primary key (product_id, location)
);

create table if not exists public.orders (
  id bigint generated always as identity primary key,
  customer_name text not null,
  email text not null,
  phone text not null,
  subtotal integer not null,
  shipping integer not null,
  total integer not null,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id),
  product_name text not null,
  unit_price integer not null,
  quantity integer not null check (quantity > 0),
  delivery text not null check (delivery in ('pickup', 'ship')),
  location text not null
);

alter table public.products enable row level security;
alter table public.inventory enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products" on public.products for select using (active);
drop policy if exists "Public can read inventory" on public.inventory;
create policy "Public can read inventory" on public.inventory for select using (true);
grant select on public.products, public.inventory to anon, authenticated;

create or replace function public.place_order(
  customer_name text,
  customer_email text,
  customer_phone text,
  items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  product_row public.products%rowtype;
  order_id bigint;
  subtotal integer := 0;
  shipping integer := 0;
  qty integer;
  delivery_mode text;
  chosen_location text;
begin
  if length(trim(customer_name)) < 2 or position('@' in customer_email) < 2
     or length(trim(customer_phone)) < 6 or jsonb_typeof(items) <> 'array'
     or jsonb_array_length(items) = 0 then
    raise exception 'Datos de compra inválidos';
  end if;

  for item in select value from jsonb_array_elements(items) loop
    qty := (item->>'qty')::integer;
    delivery_mode := item->>'delivery';
    chosen_location := item->>'where';
    if qty < 1 or qty > 10 or delivery_mode not in ('pickup', 'ship') then
      raise exception 'Cantidad o entrega inválida';
    end if;
    select * into product_row from public.products
      where id = item->>'id' and active for share;
    if not found then raise exception 'Producto no disponible'; end if;
    subtotal := subtotal + product_row.price * qty;
    if delivery_mode = 'ship' then shipping := 4990; end if;
  end loop;

  insert into public.orders(customer_name, email, phone, subtotal, shipping, total)
  values (trim(customer_name), trim(customer_email), trim(customer_phone), subtotal, shipping, subtotal + shipping)
  returning id into order_id;

  for item in select value from jsonb_array_elements(items) loop
    qty := (item->>'qty')::integer;
    delivery_mode := item->>'delivery';
    chosen_location := item->>'where';
    select * into product_row from public.products
      where id = item->>'id' and active for share;
    if delivery_mode = 'ship' then
      chosen_location := 'Centro de Distribución';
    else
      chosen_location := regexp_replace(chosen_location, '^Retiro · ', '');
    end if;
    update public.inventory set quantity = quantity - qty
      where product_id = product_row.id and location = chosen_location and quantity >= qty;
    if not found then raise exception 'Stock insuficiente para %', product_row.name; end if;
    insert into public.order_items(order_id, product_id, product_name, unit_price, quantity, delivery, location)
    values (order_id, product_row.id, product_row.name, product_row.price, qty, delivery_mode, chosen_location);
  end loop;

  return jsonb_build_object('order_id', order_id, 'total', subtotal + shipping);
end;
$$;

revoke all on function public.place_order(text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, jsonb) to anon, authenticated;

insert into public.products(id, name, price, emoji, description) values
('refri','Refrigerador No Frost 350L',389990,'🧊','Refrigerador No Frost de 350 litros, eficiencia energética A+, sistema de enfriamiento uniforme.'),
('tv','Smart TV 55” 4K',329990,'📺','Smart TV 4K UHD de 55 pulgadas con acceso a tus aplicaciones favoritas.'),
('ollas','Set Ollas Antiadherentes',45990,'🍳','Set de cocina antiadherente, práctico y durable para el uso diario.'),
('sofa','Sofá 3 Cuerpos Gris',219990,'🛋️','Sofá de tres cuerpos con tapiz gris. Disponibilidad desde el centro de distribución.')
on conflict (id) do update set name=excluded.name, price=excluded.price, emoji=excluded.emoji, description=excluded.description;

insert into public.inventory(product_id, location, quantity) values
('refri','Providencia',4),('refri','Valparaíso',0),('refri','Concepción',2),('refri','Centro de Distribución',12),
('tv','Providencia',0),('tv','Valparaíso',3),('tv','Concepción',1),('tv','Centro de Distribución',8),
('ollas','Providencia',8),('ollas','Valparaíso',5),('ollas','Concepción',3),('ollas','Centro de Distribución',20),
('sofa','Providencia',0),('sofa','Valparaíso',0),('sofa','Concepción',0),('sofa','Centro de Distribución',3)
on conflict (product_id, location) do nothing;
