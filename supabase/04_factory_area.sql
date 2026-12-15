-- 봉제공장: 지도·업종 검색용 칸 추가
alter table public.factories add column if not exists sido text not null default '';
alter table public.factories add column if not exists sigungu text not null default '';
alter table public.factories add column if not exists categories text[] not null default '{}';
create index if not exists factories_area_idx on public.factories (sido, sigungu);
