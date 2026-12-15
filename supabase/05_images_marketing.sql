-- 공장 사진 여러 장
alter table public.factories add column if not exists images text[] not null default '{}';
update public.factories set images = array[img] where img <> '' and cardinality(images) = 0;

-- 회원: 프로모션 정보 수신 동의 (가입 때 받은 값을 회원 정보에 저장)
alter table public.profiles add column if not exists marketing boolean not null default false;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, company, phone, tokens, marketing)
  values (
    new.id, coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'company', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    1,
    coalesce((new.raw_user_meta_data->>'marketing')::boolean, false)
  ) on conflict (id) do nothing;
  return new;
end $$;
