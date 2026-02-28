-- Profiles table (extends Supabase auth.users)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text,
  avatar_url text,
  credits_remaining integer default 10,
  plan text default 'free' check (plan in ('free', 'pro')),
  created_at timestamptz default now()
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Projects table
create table if not exists public.projects (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  brand_data jsonb,
  uploaded_images text[] default '{}',
  chat_context jsonb default '[]',
  created_at timestamptz default now()
);

-- Landing pages table
create table if not exists public.landing_pages (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references public.projects(id) on delete cascade not null,
  title text not null,
  slug text unique not null,
  html_content text default '',
  css_content text default '',
  meta_data jsonb default '{}',
  status text default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz default now()
);

-- Ad creatives table
create table if not exists public.ad_creatives (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references public.projects(id) on delete cascade not null,
  type text default 'image' check (type in ('image', 'video', 'text')),
  platform text default 'meta' check (platform in ('meta', 'tiktok', 'linkedin', 'x')),
  format text default 'square' check (format in ('square', 'portrait', 'landscape', 'story')),
  content jsonb default '{}',
  image_url text,
  status text default 'draft' check (status in ('draft', 'approved')),
  created_at timestamptz default now()
);

-- Campaigns table
create table if not exists public.campaigns (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references public.projects(id) on delete cascade not null,
  name text not null,
  platform text default 'meta',
  objective text default 'traffic' check (objective in ('traffic', 'leads', 'awareness')),
  target_audience jsonb default '{}',
  budget numeric default 0,
  creatives text[] default '{}',
  landing_page_id uuid references public.landing_pages(id) on delete set null,
  status text default 'draft' check (status in ('draft', 'active', 'paused')),
  created_at timestamptz default now()
);

-- Leads table
create table if not exists public.leads (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references public.projects(id) on delete cascade not null,
  landing_page_id uuid references public.landing_pages(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  name text not null,
  email text not null,
  phone text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  metadata jsonb default '{}',
  created_at timestamptz default now()
);

-- Generations log table
create table if not exists public.generations (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text not null check (type in ('landing_page', 'creative', 'copy')),
  credits_used integer default 1,
  prompt text,
  created_at timestamptz default now()
);

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.landing_pages enable row level security;
alter table public.ad_creatives enable row level security;
alter table public.campaigns enable row level security;
alter table public.leads enable row level security;
alter table public.generations enable row level security;

-- Profiles: users can read/update their own profile
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

-- Projects: users can CRUD their own projects
create policy "Users can view own projects" on public.projects
  for select using (auth.uid() = user_id);
create policy "Users can create projects" on public.projects
  for insert with check (auth.uid() = user_id);
create policy "Users can update own projects" on public.projects
  for update using (auth.uid() = user_id);
create policy "Users can delete own projects" on public.projects
  for delete using (auth.uid() = user_id);

-- Landing pages: users can CRUD via project ownership
create policy "Users can view own landing pages" on public.landing_pages
  for select using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can create landing pages" on public.landing_pages
  for insert with check (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can update own landing pages" on public.landing_pages
  for update using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can delete own landing pages" on public.landing_pages
  for delete using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );

-- Ad creatives: users can CRUD via project ownership
create policy "Users can view own creatives" on public.ad_creatives
  for select using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can create creatives" on public.ad_creatives
  for insert with check (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can update own creatives" on public.ad_creatives
  for update using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can delete own creatives" on public.ad_creatives
  for delete using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );

-- Campaigns: users can CRUD via project ownership
create policy "Users can view own campaigns" on public.campaigns
  for select using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can create campaigns" on public.campaigns
  for insert with check (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can update own campaigns" on public.campaigns
  for update using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can delete own campaigns" on public.campaigns
  for delete using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );

-- Leads: public insert (for lead capture forms), owners can read
create policy "Anyone can submit leads" on public.leads
  for insert with check (true);
create policy "Users can view own leads" on public.leads
  for select using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );
create policy "Users can delete own leads" on public.leads
  for delete using (
    project_id in (select id from public.projects where user_id = auth.uid())
  );

-- Generations: users can view own generations
create policy "Users can view own generations" on public.generations
  for select using (auth.uid() = user_id);
create policy "Users can create generations" on public.generations
  for insert with check (auth.uid() = user_id);

-- Create storage bucket for project images
insert into storage.buckets (id, name, public) values ('project-images', 'project-images', true)
on conflict do nothing;

-- Storage policy: authenticated users can upload
create policy "Authenticated users can upload images" on storage.objects
  for insert with check (bucket_id = 'project-images' and auth.role() = 'authenticated');
create policy "Anyone can view project images" on storage.objects
  for select using (bucket_id = 'project-images');
create policy "Users can delete own images" on storage.objects
  for delete using (bucket_id = 'project-images' and auth.uid()::text = (storage.foldername(name))[1]);
