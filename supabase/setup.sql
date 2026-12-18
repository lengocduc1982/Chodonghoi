-- =====================================================================
-- CHỢ ĐỒNG HỚI – cài đặt cơ sở dữ liệu trên Supabase
-- Cách chạy: Supabase → SQL Editor → New query → dán toàn bộ file này
--            → bấm Run. Sau đó chạy lệnh thêm email quản trị (xem README).
-- Chạy lại nhiều lần không sao (các lệnh đều kiểm tra trước).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Bảng ----------
create table if not exists public.shops (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  cat         text not null default 'Khác',
  addr        text check (char_length(addr) <= 200),
  phone       text check (char_length(phone) <= 30),
  zalo        text check (char_length(zalo) <= 30),
  hours       text check (char_length(hours) <= 40),
  map         text check (char_length(map) <= 500),
  logo        text,
  cover       text,
  approved    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.shop_secrets (
  shop_id  uuid primary key references public.shops(id) on delete cascade,
  token    text not null unique default encode(gen_random_bytes(18), 'hex')
);

create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 200),
  cat         text,
  price       bigint check (price is null or price >= 0),
  price_text  text check (char_length(price_text) <= 60),
  img         text,
  created_at  timestamptz not null default now()
);
create index if not exists items_shop_idx on public.items(shop_id);

-- Người quản trị (mày). Đăng nhập trang admin bằng email này.
create table if not exists public.admins (email text primary key);
-- Thêm email quản trị bằng lệnh riêng (xem README):
-- insert into public.admins(email) values ('email@cua-may.com');

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where email = (auth.jwt() ->> 'email'));
$$;

-- Mỗi tiệm tự có một mã bí mật để sửa hàng của mình
create or replace function public.make_secret() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.shop_secrets(shop_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists shops_secret on public.shops;
create trigger shops_secret after insert on public.shops
  for each row execute function public.make_secret();

-- ---------- Quyền truy cập (RLS) ----------
alter table public.shops        enable row level security;
alter table public.items        enable row level security;
alter table public.shop_secrets enable row level security;
alter table public.admins       enable row level security;

drop policy if exists "doc tiem da duyet" on public.shops;
create policy "doc tiem da duyet" on public.shops for select using (approved or public.is_admin());

drop policy if exists "doc hang tiem da duyet" on public.items;
create policy "doc hang tiem da duyet" on public.items for select
  using (exists (select 1 from public.shops s where s.id = shop_id and (s.approved or public.is_admin())));

drop policy if exists "admin sua tiem" on public.shops;
create policy "admin sua tiem" on public.shops for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin sua hang" on public.items;
create policy "admin sua hang" on public.items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin xem ma" on public.shop_secrets;
create policy "admin xem ma" on public.shop_secrets for select to authenticated using (public.is_admin());
drop policy if exists "admin xem admin" on public.admins;
create policy "admin xem admin" on public.admins for select to authenticated using (public.is_admin());

-- ---------- Hàm cho chủ tiệm (dùng mã bí mật trong link quản lý) ----------
create or replace function public.shop_id_for(t text) returns uuid
language sql stable security definer set search_path = public as $$
  select shop_id from public.shop_secrets where token = t;
$$;
revoke all on function public.shop_id_for(text) from public, anon, authenticated;

-- Chủ tiệm tự đăng ký: tạo tiệm chờ duyệt, trả về mã bí mật
create or replace function public.register_shop(p jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare sid uuid; tok text;
begin
  if coalesce(trim(p->>'name'),'') = '' then raise exception 'Thiếu tên cửa hàng'; end if;
  if (select count(*) from public.shops where created_at > now() - interval '1 hour' and not approved) > 30 then
    raise exception 'Đang có quá nhiều đăng ký, thử lại sau';
  end if;
  insert into public.shops(name, cat, addr, phone, zalo, hours, map, approved)
  values (left(trim(p->>'name'),120), coalesce(nullif(p->>'cat',''),'Khác'), left(p->>'addr',200),
          left(p->>'phone',30), left(p->>'zalo',30), left(p->>'hours',40), left(p->>'map',500), false)
  returning id into sid;
  select token into tok from public.shop_secrets where shop_id = sid;
  return json_build_object('id', sid, 'token', tok);
end $$;

create or replace function public.owner_get(t text) returns json
language plpgsql stable security definer set search_path = public as $$
declare sid uuid := public.shop_id_for(t);
begin
  if sid is null then raise exception 'Link quản lý không đúng'; end if;
  return json_build_object(
    'shop',  (select row_to_json(s) from public.shops s where s.id = sid),
    'items', coalesce((select json_agg(i order by i.created_at desc) from public.items i where i.shop_id = sid), '[]'::json));
end $$;

create or replace function public.owner_update_shop(t text, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.shop_id_for(t);
begin
  if sid is null then raise exception 'Link quản lý không đúng'; end if;
  update public.shops set
    name  = case when p ? 'name'  then left(trim(p->>'name'),120) else name end,
    cat   = case when p ? 'cat'   then coalesce(nullif(p->>'cat',''),'Khác') else cat end,
    addr  = case when p ? 'addr'  then left(p->>'addr',200) else addr end,
    phone = case when p ? 'phone' then left(p->>'phone',30) else phone end,
    zalo  = case when p ? 'zalo'  then left(p->>'zalo',30) else zalo end,
    hours = case when p ? 'hours' then left(p->>'hours',40) else hours end,
    map   = case when p ? 'map'   then left(p->>'map',500) else map end,
    logo  = case when p ? 'logo'  then p->>'logo' else logo end,
    cover = case when p ? 'cover' then p->>'cover' else cover end
  where id = sid;
end $$;

create or replace function public.owner_add_items(t text, rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.shop_id_for(t); n int;
begin
  if sid is null then raise exception 'Link quản lý không đúng'; end if;
  if jsonb_array_length(rows) > 300 then raise exception 'Mỗi lần tối đa 300 món'; end if;
  insert into public.items(shop_id, name, cat, price, price_text, img)
  select sid, left(trim(r->>'name'),200), nullif(r->>'cat',''),
         case when (r->>'price') ~ '^\d{1,12}$' then (r->>'price')::bigint end,
         left(nullif(r->>'price_text',''),60), nullif(r->>'img','')
  from jsonb_array_elements(rows) r
  where coalesce(trim(r->>'name'),'') <> '';
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.owner_update_item(t text, item uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.shop_id_for(t);
begin
  if sid is null then raise exception 'Link quản lý không đúng'; end if;
  update public.items set
    name       = case when p ? 'name' then left(trim(p->>'name'),200) else name end,
    cat        = case when p ? 'cat' then nullif(p->>'cat','') else cat end,
    price      = case when p ? 'price' then (case when (p->>'price') ~ '^\d{1,12}$' then (p->>'price')::bigint end) else price end,
    price_text = case when p ? 'price_text' then left(nullif(p->>'price_text',''),60) else price_text end,
    img        = case when p ? 'img' then nullif(p->>'img','') else img end
  where id = item and shop_id = sid;
end $$;

create or replace function public.owner_delete_item(t text, item uuid) returns void
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.shop_id_for(t);
begin
  if sid is null then raise exception 'Link quản lý không đúng'; end if;
  delete from public.items where id = item and shop_id = sid;
end $$;

grant execute on function public.register_shop(jsonb)                to anon, authenticated;
grant execute on function public.owner_get(text)                      to anon, authenticated;
grant execute on function public.owner_update_shop(text, jsonb)       to anon, authenticated;
grant execute on function public.owner_add_items(text, jsonb)         to anon, authenticated;
grant execute on function public.owner_update_item(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.owner_delete_item(text, uuid)        to anon, authenticated;

-- ---------- Kho ảnh ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create or replace function public.shop_exists(sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shops where id::text = sid);
$$;
grant execute on function public.shop_exists(text) to anon, authenticated;

-- Ảnh chỉ được tải vào thư mục mang mã của một tiệm có thật
drop policy if exists "tai anh vao thu muc tiem" on storage.objects;
create policy "tai anh vao thu muc tiem" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'photos'
    and public.shop_exists((storage.foldername(name))[1])
  );

-- ---------- Cấp quyền bảng (Supabase bản mới không tự cấp) ----------
grant usage on schema public to anon, authenticated;
grant select on public.shops, public.items to anon, authenticated;
grant insert, update, delete on public.shops, public.items to authenticated;
grant select on public.shop_secrets, public.admins to authenticated;
