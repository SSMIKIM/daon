-- ============================================================
-- 봉제공장 페이지: 회원, 토큰, 공장 정보, 연락처 열람, 토큰 요청
-- ============================================================

-- 1) 관리자 목록 ------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;
drop policy if exists "관리자 본인 확인" on public.admins;
create policy "관리자 본인 확인" on public.admins for select using (user_id = auth.uid());

insert into public.admins (user_id)
select id from auth.users where email = 'daonsewing@gmail.com'
on conflict do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2) 제품·사진 쓰기 권한을 "로그인한 누구나" → "관리자만"으로 좁히기 ----
drop policy if exists "관리자 추가" on public.products;
drop policy if exists "관리자 수정" on public.products;
drop policy if exists "관리자 삭제" on public.products;
create policy "관리자 추가" on public.products for insert to authenticated with check (public.is_admin());
create policy "관리자 수정" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "관리자 삭제" on public.products for delete to authenticated using (public.is_admin());

drop policy if exists "사진 관리자 올리기" on storage.objects;
drop policy if exists "사진 관리자 수정" on storage.objects;
drop policy if exists "사진 관리자 삭제" on storage.objects;
create policy "사진 관리자 올리기" on storage.objects for insert to authenticated with check (bucket_id in ('products','factories') and public.is_admin());
create policy "사진 관리자 수정" on storage.objects for update to authenticated using (bucket_id in ('products','factories') and public.is_admin());
create policy "사진 관리자 삭제" on storage.objects for delete to authenticated using (bucket_id in ('products','factories') and public.is_admin());

insert into storage.buckets (id, name, public) values ('factories', 'factories', true)
on conflict (id) do nothing;
drop policy if exists "공장 사진 누구나 보기" on storage.objects;
create policy "공장 사진 누구나 보기" on storage.objects for select using (bucket_id = 'factories');

-- 3) 회원 정보 + 토큰 --------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  name text not null default '',
  company text not null default '',
  phone text not null default '',
  tokens int not null default 1 check (tokens >= 0),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "내 정보 보기" on public.profiles;
drop policy if exists "관리자 회원 보기" on public.profiles;
create policy "내 정보 보기" on public.profiles for select using (id = auth.uid());
create policy "관리자 회원 보기" on public.profiles for select using (public.is_admin());
-- 회원은 표를 직접 고칠 수 없음 (토큰 조작 방지). 이름 등은 아래 함수로만 변경.

-- 가입하면 회원 정보 자동 생성 + 토큰 1개
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, company, phone, tokens)
  values (
    new.id, coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'company', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    1
  ) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- 이미 있는 계정(관리자)도 회원 정보 만들기
insert into public.profiles (id, email)
select id, coalesce(email, '') from auth.users on conflict (id) do nothing;

-- 4) 공장 정보 (누구나 보기, 관리자만 등록) -----------------------
create table if not exists public.factories (
  id bigint generated always as identity primary key,
  name text not null,
  region text not null default '',
  items text not null default '',
  machines text not null default '',
  capacity text not null default '',
  description text not null default '',
  img text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.factories enable row level security;
drop policy if exists "공장 누구나 보기" on public.factories;
drop policy if exists "공장 관리자 관리" on public.factories;
create policy "공장 누구나 보기" on public.factories for select using (true);
create policy "공장 관리자 관리" on public.factories for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 5) 공장 연락처 (따로 보관: 관리자 또는 토큰으로 연 회원만) ----------
create table if not exists public.factory_contacts (
  factory_id bigint primary key references public.factories(id) on delete cascade,
  manager text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default ''
);
create table if not exists public.contact_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  factory_id bigint not null references public.factories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, factory_id)
);
alter table public.factory_contacts enable row level security;
alter table public.contact_unlocks enable row level security;
drop policy if exists "연락처 열람" on public.factory_contacts;
drop policy if exists "연락처 관리자 관리" on public.factory_contacts;
create policy "연락처 열람" on public.factory_contacts for select to authenticated using (
  public.is_admin() or exists (select 1 from public.contact_unlocks u where u.user_id = auth.uid() and u.factory_id = factory_contacts.factory_id)
);
create policy "연락처 관리자 관리" on public.factory_contacts for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "내가 연 연락처" on public.contact_unlocks;
drop policy if exists "관리자 열람 기록" on public.contact_unlocks;
create policy "내가 연 연락처" on public.contact_unlocks for select using (user_id = auth.uid());
create policy "관리자 열람 기록" on public.contact_unlocks for select using (public.is_admin());

-- 토큰 1개로 연락처 열기 (이미 연 공장은 토큰 안 씀)
create or replace function public.unlock_contact(p_factory_id bigint)
returns public.factory_contacts
language plpgsql security definer set search_path = public as $$
declare c public.factory_contacts; left_tokens int;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if not exists (select 1 from public.factories where id = p_factory_id) then raise exception '없는 공장이에요'; end if;
  if not exists (select 1 from public.contact_unlocks where user_id = auth.uid() and factory_id = p_factory_id) then
    update public.profiles set tokens = tokens - 1 where id = auth.uid() and tokens > 0 returning tokens into left_tokens;
    if left_tokens is null then raise exception '토큰이 부족해요'; end if;
    insert into public.contact_unlocks (user_id, factory_id) values (auth.uid(), p_factory_id);
  end if;
  select * into c from public.factory_contacts where factory_id = p_factory_id;
  return c;
end $$;
revoke all on function public.unlock_contact(bigint) from public, anon;
grant execute on function public.unlock_contact(bigint) to authenticated;

-- 회원이 자기 이름·회사·전화 바꾸기 (토큰은 못 바꿈)
create or replace function public.update_my_profile(p_name text, p_company text, p_phone text)
returns void language sql security definer set search_path = public as $$
  update public.profiles set name = coalesce(p_name, ''), company = coalesce(p_company, ''), phone = coalesce(p_phone, '')
  where id = auth.uid();
$$;
revoke all on function public.update_my_profile(text, text, text) from public, anon;
grant execute on function public.update_my_profile(text, text, text) to authenticated;

-- 6) 토큰 요청 -------------------------------------------------
create table if not exists public.token_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount int not null default 1 check (amount between 1 and 100),
  message text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  granted int not null default 0,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
alter table public.token_requests enable row level security;
drop policy if exists "내 요청 보기" on public.token_requests;
drop policy if exists "내 요청 만들기" on public.token_requests;
drop policy if exists "관리자 요청 보기" on public.token_requests;
create policy "내 요청 보기" on public.token_requests for select using (user_id = auth.uid());
create policy "관리자 요청 보기" on public.token_requests for select using (public.is_admin());
create policy "내 요청 만들기" on public.token_requests for insert to authenticated with check (
  user_id = auth.uid() and status = 'pending' and granted = 0
  and not exists (select 1 from public.token_requests r where r.user_id = auth.uid() and r.status = 'pending')
);

-- 관리자: 요청 승인(토큰 지급) / 거절
create or replace function public.decide_token_request(p_id bigint, p_approve boolean, p_amount int)
returns void language plpgsql security definer set search_path = public as $$
declare r public.token_requests;
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select * into r from public.token_requests where id = p_id for update;
  if r.id is null or r.status <> 'pending' then raise exception '이미 처리된 요청이에요'; end if;
  if p_approve then
    if p_amount is null or p_amount < 1 or p_amount > 1000 then raise exception '지급 개수를 확인해 주세요'; end if;
    update public.profiles set tokens = tokens + p_amount where id = r.user_id;
    update public.token_requests set status = 'approved', granted = p_amount, decided_at = now() where id = p_id;
  else
    update public.token_requests set status = 'rejected', decided_at = now() where id = p_id;
  end if;
end $$;
revoke all on function public.decide_token_request(bigint, boolean, int) from public, anon;
grant execute on function public.decide_token_request(bigint, boolean, int) to authenticated;

-- 관리자: 요청 없이 직접 토큰 지급·회수
create or replace function public.admin_set_tokens(p_user uuid, p_tokens int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  if p_tokens is null or p_tokens < 0 or p_tokens > 100000 then raise exception '토큰 개수를 확인해 주세요'; end if;
  update public.profiles set tokens = p_tokens where id = p_user;
end $$;
revoke all on function public.admin_set_tokens(uuid, int) from public, anon;
grant execute on function public.admin_set_tokens(uuid, int) to authenticated;

select
  (select count(*) from public.admins) as 관리자_수,
  (select count(*) from public.profiles) as 회원_수,
  (select count(*) from public.products) as 제품_수;
