-- 공장 등록 신청: 로그인 없이 누구나 + 사진 첨부
alter table public.factory_applications alter column user_id drop not null;
alter table public.factory_applications add column if not exists images text[] not null default '{}';

-- 최근 1시간 전체 신청 수 (장난 신청 막기용, 누구나 부를 수 있지만 숫자만 돌려줌)
create or replace function public.recent_application_count()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.factory_applications where created_at > now() - interval '1 hour'
$$;
grant execute on function public.recent_application_count() to anon, authenticated;

drop policy if exists "공장 등록 신청" on public.factory_applications;
create policy "공장 등록 신청" on public.factory_applications for insert to anon, authenticated
  with check (
    status = 'new'
    and (user_id is null or user_id = auth.uid())
    and cardinality(images) <= 10
    and public.recent_application_count() < 30
  );
grant insert on public.factory_applications to anon;

-- 신청 사진 보관함: 누구나 올리기(이미지, 5MB 이하), 누구나 보기
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('applications', 'applications', true, 5242880, array['image/jpeg','image/png','image/webp','image/heic','image/heif','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','image/gif'];
drop policy if exists "신청 사진 올리기" on storage.objects;
drop policy if exists "신청 사진 보기" on storage.objects;
drop policy if exists "신청 사진 관리자 삭제" on storage.objects;
create policy "신청 사진 올리기" on storage.objects for insert to anon, authenticated with check (bucket_id = 'applications');
create policy "신청 사진 보기" on storage.objects for select using (bucket_id = 'applications');
create policy "신청 사진 관리자 삭제" on storage.objects for delete to authenticated using (bucket_id = 'applications' and public.is_admin());
