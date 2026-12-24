-- 회원 탈퇴: 스스로 탈퇴 / 관리자가 탈퇴시키기
-- auth.users 를 지우면 profiles·토큰 열람 기록·토큰 신청·공장 등록 신청이 함께 지워져요 (on delete cascade)
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception '관리자 계정은 여기서 탈퇴할 수 없어요';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

create or replace function public.admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception '관리자 계정은 탈퇴시킬 수 없어요';
  end if;
  delete from auth.users where id = p_user;
end $$;
revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;
