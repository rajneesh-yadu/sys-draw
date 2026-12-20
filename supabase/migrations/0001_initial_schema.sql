-- Algokram Learning + Labs (SysDraw & JavaLab) — Initial Supabase Schema
-- Hybrid relational + JSONB design with strict Row Level Security (RLS)
-- and an owner-only access gate that flips cleanly to public mode.

-- ============================================================================
-- 0. Access Policy & Owner / Invite Allowlist
-- ============================================================================

create table if not exists public.access_policy (
  id int primary key default 1 check (id = 1),
  mode text not null default 'owner_only' check (mode in ('owner_only', 'public')),
  updated_at timestamptz not null default now()
);

insert into public.access_policy (id, mode)
values (1, 'owner_only')
on conflict (id) do nothing;

create table if not exists public.allowed_emails (
  email text primary key check (email = lower(email)),
  note text,
  created_at timestamptz not null default now()
);

alter table public.access_policy enable row level security;
alter table public.allowed_emails enable row level security;

-- No direct client SELECT/INSERT/UPDATE/DELETE policies on access_policy or
-- allowed_emails: manage them via Supabase Dashboard / SQL Editor (service role)
-- and expose only the safe check_my_access() RPC to clients.

create or replace function public.is_access_allowed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1
      from public.access_policy
      where id = 1 and mode = 'public'
    )
    or (
      auth.uid() is not null
      and exists (
        select 1
        from public.allowed_emails
        where email = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
    );
$$;

create or replace function public.check_my_access()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'mode', coalesce((select mode from public.access_policy where id = 1), 'owner_only'),
    'authenticated', auth.uid() is not null,
    'allowed', public.is_access_allowed()
  );
$$;

grant execute on function public.check_my_access() to anon, authenticated;

-- Helper trigger to maintain updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. User Profiles (mirrors auth.users)
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id and public.is_access_allowed());

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id and public.is_access_allowed());

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id and public.is_access_allowed())
  with check (auth.uid() = id and public.is_access_allowed());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(excluded.display_name, public.profiles.display_name),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. Workspaces (per-app workspace document + UI state)
-- ============================================================================

create table if not exists public.workspaces (
  user_id uuid not null references auth.users(id) on delete cascade,
  app_scope text not null check (app_scope in ('sysdraw', 'javalab')),
  schema_version int not null default 1,
  doc jsonb not null default '{}'::jsonb,
  ui jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_scope)
);

alter table public.workspaces enable row level security;

create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

create policy "workspaces_owner_all"
  on public.workspaces for all
  using (auth.uid() = user_id and public.is_access_allowed())
  with check (auth.uid() = user_id and public.is_access_allowed());

-- ============================================================================
-- 3. Projects (queryable relational index of workspace projects)
-- ============================================================================

create table if not exists public.projects (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  app_scope text not null check (app_scope in ('sysdraw', 'javalab')),
  name text not null,
  board_ids jsonb not null default '[]'::jsonb,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, app_scope, id)
);

create index if not exists projects_user_scope_updated_idx
  on public.projects (user_id, app_scope, updated_at desc);

alter table public.projects enable row level security;

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create policy "projects_owner_all"
  on public.projects for all
  using (auth.uid() = user_id and public.is_access_allowed())
  with check (auth.uid() = user_id and public.is_access_allowed());

-- ============================================================================
-- 4. Boards (JSONB board + layout + optimistic version + optional share link)
-- ============================================================================

create table if not exists public.boards (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  app_scope text not null check (app_scope in ('sysdraw', 'javalab')),
  project_id text,
  kind text not null default 'system' check (kind in ('system', 'code')),
  name text not null default 'Untitled',
  problem_id text,
  schema_version int not null default 1,
  doc jsonb not null,
  layout jsonb,
  version int not null default 1,
  is_public boolean not null default false,
  share_slug text unique,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, app_scope, id)
);

create index if not exists boards_user_scope_updated_idx
  on public.boards (user_id, app_scope, updated_at desc)
  where deleted_at is null;

create index if not exists boards_public_share_slug_idx
  on public.boards (share_slug)
  where is_public = true and deleted_at is null and share_slug is not null;

alter table public.boards enable row level security;

create trigger boards_set_updated_at
  before update on public.boards
  for each row execute function public.set_updated_at();

create policy "boards_owner_all"
  on public.boards for all
  using (auth.uid() = user_id and public.is_access_allowed())
  with check (auth.uid() = user_id and public.is_access_allowed());

-- Safe read-only public share lookup: strips user_id and respects owner_only vs public mode.
create or replace function public.get_shared_board(p_slug text)
returns table (
  id text,
  app_scope text,
  kind text,
  name text,
  problem_id text,
  schema_version int,
  doc jsonb,
  layout jsonb,
  share_slug text,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.id,
    b.app_scope,
    b.kind,
    b.name,
    b.problem_id,
    b.schema_version,
    b.doc,
    b.layout,
    b.share_slug,
    b.updated_at
  from public.boards b
  where b.share_slug = p_slug
    and b.is_public = true
    and b.deleted_at is null
    and public.is_access_allowed()
  limit 1;
$$;

grant execute on function public.get_shared_board(text) to anon, authenticated;

-- ============================================================================
-- 5. Board Snapshots (separated from active autosave payload)
-- ============================================================================

create table if not exists public.board_snapshots (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  app_scope text not null check (app_scope in ('sysdraw', 'javalab')),
  board_id text not null,
  label text not null,
  doc jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, app_scope, id)
);

create index if not exists board_snapshots_lookup_idx
  on public.board_snapshots (user_id, app_scope, board_id, created_at desc);

alter table public.board_snapshots enable row level security;

create policy "board_snapshots_owner_all"
  on public.board_snapshots for all
  using (auth.uid() = user_id and public.is_access_allowed())
  with check (auth.uid() = user_id and public.is_access_allowed());

-- ============================================================================
-- 6. Cross-App Links (SysDraw <-> JavaLab and LearningApp <-> Labs)
-- ============================================================================

create table if not exists public.cross_links (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  from_app text not null check (from_app in ('learning', 'sysdraw', 'javalab')),
  from_ref text not null,
  to_app text not null check (to_app in ('learning', 'sysdraw', 'javalab')),
  to_ref text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists cross_links_user_refs_idx
  on public.cross_links (user_id, from_app, from_ref);

alter table public.cross_links enable row level security;

create trigger cross_links_set_updated_at
  before update on public.cross_links
  for each row execute function public.set_updated_at();

create policy "cross_links_owner_all"
  on public.cross_links for all
  using (auth.uid() = user_id and public.is_access_allowed())
  with check (auth.uid() = user_id and public.is_access_allowed());

-- ============================================================================
-- 7. Unified Progress (learning-app, sysdraw, javalab)
-- ============================================================================

create table if not exists public.learning_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  app_scope text not null check (app_scope in ('learning', 'sysdraw', 'javalab')),
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_scope)
);

alter table public.learning_progress enable row level security;

create trigger learning_progress_set_updated_at
  before update on public.learning_progress
  for each row execute function public.set_updated_at();

create policy "learning_progress_owner_all"
  on public.learning_progress for all
  using (auth.uid() = user_id and public.is_access_allowed())
  with check (auth.uid() = user_id and public.is_access_allowed());

-- ============================================================================
-- 8. Recovery Backups (mirrors StorageAdapter.backup)
-- ============================================================================

create table if not exists public.backups (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app_scope text not null check (app_scope in ('sysdraw', 'javalab')),
  reason text not null,
  raw jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists backups_user_scope_created_idx
  on public.backups (user_id, app_scope, created_at desc);

alter table public.backups enable row level security;

create policy "backups_owner_all"
  on public.backups for all
  using (auth.uid() = user_id and public.is_access_allowed())
  with check (auth.uid() = user_id and public.is_access_allowed());
