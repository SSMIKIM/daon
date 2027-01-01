-- 17) 제품 상세 페이지 Q&A (질문·답변 목록) : [{ "q": "질문", "a": "답변" }, ...]
alter table public.products add column if not exists qna jsonb not null default '[]'::jsonb;
notify pgrst, 'reload schema';
