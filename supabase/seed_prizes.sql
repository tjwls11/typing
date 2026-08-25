-- 현재 상품 ID와 prize_grade_pool 연결을 유지한 채 재고만 최초 수량으로 되돌립니다.
-- shared_grade_pool.sql 적용 이후에는 prize_inventory를 DELETE 하면 안 됩니다.
-- DELETE 시 ON DELETE CASCADE에 의해 상품-등급 연결도 함께 삭제됩니다.

begin;

update public.prize_inventory
set stock = case name
  when '보조배터리' then 4
  when '미니 휴대용 선풍기' then 4
  when '휴대용 접이식 거치대' then 5
  when '멘토스' then 100
  when '몬스터에너지' then 24
  when '이클립스' then 8
  when '츄파춥스 미니' then 100
  when '초코바' then 100
  when '클리커' then 4
  when '하리보' then 93
  else stock
end,
active = true
where name in (
  '보조배터리',
  '미니 휴대용 선풍기',
  '휴대용 접이식 거치대',
  '멘토스',
  '몬스터에너지',
  '이클립스',
  '츄파춥스 미니',
  '초코바',
  '클리커',
  '하리보'
);

-- split_clicker_by_grade.sql로 분리된 클릭커 두 행은 등급별 2개씩 리셋합니다.
update public.prize_inventory inventory
set stock = 2, active = true
where inventory.name = '클리커'
  and exists (
    select 1
    from public.prize_grade_pool pool
    where pool.product_id = inventory.id
      and pool.grade in ('epic', 'legendary')
  );

commit;

-- 확인용
select
  inventory.id,
  inventory.name,
  inventory.stock,
  array_agg(pool.grade order by pool.grade) as grades
from public.prize_inventory inventory
left join public.prize_grade_pool pool on pool.product_id = inventory.id
group by inventory.id, inventory.name, inventory.stock
order by inventory.name;
