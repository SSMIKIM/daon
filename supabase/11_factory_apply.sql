-- 공장 등록 신청 (공장 쪽에서 직접 신청 → 관리자가 확인 후 공장 정보로 등록)
create table if not exists public.factory_applications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  manager text not null default '',
  phone text not null default '',
  email text not null default '',
  sido text not null default '',
  sigungu text not null default '',
  address text not null default '',
  items text not null default '',
  min_qty text not null default '',
  career text not null default '',
  clients text not null default '',
  description text not null default '',
  status text not null default 'new' check (status in ('new','done')),
  created_at timestamptz not null default now()
);
alter table public.factory_applications enable row level security;
drop policy if exists "공장 등록 신청" on public.factory_applications;
drop policy if exists "내 신청 보기" on public.factory_applications;
drop policy if exists "관리자 신청 관리" on public.factory_applications;
create policy "공장 등록 신청" on public.factory_applications for insert to authenticated
  with check (user_id = auth.uid() and status = 'new'
    and (select count(*) from public.factory_applications a where a.user_id = auth.uid() and a.created_at > now() - interval '1 day') < 5);
create policy "내 신청 보기" on public.factory_applications for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "관리자 신청 관리" on public.factory_applications for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert on public.factory_applications to authenticated;
grant update on public.factory_applications to authenticated;
