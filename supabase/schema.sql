-- ============================================================================
-- ĐẢO CHI TIÊU GIA ĐÌNH 3D — SUPABASE MULTI-FAMILY SCHEMA (RLS ISOLATED)
-- ============================================================================
-- Cách dùng:
-- 1. Vào Supabase Dashboard -> Authentication -> Providers -> Bật "Anonymous Sign-Ins".
-- 2. Vào SQL Editor -> Dán toàn bộ file này và bấm Run.
-- 3. Bật Realtime cho bảng `transactions` (Database -> Replication -> supabase_realtime).
-- 4. Điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY vào file .env của app.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Bảng Gia Đình (Mỗi gia đình 1 mã riêng + mã PIN băm bằng bcrypt)
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  family_code text not null unique,
  family_name text not null,
  pin_hash text not null,
  monthly_budget bigint not null default 30000000,
  created_at timestamptz not null default now()
);

-- 2. Bảng Thiết Bị Đã Xác Thực (Liên kết auth.uid() của từng máy với 1 gia đình)
create table if not exists public.family_devices (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

-- 3. Bảng Giao Dịch Chi Tiêu & Thu Nhập (Tách biệt tuyệt đối theo family_id)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  tx_type text not null default 'expense' check (tx_type in ('expense', 'income')),
  payment_method text not null default 'cash' check (payment_method in ('cash', 'credit_card')),
  member_id text not null check (member_id in ('family', 'chong', 'vo', 'winie', 'ngoai', 'noi')),
  zone text not null check (zone in ('home', 'daily', 'car', 'motorbike', 'shopping', 'education', 'travel', 'income')),
  category text not null,
  amount bigint not null check (amount > 0),
  note text not null default '',
  spent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_family_spent
  on public.transactions (family_id, spent_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (Đảm bảo gia đình khác KHÔNG THỂ đọc/ghi dữ liệu của bạn)
-- ============================================================================
alter table public.families enable row level security;
alter table public.family_devices enable row level security;
alter table public.transactions enable row level security;

-- Chỉ thấy thông tin gia đình mà thiết bị hiện tại đã xác thực PIN
create policy "families_select_joined" on public.families
  for select using (
    exists (
      select 1 from public.family_devices fd
      where fd.family_id = families.id and fd.user_id = auth.uid()
    )
  );

-- Thiết bị chỉ thấy danh sách gia đình mình đã tham gia
create policy "family_devices_select_own" on public.family_devices
  for select using (user_id = auth.uid());

-- Chỉ đọc/thêm/sửa/xóa giao dịch của đúng gia đình mình đã tham gia
create policy "transactions_select_family" on public.transactions
  for select using (
    exists (
      select 1 from public.family_devices fd
      where fd.family_id = transactions.family_id and fd.user_id = auth.uid()
    )
  );

create policy "transactions_insert_family" on public.transactions
  for insert with check (
    exists (
      select 1 from public.family_devices fd
      where fd.family_id = transactions.family_id and fd.user_id = auth.uid()
    )
  );

create policy "transactions_delete_family" on public.transactions
  for delete using (
    exists (
      select 1 from public.family_devices fd
      where fd.family_id = transactions.family_id and fd.user_id = auth.uid()
    )
  );

-- ============================================================================
-- SECURE RPC FUNCTIONS (Tạo gia đình mới & Tham gia bằng Mã + PIN)
-- ============================================================================

create or replace function public.create_family(
  p_code text,
  p_name text,
  p_pin text,
  p_budget bigint default 30000000
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_code text := upper(trim(p_code));
  v_family public.families;
begin
  if v_uid is null then
    raise exception 'Chưa xác thực thiết bị (Anonymous Auth).';
  end if;

  if length(v_clean_code) < 4 then
    raise exception 'Mã gia đình phải có ít nhất 4 ký tự.';
  end if;

  if length(trim(p_pin)) < 4 then
    raise exception 'Mã PIN bảo mật phải có ít nhất 4 ký tự.';
  end if;

  insert into public.families (family_code, family_name, pin_hash, monthly_budget)
  values (v_clean_code, trim(p_name), crypt(trim(p_pin), gen_salt('bf')), p_budget)
  returning * into v_family;

  insert into public.family_devices (family_id, user_id)
  values (v_family.id, v_uid)
  on conflict do nothing;

  return jsonb_build_object(
    'id', v_family.id,
    'family_code', v_family.family_code,
    'family_name', v_family.family_name,
    'monthly_budget', v_family.monthly_budget
  );
end;
$$;

create or replace function public.join_family(
  p_code text,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_code text := upper(trim(p_code));
  v_family public.families;
begin
  if v_uid is null then
    raise exception 'Chưa xác thực thiết bị (Anonymous Auth).';
  end if;

  select * into v_family
  from public.families
  where family_code = v_clean_code;

  if not found then
    raise exception 'Không tìm thấy mã gia đình này.';
  end if;

  if v_family.pin_hash <> crypt(trim(p_pin), v_family.pin_hash) then
    raise exception 'Mã PIN không đúng. Vui lòng kiểm tra lại!';
  end if;

  insert into public.family_devices (family_id, user_id)
  values (v_family.id, v_uid)
  on conflict do nothing;

  return jsonb_build_object(
    'id', v_family.id,
    'family_code', v_family.family_code,
    'family_name', v_family.family_name,
    'monthly_budget', v_family.monthly_budget
  );
end;
$$;
