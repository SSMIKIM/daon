-- 간편 로그인(구글·카카오·네이버): 첫 로그인 때 약관 동의 + 연락처 받기
alter table public.profiles add column if not exists agreed_at timestamptz;
alter table public.profiles add column if not exists provider text not null default '';
-- 지금까지 이메일로 가입한 회원은 가입할 때 이미 동의했음
update public.profiles set agreed_at = created_at where agreed_at is null;

-- 가입하면 회원 정보 자동 생성 + 토큰 1개 (간편 로그인 이름 항목까지 받기)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, name, company, phone, tokens, marketing, provider, agreed_at)
  values (
    new.id, coalesce(new.email, ''),
    coalesce(nullif(m->>'name',''), nullif(m->>'full_name',''), nullif(m->>'nickname',''), nullif(m->>'user_name',''), ''),
    coalesce(m->>'company', ''),
    coalesce(m->>'phone', ''),
    1,
    coalesce((m->>'marketing')::boolean, false),
    coalesce(new.raw_app_meta_data->>'provider', 'email'),
    -- 이메일 가입은 가입 화면에서 동의를 받으므로 바로 동의 처리, 간편 로그인은 첫 로그인 때 받음
    case when coalesce(new.raw_app_meta_data->>'provider', 'email') = 'email' then now() else null end
  ) on conflict (id) do nothing;
  return new;
end $$;

-- 첫 로그인: 약관 동의 + 이름·연락처·회사
create or replace function public.agree_terms(p_name text, p_company text, p_phone text, p_marketing boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if coalesce(trim(p_company), '') = '' then raise exception '회사명을 입력해 주세요'; end if;
  if coalesce(trim(p_phone), '') = '' then raise exception '휴대전화 번호를 입력해 주세요'; end if;
  update public.profiles set
    name = coalesce(nullif(trim(p_name), ''), name),
    company = coalesce(trim(p_company), ''),
    phone = trim(p_phone),
    marketing = coalesce(p_marketing, false),
    agreed_at = coalesce(agreed_at, now())
  where id = auth.uid();
end $$;
revoke all on function public.agree_terms(text, text, text, boolean) from public, anon;
grant execute on function public.agree_terms(text, text, text, boolean) to authenticated;

-- 약관에 동의하지 않은 회원은 연락처를 열 수 없음
create or replace function public.unlock_contact(p_factory_id bigint)
returns public.factory_contacts
language plpgsql security definer set search_path = public as $$
declare c public.factory_contacts; left_tokens int;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if not public.is_admin() and not exists (select 1 from public.profiles where id = auth.uid() and agreed_at is not null) then
    raise exception '약관 동의를 먼저 해 주세요';
  end if;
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
