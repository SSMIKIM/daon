-- 제품 준비중 표시 (기존 제품 모두 준비중으로 시작, 관리자에서 체크를 풀면 공개)
alter table public.products add column if not exists preparing boolean not null default true;
