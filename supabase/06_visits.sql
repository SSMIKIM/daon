-- 방문자 기록 (개인정보 없음: 브라우저마다 붙인 무작위 번호 + 본 페이지만 저장)
create table if not exists public.page_views (
  id bigserial primary key,
  visitor text not null check (char_length(visitor) between 8 and 64),
  path text not null check (char_length(path) between 1 and 200),
  day date not null default ((now() at time zone 'Asia/Seoul')::date),
  created_at timestamptz not null default now()
);
create index if not exists page_views_day_idx on public.page_views (day, visitor);
alter table public.page_views enable row level security;

-- 누구나 '오늘 방문' 한 줄 넣기만 가능, 보기는 관리자만
drop policy if exists "page_views insert" on public.page_views;
create policy "page_views insert" on public.page_views for insert to anon, authenticated
  with check (day = (now() at time zone 'Asia/Seoul')::date);
drop policy if exists "page_views admin read" on public.page_views;
create policy "page_views admin read" on public.page_views for select to authenticated using (public.is_admin());
grant insert on public.page_views to anon, authenticated;
grant select on public.page_views to authenticated;
grant usage on sequence public.page_views_id_seq to anon, authenticated;

-- 관리자용 통계 (p_days: 페이지 순위 기간, null = 전체)
create or replace function public.visit_stats(p_days int default 30)
returns json language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Seoul')::date; r json;
begin
  if not public.is_admin() then raise exception '관리자만 볼 수 있어요'; end if;
  select json_build_object(
    'today', (select count(distinct visitor) from page_views where day = today),
    'today_views', (select count(*) from page_views where day = today),
    'yesterday', (select count(distinct visitor) from page_views where day = today - 1),
    'total', (select count(*) from (select distinct day, visitor from page_views) t),
    'total_views', (select count(*) from page_views),
    'since', (select min(day) from page_views),
    'daily', (select coalesce(json_agg(json_build_object('day', d, 'visitors', v, 'views', w) order by d), '[]'::json)
              from (select g::date d,
                           (select count(distinct visitor) from page_views where day = g::date) v,
                           (select count(*) from page_views where day = g::date) w
                    from generate_series(today - 29, today, interval '1 day') g) x),
    'pages', (select coalesce(json_agg(json_build_object('path', path, 'views', w, 'visitors', v) order by w desc), '[]'::json)
              from (select path, count(*) w, count(distinct visitor) v from page_views
                    where p_days is null or day > today - p_days
                    group by path order by count(*) desc limit 100) y)
  ) into r;
  return r;
end $$;
revoke all on function public.visit_stats(int) from public, anon;
grant execute on function public.visit_stats(int) to authenticated;
