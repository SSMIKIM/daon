-- 제품 상세 페이지: 아이콘 사양, 상세 이미지(순서대로), 외형 치수 이미지, 제품 사양 표
alter table public.products add column if not exists specs jsonb not null default '[]'::jsonb;   -- [{icon, label, value}]
alter table public.products add column if not exists details text[] not null default '{}';        -- 상세 이미지 주소들
alter table public.products add column if not exists dims text not null default '';               -- 외형 치수 이미지
alter table public.products add column if not exists sheet jsonb not null default '[]'::jsonb;   -- [{k, v}]
