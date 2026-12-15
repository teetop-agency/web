-- K/O Studio website backend
-- Run this entire file in Supabase > SQL Editor > New query.
-- Then create your first Auth user and add its UUID to public.admin_users (see README).

create table if not exists public.site_content (
  id text primary key,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 160),
  phone text not null default '',
  service text not null default '',
  message text not null check (char_length(message) between 1 and 3000),
  status text not null default 'New' check (status in ('New', 'In progress', 'Closed')),
  source text not null default 'Website',
  created_at timestamptz not null default now()
);

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to authenticated;

alter table public.site_content enable row level security;
alter table public.admin_users enable row level security;
alter table public.enquiries enable row level security;

-- Everyone can read the public website content. Only approved admins can write it.
drop policy if exists "Public can read main website content" on public.site_content;
create policy "Public can read main website content"
  on public.site_content for select
  to anon, authenticated
  using (id = 'main');

drop policy if exists "Admins can insert website content" on public.site_content;
create policy "Admins can insert website content"
  on public.site_content for insert
  to authenticated
  with check (public.is_site_admin());

drop policy if exists "Admins can update website content" on public.site_content;
create policy "Admins can update website content"
  on public.site_content for update
  to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

-- An authenticated user can only see their own admin membership row.
drop policy if exists "Admins can verify their own membership" on public.admin_users;
create policy "Admins can verify their own membership"
  on public.admin_users for select
  to authenticated
  using (user_id = auth.uid());

-- Website visitors may submit enquiries. Only approved admins can read/manage them.
drop policy if exists "Visitors can submit enquiries" on public.enquiries;
create policy "Visitors can submit enquiries"
  on public.enquiries for insert
  to anon, authenticated
  with check (
    char_length(name) between 1 and 100
    and char_length(email) between 3 and 160
    and char_length(message) between 1 and 3000
  );

drop policy if exists "Admins can read enquiries" on public.enquiries;
create policy "Admins can read enquiries"
  on public.enquiries for select
  to authenticated
  using (public.is_site_admin());

drop policy if exists "Admins can update enquiries" on public.enquiries;
create policy "Admins can update enquiries"
  on public.enquiries for update
  to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

drop policy if exists "Admins can delete enquiries" on public.enquiries;
create policy "Admins can delete enquiries"
  on public.enquiries for delete
  to authenticated
  using (public.is_site_admin());

-- Public image bucket; uploads, replacement and deletion are admin-only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml'];

drop policy if exists "Public can view site media" on storage.objects;
create policy "Public can view site media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'site-media');

drop policy if exists "Admins can upload site media" on storage.objects;
create policy "Admins can upload site media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'site-media' and public.is_site_admin());

drop policy if exists "Admins can update site media" on storage.objects;
create policy "Admins can update site media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'site-media' and public.is_site_admin())
  with check (bucket_id = 'site-media' and public.is_site_admin());

drop policy if exists "Admins can delete site media" on storage.objects;
create policy "Admins can delete site media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'site-media' and public.is_site_admin());

-- Optional initial row. The website uses its built-in starter content until the
-- administrator saves changes for the first time.
insert into public.site_content (id, content)
values ('main', '{}'::jsonb)
on conflict (id) do nothing;
