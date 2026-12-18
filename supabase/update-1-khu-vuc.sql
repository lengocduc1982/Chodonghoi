-- Cập nhật 1: thêm KHU VỰC cho cửa hàng, chỉ nhận tiệm ở Đồng Hới và vùng lân cận.
-- Chạy một lần trong Supabase → SQL Editor. Chạy lại không sao.

alter table public.shops add column if not exists area text;

create or replace function public.valid_area(a text) returns boolean
language sql immutable as $$
  select a in ('Đồng Hới', 'Đồng Thuận', 'Đồng Sơn', 'Lân cận');
$$;

create or replace function public.register_shop(p jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare sid uuid; tok text;
begin
  if coalesce(trim(p->>'name'),'') = '' then raise exception 'Thiếu tên cửa hàng'; end if;
  if not public.valid_area(p->>'area') then
    raise exception 'Chợ Đồng Hới hiện chỉ nhận cửa hàng ở Đồng Hới và vùng lân cận';
  end if;
  if (select count(*) from public.shops where created_at > now() - interval '1 hour' and not approved) > 30 then
    raise exception 'Đang có quá nhiều đăng ký, thử lại sau';
  end if;
  insert into public.shops(name, cat, area, addr, phone, zalo, hours, map, approved)
  values (left(trim(p->>'name'),120), coalesce(nullif(p->>'cat',''),'Khác'), p->>'area', left(p->>'addr',200),
          left(p->>'phone',30), left(p->>'zalo',30), left(p->>'hours',40), left(p->>'map',500), false)
  returning id into sid;
  select token into tok from public.shop_secrets where shop_id = sid;
  return json_build_object('id', sid, 'token', tok);
end $$;

create or replace function public.owner_update_shop(t text, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare sid uuid := public.shop_id_for(t);
begin
  if sid is null then raise exception 'Link quản lý không đúng'; end if;
  if p ? 'area' and not public.valid_area(p->>'area') then raise exception 'Khu vực không hợp lệ'; end if;
  update public.shops set
    name  = case when p ? 'name'  then left(trim(p->>'name'),120) else name end,
    cat   = case when p ? 'cat'   then coalesce(nullif(p->>'cat',''),'Khác') else cat end,
    area  = case when p ? 'area'  then p->>'area' else area end,
    addr  = case when p ? 'addr'  then left(p->>'addr',200) else addr end,
    phone = case when p ? 'phone' then left(p->>'phone',30) else phone end,
    zalo  = case when p ? 'zalo'  then left(p->>'zalo',30) else zalo end,
    hours = case when p ? 'hours' then left(p->>'hours',40) else hours end,
    map   = case when p ? 'map'   then left(p->>'map',500) else map end,
    logo  = case when p ? 'logo'  then p->>'logo' else logo end,
    cover = case when p ? 'cover' then p->>'cover' else cover end
  where id = sid;
end $$;

grant execute on function public.register_shop(jsonb) to anon, authenticated;
grant execute on function public.owner_update_shop(text, jsonb) to anon, authenticated;
grant execute on function public.valid_area(text) to anon, authenticated;
