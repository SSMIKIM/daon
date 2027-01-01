-- 외형 치수 그림 (정면·측면 사진 + 가로/깊이/높이 mm + 안내 문구)
-- {front, side, w, d, h, note}
alter table public.products add column if not exists dimfig jsonb not null default '{}'::jsonb;
