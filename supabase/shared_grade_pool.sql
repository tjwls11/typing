-- 한 상품의 공용 재고를 여러 등급에서 함께 사용하는 구조입니다.
-- Supabase SQL Editor에서 rename_merge_prizes.sql 실행 후 이 파일을 실행하세요.
begin;

create table if not exists public.prize_grade_pool (
  product_id bigint not null references public.prize_inventory(id) on delete cascade,
  grade text not null check (grade in ('normal', 'rare', 'epic', 'legendary')),
  primary key (product_id, grade)
);

alter table public.prize_grade_pool enable row level security;

-- 앱은 SECURITY DEFINER RPC를 통해서만 이 테이블을 읽습니다.
-- remove_admin.sql에서 is_prize_admin()을 제거하므로 관리자 정책은 만들지 않습니다.
-- RLS 정책이 없는 상태에서는 anon/authenticated가 테이블을 직접 읽거나 수정할 수 없습니다.

delete from public.prize_grade_pool;

-- 노말: 꽝, 사탕, 젤리, 멘토스
insert into public.prize_grade_pool(product_id, grade)
select id, 'normal' from public.prize_inventory
where name ilike '%꽝%' or name ilike '%당첨 없음%'
   or name ilike '%츄파춥스%' or name ilike '%사탕%'
   or name ilike '%하리보%' or name ilike '%젤리%'
   or name ilike '%멘토스%';

-- 레어: 사탕, 젤리, 멘토스, 초코바, 이클립스
insert into public.prize_grade_pool(product_id, grade)
select id, 'rare' from public.prize_inventory
where name ilike '%츄파춥스%' or name ilike '%사탕%'
   or name ilike '%하리보%' or name ilike '%젤리%'
   or name ilike '%멘토스%'
   or name ilike '%초코%' or name ilike '%누가%' or name ilike '%콜렉션%'
   or name ilike '%이클립스%';

-- 에픽: 멘토스, 초코바, 클리커, 몬스터, 이클립스
insert into public.prize_grade_pool(product_id, grade)
select id, 'epic' from public.prize_inventory
where name ilike '%멘토스%'
   or name ilike '%초코%' or name ilike '%누가%' or name ilike '%콜렉션%'
   or name ilike '%클리커%' or name ilike '%키캡키링%' or name ilike '%딸깍이%'
   or name ilike '%몬스터%'
   or name ilike '%이클립스%';

-- 레전더리: 클리커, 거치대, 선풍기, 보조배터리
insert into public.prize_grade_pool(product_id, grade)
select id, 'legendary' from public.prize_inventory
where name ilike '%클리커%' or name ilike '%키캡키링%' or name ilike '%딸깍이%'
   or name ilike '%거치대%'
   or name ilike '%선풍기%'
   or name ilike '%보조배터리%' or name ilike '%배터리%';

-- 기존 함수는 반환 타입이 달라지므로 삭제 후 다시 생성합니다.
drop function if exists public.get_prize_board_items();
create function public.get_prize_board_items()
returns table (id bigint, name text, stock integer, grades text[])
language sql
security definer
set search_path = public
stable
as $$
  select
    inventory.id,
    inventory.name,
    inventory.stock,
    array_agg(pool.grade order by pool.grade) as grades
  from public.prize_inventory inventory
  join public.prize_grade_pool pool on pool.product_id = inventory.id
  where inventory.active and inventory.stock > 0
  group by inventory.id, inventory.name, inventory.stock;
$$;

grant execute on function public.get_prize_board_items() to anon, authenticated;

commit;

-- 확인용:
-- select inventory.id, inventory.name, inventory.stock,
--        array_agg(pool.grade order by pool.grade) as grades
-- from public.prize_inventory inventory
-- join public.prize_grade_pool pool on pool.product_id = inventory.id
-- group by inventory.id, inventory.name, inventory.stock
-- order by inventory.id;
