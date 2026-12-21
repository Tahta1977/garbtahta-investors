insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'portal-images',
  'portal-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.is_verified_portal_admin()
returns boolean
language sql
stable
as $$
  select
    auth.jwt() ->> 'email' = 'yaser.abdelkhalek1977@gmail.com'
    and auth.jwt() ->> 'email_verified' = 'true'
    and auth.jwt() ->> 'iss' = 'https://securetoken.google.com/garbtahta'
    and auth.jwt() ->> 'aud' = 'garbtahta';
$$;

revoke all on function public.is_verified_portal_admin() from public;
grant execute on function public.is_verified_portal_admin() to anon, authenticated;

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  created_at timestamptz not null default now()
);

alter table public.members enable row level security;
grant select on public.members to anon, authenticated;

drop policy if exists "Verified Firebase admin reads members" on public.members;
create policy "Verified Firebase admin reads members"
on public.members
for select
to public
using ((select public.is_verified_portal_admin()));

drop policy if exists "Restrict members reads to verified admin" on public.members;
create policy "Restrict members reads to verified admin"
on public.members
as restrictive
for select
to public
using ((select public.is_verified_portal_admin()));

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'members_files',
  'members_files',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone uploads member files" on storage.objects;
create policy "Anyone uploads member files"
on storage.objects
for insert
to anon, authenticated
with check (
  bucket_id = 'members_files'
  and (storage.foldername(name))[1] = 'members'
);

drop policy if exists "Restrict member file uploads" on storage.objects;
create policy "Restrict member file uploads"
on storage.objects
as restrictive
for insert
to public
with check (
  bucket_id <> 'members_files'
  or (
    bucket_id = 'members_files'
    and (storage.foldername(name))[1] = 'members'
  )
);

drop policy if exists "Verified Firebase admin reads member files" on storage.objects;
create policy "Verified Firebase admin reads member files"
on storage.objects
for select
to public
using (
  bucket_id = 'members_files'
  and (select public.is_verified_portal_admin())
);

drop policy if exists "Restrict member file reads to verified admin" on storage.objects;
create policy "Restrict member file reads to verified admin"
on storage.objects
as restrictive
for select
to public
using (
  bucket_id <> 'members_files'
  or (select public.is_verified_portal_admin())
);

drop policy if exists "Portal images are public" on storage.objects;
create policy "Portal images are public"
on storage.objects
for select
to public
using (bucket_id = 'portal-images');

drop policy if exists "Verified Firebase admin uploads portal images" on storage.objects;
create policy "Verified Firebase admin uploads portal images"
on storage.objects
for insert
to public
with check (
  bucket_id = 'portal-images'
  and (select public.is_verified_portal_admin())
);

drop policy if exists "Verified Firebase admin updates portal images" on storage.objects;
create policy "Verified Firebase admin updates portal images"
on storage.objects
for update
to public
using (
  bucket_id = 'portal-images'
  and (select public.is_verified_portal_admin())
)
with check (
  bucket_id = 'portal-images'
  and (select public.is_verified_portal_admin())
);

drop policy if exists "Verified Firebase admin deletes portal images" on storage.objects;
create policy "Verified Firebase admin deletes portal images"
on storage.objects
for delete
to public
using (
  bucket_id = 'portal-images'
  and (select public.is_verified_portal_admin())
);

drop policy if exists "Restrict portal image inserts to verified admin" on storage.objects;
create policy "Restrict portal image inserts to verified admin"
on storage.objects
as restrictive
for insert
to public
with check (
  bucket_id <> 'portal-images'
  or (select public.is_verified_portal_admin())
);

drop policy if exists "Restrict portal image updates to verified admin" on storage.objects;
create policy "Restrict portal image updates to verified admin"
on storage.objects
as restrictive
for update
to public
using (
  bucket_id <> 'portal-images'
  or (select public.is_verified_portal_admin())
)
with check (
  bucket_id <> 'portal-images'
  or (select public.is_verified_portal_admin())
);

drop policy if exists "Restrict portal image deletes to verified admin" on storage.objects;
create policy "Restrict portal image deletes to verified admin"
on storage.objects
as restrictive
for delete
to public
using (
  bucket_id <> 'portal-images'
  or (select public.is_verified_portal_admin())
);
