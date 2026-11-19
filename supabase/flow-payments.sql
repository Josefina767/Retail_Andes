-- Ejecutar una vez en el SQL Editor de Supabase, después de schema.sql.
-- Solo el backend (service_role) puede leer o actualizar esta tabla.
create table if not exists public.flow_payments (
  commerce_order text primary key,
  flow_token text unique,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  items jsonb not null,
  amount integer not null check (amount > 0),
  state text not null default 'pending' check (state in ('pending', 'paid', 'completed', 'failed')),
  order_id bigint references public.orders(id),
  created_at timestamptz not null default now()
);

alter table public.flow_payments enable row level security;
revoke all on public.flow_payments from anon, authenticated, public;
grant all on public.flow_payments to service_role;

create or replace function public.complete_flow_order(p_commerce_order text, p_flow_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  payment_row public.flow_payments%rowtype;
  order_result jsonb;
begin
  select * into payment_row from public.flow_payments
    where commerce_order = p_commerce_order and flow_token = p_flow_token
    for update;
  if not found then raise exception 'Pago Flow no encontrado'; end if;
  if payment_row.state = 'completed' then
    return jsonb_build_object('order_id', payment_row.order_id);
  end if;
  if payment_row.state <> 'paid' then raise exception 'Pago aún no confirmado'; end if;

  order_result := public.place_order(
    payment_row.customer_name,
    payment_row.customer_email,
    payment_row.customer_phone,
    payment_row.items
  );
  update public.flow_payments
    set state = 'completed', order_id = (order_result->>'order_id')::bigint
    where commerce_order = p_commerce_order;
  return jsonb_build_object('order_id', (order_result->>'order_id')::bigint);
end;
$$;

revoke all on function public.complete_flow_order(text, text) from public, anon, authenticated;
grant execute on function public.complete_flow_order(text, text) to service_role;
