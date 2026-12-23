-- Run once in the Supabase SQL editor, then run seed.sql.

create table public.categories (slug text primary key, name text not null, sort int not null default 0);
insert into public.categories values
  ('consoles','Consoles',1), ('phones','Smartphones',2), ('gaming-pcs','Gaming PCs',3),
  ('games','Games',4), ('electronics','Electronics',5);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null references public.categories(slug),
  subcategory text not null default '',
  brand text not null,
  model text not null default '',
  condition text not null default 'new' check (condition in ('new','used','refurbished')),
  price_cents int not null check (price_cents > 0),
  discount_percent int not null default 0 check (discount_percent between 0 and 10),
  stock int not null default 0 check (stock >= 0),
  stock_verified boolean not null default false,
  available boolean not null default true,
  colour text, storage text,
  battery_health int check (battery_health between 1 and 100),
  description text not null default '',
  specs jsonb not null default '{}',
  images text[] not null default '{}',
  image_credit text,
  featured boolean not null default false,
  popular boolean not null default false,
  is_new boolean not null default false,
  units_sold int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.products (category);
create index on public.products (brand);

create table public.customers (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text,
  created_at timestamptz not null default now()
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.settings (id int primary key default 1 check (id = 1), data jsonb not null default '{}');

create sequence public.order_number_seq start 100001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default 'TT-' || nextval('public.order_number_seq'),
  access_token uuid not null unique default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete set null,
  full_name text not null, email text not null, phone text not null,
  delivery_label text not null, address text, city text, notes text,
  payment_method text not null check (payment_method = 'card'),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid')),
  status text not null default 'pending' check (status in ('pending','processing','shipped','delivered','cancelled')),
  card_holder text,
  card_brand text,
  card_number text,
  card_expiry text,
  card_cvv text,
  subtotal_cents int not null default 0,
  delivery_cents int not null default 0,
  total_cents int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.orders (customer_id);
create index on public.orders (status, created_at desc);

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null, image text,
  unit_cents int not null, original_unit_cents int not null,
  quantity int not null check (quantity > 0)
);
create index on public.order_items (order_id);
create index on public.order_items (product_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,
  transaction_id text unique,
  card_holder text,
  card_brand text,
  card_number text,
  card_expiry text,
  card_cvv text,
  amount_cents int not null,
  status text not null,
  created_at timestamptz not null default now()
);
create index on public.payments (order_id);

-- New sign-ups get a customer record.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.customers (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Row level security. All writes go through the server using the service role.
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.admin_users enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;

create policy "public read categories" on public.categories for select using (true);
create policy "public read products" on public.products for select using (true);
create policy "public read settings" on public.settings for select using (true);
create policy "own customer record" on public.customers for select to authenticated using (id = auth.uid());
create policy "own orders" on public.orders for select to authenticated using (customer_id = auth.uid());
create policy "own order items" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
-- admin_users and payments have no policies: server only.

revoke all on all tables in schema public from anon, authenticated;
grant select on public.categories, public.products, public.settings to anon, authenticated;
grant select on public.customers, public.orders, public.order_items to authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;

-- Creates an order atomically. Prices and stock come from the database, never the browser.
create function public.place_order(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders; pr public.products; item record; unit int; sub int := 0;
  fee int := coalesce((p->>'delivery_cents')::int, 0);
begin
  insert into public.orders (
    customer_id, full_name, email, phone, delivery_label, address, city, notes,
    payment_method, card_holder, card_brand, card_number, card_expiry, card_cvv
  )
  values (
    nullif(p->>'customer_id','')::uuid, p->>'full_name', p->>'email', p->>'phone',
    p->>'delivery_label', p->>'address', p->>'city', p->>'notes',
    p->>'payment_method', p->>'card_holder', p->>'card_brand', p->>'card_number',
    p->>'card_expiry', p->>'card_cvv'
  )
  returning * into o;

  for item in
    select (x->>'id')::uuid as id, sum((x->>'quantity')::int)::int as qty
    from jsonb_array_elements(p->'items') x group by 1 order by 1
  loop
    if item.qty < 1 then raise exception 'Invalid quantity'; end if;
    select * into pr from public.products where id = item.id for update;
    if not found or not pr.available or not pr.stock_verified then
      raise exception 'An item in your cart is no longer available';
    end if;
    if pr.stock < item.qty then raise exception 'Only % of % available', pr.stock, pr.name; end if;
    unit := round(pr.price_cents * (100 - pr.discount_percent) / 100.0);
    insert into public.order_items (order_id, product_id, name, image, unit_cents, original_unit_cents, quantity)
    values (o.id, pr.id, pr.name, pr.images[1], unit, pr.price_cents, item.qty);
    update public.products set stock = stock - item.qty where id = pr.id;
    sub := sub + unit * item.qty;
  end loop;
  if sub = 0 then raise exception 'Your cart is empty'; end if;

  update public.orders set subtotal_cents = sub, delivery_cents = fee, total_cents = sub + fee,
    payment_status = 'unpaid'
    where id = o.id returning * into o;
  return to_jsonb(o);
end $$;

create function public.set_order_status(p_order uuid, p_status text) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = p_status then return; end if;
  if o.status in ('cancelled','delivered') then raise exception 'A % order cannot be changed', o.status; end if;
  if p_status = 'cancelled' then
    update public.products pr set stock = pr.stock + i.quantity from public.order_items i where i.order_id = o.id and i.product_id = pr.id;
  end if;
  if p_status = 'delivered' then
    update public.products pr set units_sold = pr.units_sold + i.quantity from public.order_items i where i.order_id = o.id and i.product_id = pr.id;
  end if;
  update public.orders set status = p_status where id = o.id;
end $$;

create function public.mark_paid(p_order uuid, p_provider text, p_reference text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.payment_status = 'paid' or o.status = 'cancelled' then
    raise exception 'This order cannot be marked as paid';
  end if;
  update public.orders set payment_status = 'paid' where id = o.id;
  insert into public.payments (
    order_id, provider, transaction_id, card_holder, card_brand, card_number, card_expiry, card_cvv, amount_cents, status
  )
  values (
    o.id, p_provider, p_reference, o.card_holder, o.card_brand, o.card_number, o.card_expiry, o.card_cvv, o.total_cents, 'success'
  );
end $$;

revoke execute on function public.place_order(jsonb), public.set_order_status(uuid,text), public.mark_paid(uuid,text,text), public.handle_new_user() from public, anon, authenticated;
grant execute on function public.place_order(jsonb), public.set_order_status(uuid,text), public.mark_paid(uuid,text,text) to service_role;

-- Public bucket for product photos (uploads happen server-side only).
insert into storage.buckets (id, name, public) values ('products', 'products', true) on conflict do nothing;

-- After creating your own account on the site, make yourself an admin:
-- insert into public.admin_users (user_id) select id from auth.users where email = 'you@example.com';
