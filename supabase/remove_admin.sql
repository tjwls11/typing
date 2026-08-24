-- Admin 페이지를 앱에서 완전히 제거하면서 더 이상 쓰이지 않는 관리자 인증/RLS 객체를 정리합니다.
-- (prize_inventory 테이블 자체와 재고 데이터는 그대로 둡니다 — 이건 draw_prize 등
--  SECURITY DEFINER 함수들이 계속 써야 하니 지우면 안 됩니다.)
--
-- 재고 관리는 이제 이 앱의 UI가 아니라 supabase/seed_prizes.sql을 SQL Editor에서
-- 직접 실행하는 방식으로 합니다.

drop policy if exists "admins read self" on public.prize_admins;
drop policy if exists "admins read inventory" on public.prize_inventory;
drop policy if exists "admins insert inventory" on public.prize_inventory;
drop policy if exists "admins update inventory" on public.prize_inventory;
drop policy if exists "admins delete inventory" on public.prize_inventory;

drop function if exists public.is_prize_admin();
drop table if exists public.prize_admins;

-- Admin 계정으로 만들어뒀던 Authentication > Users의 관리자 유저는
-- 더 이상 쓰지 않으니 원하면 대시보드에서 직접 삭제해도 됩니다(이 스크립트가 지우진 않습니다).
