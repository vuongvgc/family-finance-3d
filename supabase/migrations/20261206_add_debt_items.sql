-- ============================================================================
-- MIGRATION: Thêm sổ nợ tích lũy (debt_items) vào bảng families
-- Dùng được cho cả Supabase và Neon Postgres (idempotent).
-- ============================================================================

alter table public.families
  add column if not exists debt_items jsonb not null default '[]'::jsonb;
