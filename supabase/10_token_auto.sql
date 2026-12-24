-- 토큰 신청: 하루 최대 3개, 신청 30초 뒤 자동 지급, 담당자·회사·연락처·기타 문의 받기
alter table public.token_requests add column if not exists manager text not null default '';
alter table public.token_requests add column if not exists company text not null default '';
alter table public.token_requests add column if not exists phone text not null default '';
alter table public.token_requests add column if not exists checked boolean not null default false; -- 관리자가 문의를 확인했는지

-- 이제 신청은 아래 함수로만 (하루 개수 제한을 서버에서 지키려고)
drop policy if exists "내 요청 만들기" on public.token_requests;

create or replace function public.request_tokens(p_amount int, p_manager text, p_company text, p_phone text, p_message text)
returns int language plpgsql security definer set search_path = public as $$
declare used int; n int; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if coalesce(trim(p_manager),'') = '' or coalesce(trim(p_company),'') = '' or coalesce(trim(p_phone),'') = '' then
    raise exception '담당자명, 회사명, 연락처를 모두 입력해 주세요';
  end if;
  if exists (select 1 from public.token_requests where user_id = auth.uid() and status = 'pending') then
    raise exception '앞서 신청한 토큰을 지급하는 중이에요. 잠시 후 다시 확인해 주세요';
  end if;
  select coalesce(sum(case when status = 'approved' then granted else amount end), 0) into used
    from public.token_requests
    where user_id = auth.uid() and status <> 'rejected' and (created_at at time zone 'Asia/Seoul')::date = today;
  n := least(greatest(coalesce(p_amount, 1), 1), 3 - used);
  if n < 1 then raise exception '오늘은 이미 토큰 3개를 신청했어요. 내일 다시 신청하시거나 다온쏘잉시스템으로 문의해 주세요'; end if;
  insert into public.token_requests (user_id, amount, message, manager, company, phone, checked)
  values (auth.uid(), n, left(coalesce(trim(p_message),''), 2000), left(trim(p_manager),50), left(trim(p_company),100), left(trim(p_phone),30),
          coalesce(trim(p_message),'') = '');
  return n;
end $$;
revoke all on function public.request_tokens(int, text, text, text, text) from public, anon;
grant execute on function public.request_tokens(int, text, text, text, text) to authenticated;

-- 신청하고 30초가 지난 내 신청은 자동으로 지급 (돌려주는 값: 이번에 들어온 토큰 수)
create or replace function public.claim_tokens()
returns int language plpgsql security definer set search_path = public as $$
declare total int := 0; r record;
begin
  if auth.uid() is null then return 0; end if;
  for r in select id, amount from public.token_requests
           where user_id = auth.uid() and status = 'pending' and created_at <= now() - interval '30 seconds'
           for update loop
    update public.profiles set tokens = tokens + least(r.amount, 3) where id = auth.uid();
    update public.token_requests set status = 'approved', granted = least(r.amount, 3), decided_at = now() where id = r.id;
    total := total + least(r.amount, 3);
  end loop;
  return total;
end $$;
revoke all on function public.claim_tokens() from public, anon;
grant execute on function public.claim_tokens() to authenticated;

-- 관리자: 문의 확인 표시
create or replace function public.check_token_request(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  update public.token_requests set checked = true where id = p_id;
end $$;
revoke all on function public.check_token_request(bigint) from public, anon;
grant execute on function public.check_token_request(bigint) to authenticated;
