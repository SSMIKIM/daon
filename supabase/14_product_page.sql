-- 제품 상세 페이지 개편: 영문 제품명, 간단 스펙(최대 6개), 제품 정보 갤러리(사진+제목+설명)
alter table public.products add column if not exists name_en text not null default '';
alter table public.products add column if not exists highlights jsonb not null default '[]'::jsonb;  -- [{k, v}]  예) {k:'최대 속도', v:'2,200 SPM'}
alter table public.products add column if not exists gallery jsonb not null default '[]'::jsonb;     -- [{img, title, text}]
