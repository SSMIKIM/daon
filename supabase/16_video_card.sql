-- 제품 정보 맨 앞 유튜브 영상 카드의 제목·설명
alter table public.products add column if not exists yt_title text not null default '';
alter table public.products add column if not exists yt_text text not null default '';
