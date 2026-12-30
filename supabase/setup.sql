-- Run once in the Supabase SQL editor. No service-role key belongs in the website.
begin;

create table public.site_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.site_admins enable row level security;
revoke all on public.site_admins from anon, authenticated;

create function public.is_site_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.site_admins where user_id = auth.uid());
$$;
revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to anon, authenticated;

create table public.site_wording (
  key text primary key check (key in ('welcome', 'about', 'lessons', 'gallery-heading', 'gallery-intro', 'contact-intro')),
  value text not null check (char_length(value) <= 5000)
);
alter table public.site_wording enable row level security;
grant select on public.site_wording to anon, authenticated;
grant insert, update, delete on public.site_wording to authenticated;
create policy "Anyone can read wording" on public.site_wording for select to anon, authenticated using (true);
create policy "Only admins can change wording" on public.site_wording for all to authenticated
  using (public.is_site_admin()) with check (public.is_site_admin());

create table public.gallery_posts (
  id uuid primary key,
  created_at timestamptz not null default now(),
  title text not null default '' check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 5000),
  alt text not null default '' check (char_length(alt) <= 500),
  media_path text,
  media_type text,
  check (btrim(title) <> '' or btrim(body) <> '' or media_path is not null),
  check (
    (media_path is null and media_type is null) or
    (media_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and media_type = 'image') or
    (media_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm|mov)$' and media_type = 'video')
  )
);
alter table public.gallery_posts enable row level security;
grant select on public.gallery_posts to anon, authenticated;
grant insert, update, delete on public.gallery_posts to authenticated;
create policy "Anyone can read gallery" on public.gallery_posts for select to anon, authenticated using (true);
create policy "Only admins can change gallery" on public.gallery_posts for all to authenticated
  using (public.is_site_admin()) with check (public.is_site_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery', 'gallery', true, 52428800, array['image/jpeg', 'video/mp4', 'video/webm', 'video/quicktime']);
create policy "Only admins can upload gallery files" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and public.is_site_admin());
create policy "Only admins can read gallery file metadata" on storage.objects for select to authenticated
  using (bucket_id = 'gallery' and public.is_site_admin());
create policy "Only admins can delete gallery files" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and public.is_site_admin());

commit;

-- After creating Morag's user in Authentication > Users, run separately:
-- insert into public.site_admins(user_id) values ('COPY-HER-USER-UUID-HERE');
