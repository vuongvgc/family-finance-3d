-- ============================================================================
-- MIGRATION: Tái cấu trúc chi tiêu gia đình (Chi chung 'family' + Khu 'daily')
-- Dùng được cho cả Supabase (PostgreSQL) và Neon Postgres.
-- Chạy an toàn nhiều lần (idempotent).
-- ============================================================================

begin;

-- 1. Cập nhật CHECK constraint cho `member_id` và `zone` (nếu có trên Supabase)
alter table public.transactions
  drop constraint if exists transactions_member_id_check;

alter table public.transactions
  add constraint transactions_member_id_check
  check (member_id in ('family', 'chong', 'vo', 'winie', 'ngoai', 'noi'));

alter table public.transactions
  drop constraint if exists transactions_zone_check;

alter table public.transactions
  add constraint transactions_zone_check
  check (zone in ('home', 'daily', 'car', 'motorbike', 'shopping', 'education', 'travel', 'income'));

-- 2. Đồng bộ cột `zone` cho các giao dịch cũ đã được chuyển sang khu 'daily'
--    (Hằng Ngày & Giải Trí: Ăn uống hằng ngày, Nhậu & Bạn bè, Đi ăn ngoài & Vui chơi)
update public.transactions
set zone = 'daily'
where tx_type = 'expense'
  and category in ('daily_meals', 'daily_entertainment', 'friends_hangout', 'travel_dining', 'health_care')
  and zone <> 'daily';

commit;
