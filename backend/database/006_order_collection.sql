-- 006: every order line records which collection it was sold from: 'Vogue India' or 'Kridhya'.
-- Same create_order as 002_payments_shipping.sql with one extra field on each line ('collection').
-- Safe to run more than once. Orders placed before this still show the right label in the admin
-- (worked out from the product), but only new orders keep it permanently.

create or replace function public.create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  it jsonb; prod record; qty int; fin text; stock int;
  lines jsonb := '[]'::jsonb; sub int := 0;
  ship int := greatest(0, coalesce((p->>'shipping')::int, 0));
  mode text := coalesce(p->>'payment', 'manual');
  st text; pay text; no text; oid uuid;
begin
  if mode not in ('online', 'cod', 'manual') then raise exception 'INVALID_PAYMENT'; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 50 then
    raise exception 'EMPTY_BAG';
  end if;
  if coalesce(trim(p#>>'{customer,name}'), '') = '' or length(regexp_replace(coalesce(p#>>'{customer,phone}', ''), '\D', '', 'g')) < 10
     or coalesce(p#>>'{customer,email}', '') !~ '^\S+@\S+\.\S+$' or coalesce(p#>>'{address,pin}', '') !~ '^\d{6}$'
     or coalesce(trim(p#>>'{address,line1}'), '') = '' or coalesce(trim(p#>>'{address,city}'), '') = '' then
    raise exception 'INVALID_DETAILS';
  end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    qty := greatest(1, least(20, coalesce((it->>'qty')::int, 1)));
    fin := it->>'finish';
    select * into prod from public.products where slug = it->>'slug' and status = 'published' for update;
    if not found then raise exception 'UNAVAILABLE:%', coalesce(it->>'name', it->>'slug'); end if;
    if coalesce((prod.data #>> array['variants', fin, 'enabled'])::boolean, false) = false then
      raise exception 'UNAVAILABLE:% (%)', prod.data->>'name', fin;
    end if;
    stock := coalesce((prod.data #>> array['variants', fin, 'stock'])::int, 0);
    if stock < qty then raise exception 'OUT_OF_STOCK:% (%)|%', prod.data->>'name', fin, stock; end if;
    -- stock is held now; an unpaid online order releases it again when it expires (expire_unpaid_orders)
    update public.products set data = jsonb_set(data, array['variants', fin, 'stock'], to_jsonb(stock - qty)), updated_at = now() where id = prod.id;
    lines := lines || jsonb_build_object('slug', prod.slug, 'name', prod.data->>'name', 'finish', fin, 'qty', qty,
               'price', (prod.data->>'price')::int, 'image', prod.data->'images'->>0,
               'sku', coalesce(nullif(prod.data #>> array['variants', fin, 'sku'], ''), upper(left(prod.slug, 20)) || '-' || upper(left(fin, 1))),
               -- which collection the piece was sold from (Vogue India page or the Kridhya shop), fixed at the time of the order
               'collection', case when prod.data->>'listing' in ('vogue', 'both') then 'Vogue India' else 'Kridhya' end);
    sub := sub + qty * (prod.data->>'price')::int;
  end loop;

  st := case mode when 'online' then 'awaiting_payment' else 'placed' end;
  pay := case mode when 'cod' then 'cod' else 'pending' end;
  no := 'KRD-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
  insert into public.orders (order_no, status, customer, address, items, subtotal, shipping, total, payment_method, payment_status, note, shipping_quote)
  values (no, st,
          jsonb_build_object('name', trim(p#>>'{customer,name}'), 'email', trim(p#>>'{customer,email}'), 'phone', trim(p#>>'{customer,phone}')),
          p->'address', lines, sub, ship, sub + ship, mode, pay, left(p->>'note', 1000), p->'quote')
  returning id into oid;
  insert into public.order_events (order_id, status, note) values (oid, st,
    case mode when 'online' then 'Order created - waiting for online payment' when 'cod' then 'Order placed - Cash on Delivery' else 'Order placed on the website' end);
  return jsonb_build_object('id', oid, 'order_no', no, 'subtotal', sub, 'shipping', ship, 'total', sub + ship, 'status', st, 'items', lines);
end $$;
