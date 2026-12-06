-- ============================================================================
-- MIGRATION: Thêm danh mục tài sản tích lũy (asset_items: đất, vàng, tiền mặt)
-- Dùng được cho cả Supabase và Neon Postgres (idempotent).
-- ============================================================================

alter table public.families
  add column if not exists asset_items jsonb not null default '[]'::jsonb;
