-- 봉제공장: 지도·업종 검색용 칸 추가
alter table public.factories add column if not exists sido text not null default '';
alter table public.factories add column if not exists sigungu text not null default '';
alter table public.factories add column if not exists categories text[] not null default '{}';
create index if not exists factories_area_idx on public.factories (sido, sigungu);

-- 공장 정보 칸 추가: 최소 수량, 경력, 주 거래처 (대표자·연락처·상세주소는 factory_contacts에 잠금 보관)
alter table public.factories add column if not exists min_qty text not null default '';
alter table public.factories add column if not exists career text not null default '';
alter table public.factories add column if not exists clients text not null default '';
