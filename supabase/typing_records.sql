-- 같은 학교명+이름으로 여러 번 플레이해도 순위표에 한 줄만 남도록 한다.
-- 이미 들어간 중복 기록이 있다면 등급(cpm)이 가장 높은 것만 남기고 정리한다.
with ranked as (
  select id, row_number() over (
    partition by school_name, player_name
    order by cpm desc, created_at asc
  ) as rn
  from public.typing_records
)
delete from public.typing_records
where id in (select id from ranked where rn > 1);

create unique index if not exists typing_records_school_player_key
  on public.typing_records (school_name, player_name);

-- 기록 제출: 같은 학교명+이름이 이미 있으면 더 높은 타수(cpm)일 때만 덮어쓴다.
-- 더 낮은 기록으로 재도전한 경우 순위표의 기존 최고 기록은 그대로 유지된다.
create or replace function public.submit_typing_record(
  p_player_name text,
  p_school_name text,
  p_cpm integer,
  p_time_seconds numeric,
  p_grade text,
  p_mode text
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.typing_records (player_name, school_name, cpm, time_seconds, grade, mode)
  values (p_player_name, p_school_name, p_cpm, p_time_seconds, p_grade, p_mode)
  on conflict (school_name, player_name)
  do update set
    cpm = excluded.cpm,
    time_seconds = excluded.time_seconds,
    grade = excluded.grade,
    mode = excluded.mode,
    created_at = now()
  where excluded.cpm > public.typing_records.cpm;
$$;

grant execute on function public.submit_typing_record(text, text, integer, numeric, text, text) to anon, authenticated;
