-- 오프라인 지원용 추가 RPC. Supabase SQL Editor에서 한 번 실행하세요.

-- 기존 get_prize_board_counts()는 등급별 합계만 주기 때문에, 뽑기 화면이 네트워크
-- 없이도 "무엇을 뽑을 수 있는지" 알 수 있으려면 개별 상품 목록이 필요하다.
-- 재고가 남은 활성 상품만 노출한다(품절/비활성 상품명은 굳이 anon에게 보일 필요 없음).
create or replace function public.get_prize_board_items()
returns table (id bigint, grade text, name text, stock integer)
language sql security definer set search_path = public stable as $$
  select pi.id, pi.grade, pi.name, pi.stock
  from public.prize_inventory pi
  where pi.active and pi.stock > 0;
$$;

grant execute on function public.get_prize_board_items() to anon, authenticated;

-- 오프라인 중에 로컬에서 이미 "당첨 확정"한 뽑기 결과를 재접속 후 서버 재고에 반영하기 위한 함수.
-- draw_prize처럼 새로 무작위 추첨하지 않고, 오프라인에서 뽑았던 그 상품(id)의 재고만 1개 차감한다
-- (이미 사용자에게 결과를 보여준 뒤라 다시 뽑으면 안 되므로).
create or replace function public.sync_prize_draw(p_id bigint)
returns table (id bigint, name text, stock integer)
language plpgsql security definer set search_path = public as $$
begin
  return query
    update public.prize_inventory pi
    set stock = pi.stock - 1
    where pi.id = p_id and pi.active and pi.stock > 0
    returning pi.id, pi.name, pi.stock;
end;
$$;

grant execute on function public.sync_prize_draw(bigint) to anon, authenticated;
