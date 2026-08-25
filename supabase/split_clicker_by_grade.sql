-- 클릭커 재고만 에픽 2개 / 레전더리 2개로 분리합니다.
-- 기존에는 클릭커 한 행(재고 4개)을 두 등급이 공유하여 양쪽에 4개로 표시됐습니다.
-- Supabase SQL Editor에서 한 번 실행하세요.
begin;

do $$
declare
  epic_clicker_id bigint;
  legendary_clicker_id bigint;
begin
  -- 기존 클릭커 중 가장 오래된 행은 에픽용으로 재사용합니다.
  select min(id)
  into epic_clicker_id
  from public.prize_inventory
  where name ilike '%클리커%'
     or name ilike '%키캡키링%'
     or name ilike '%딸깍이%';

  if epic_clicker_id is null then
    insert into public.prize_inventory (grade, name, stock, active)
    values ('epic', '클리커', 2, true)
    returning id into epic_clicker_id;
  else
    update public.prize_inventory
    set name = '클리커', grade = 'epic', stock = 2, active = true
    where id = epic_clicker_id;
  end if;

  -- 두 번째 클릭커 행은 레전더리 전용으로 사용하고, 없으면 새로 만듭니다.
  select min(id)
  into legendary_clicker_id
  from public.prize_inventory
  where id <> epic_clicker_id
    and (name ilike '%클리커%'
      or name ilike '%키캡키링%'
      or name ilike '%딸깍이%');

  if legendary_clicker_id is null then
    insert into public.prize_inventory (grade, name, stock, active)
    values ('legendary', '클리커', 2, true)
    returning id into legendary_clicker_id;
  else
    update public.prize_inventory
    set name = '클리커', grade = 'legendary', stock = 2, active = true
    where id = legendary_clicker_id;
  end if;

  -- 클릭커만 기존 공용 등급 연결을 지우고 각 행을 한 등급에만 연결합니다.
  delete from public.prize_grade_pool
  where product_id in (
    select id
    from public.prize_inventory
    where name ilike '%클리커%'
       or name ilike '%키캡키링%'
       or name ilike '%딸깍이%'
  );

  insert into public.prize_grade_pool (product_id, grade)
  values
    (epic_clicker_id, 'epic'),
    (legendary_clicker_id, 'legendary')
  on conflict (product_id, grade) do nothing;

  -- 예상치 못한 추가 클릭커 행은 추첨 대상에서 제외합니다.
  update public.prize_inventory
  set active = false
  where id not in (epic_clicker_id, legendary_clicker_id)
    and (name ilike '%클리커%'
      or name ilike '%키캡키링%'
      or name ilike '%딸깍이%');
end
$$;

commit;

-- 결과 확인: epic 2개, legendary 2개가 각각 한 행씩 나와야 합니다.
select inventory.id, inventory.name, inventory.stock, pool.grade
from public.prize_inventory inventory
join public.prize_grade_pool pool on pool.product_id = inventory.id
where inventory.name = '클리커'
order by pool.grade;
