-- 상품명을 행사 화면용 짧은 이름으로 정리하고 보조배터리 두 행을 하나로 병합합니다.
-- Supabase SQL Editor에서 관리자 권한으로 한 번 실행하세요.
begin;

update public.prize_inventory set name = '미니 휴대용 선풍기'
where name ilike '%선풍기%';

update public.prize_inventory set name = '휴대용 접이식 거치대'
where name ilike '%거치대%';

update public.prize_inventory set name = '멘토스'
where name ilike '%멘토스%';

update public.prize_inventory set name = '몬스터에너지'
where name ilike '%몬스터%';

update public.prize_inventory set name = '이클립스'
where name ilike '%이클립스%';

update public.prize_inventory set name = '츄파춥스 미니'
where name ilike '%츄파춥스%';

update public.prize_inventory set name = '초코바'
where name ilike '%누가%' or name ilike '%초코%' or name ilike '%콜렉션%';

update public.prize_inventory set name = '클리커'
where name ilike '%클리커%' or name ilike '%키캡키링%' or name ilike '%딸깍이%';

update public.prize_inventory set name = '하리보'
where name ilike '%하리보%';

-- 보조배터리 중 가장 작은 ID 하나를 유지하며 모든 재고를 합칩니다.
with battery_rows as (
  select id, stock, min(id) over () as keep_id
  from public.prize_inventory
  where name ilike '%보조배터리%' or name ilike '%배터리%'
), battery_total as (
  select keep_id, sum(stock)::integer as total_stock
  from battery_rows
  group by keep_id
)
update public.prize_inventory inventory
set name = '보조배터리', stock = total.total_stock
from battery_total total
where inventory.id = total.keep_id;

delete from public.prize_inventory inventory
where (inventory.name ilike '%보조배터리%' or inventory.name ilike '%배터리%')
  and inventory.id <> (
    select min(id)
    from public.prize_inventory
    where name ilike '%보조배터리%' or name ilike '%배터리%'
  );

commit;
