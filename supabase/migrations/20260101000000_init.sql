create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table public.projects (
  project_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.prompts (
  prompt_id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (project_id) on delete cascade,
  prompt_text text not null,
  ai_model text,
  response_json jsonb,
  created_at timestamptz not null default now()
);

create table public.floor_plans (
  plan_id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (project_id) on delete cascade,
  prompt_id uuid references public.prompts (prompt_id) on delete set null,
  file_url text,
  scale_m_per_px double precision check (scale_m_per_px is null or scale_m_per_px > 0),
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'done', 'failed')),
  vector_json jsonb,
  uploaded_at timestamptz not null default now()
);

create table public.scenes (
  scene_id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (project_id) on delete cascade,
  version integer not null check (version >= 1),
  graph_json jsonb not null,
  thumbnail_url text,
  shared boolean not null default false,
  share_token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (project_id, version),
  unique (share_token)
);

create table public.layers (
  scene_id uuid not null references public.scenes (scene_id) on delete cascade,
  layer_id text not null,
  name text not null,
  visible boolean not null default true,
  locked boolean not null default false,
  sort_order integer not null default 0,
  primary key (scene_id, layer_id)
);

create table public.materials (
  material_id text primary key,
  owner_id uuid references auth.users (id) on delete cascade,
  name text not null,
  category text not null check (category in ('brick', 'timber', 'glass', 'concrete', 'stone', 'plaster', 'metal')),
  params_json jsonb not null,
  texture_url text,
  is_builtin boolean not null default false,
  check (is_builtin = (owner_id is null))
);

create table public.scene_nodes (
  scene_id uuid not null references public.scenes (scene_id) on delete cascade,
  node_id text not null,
  layer_id text not null,
  material_id text references public.materials (material_id),
  parent_node_id text,
  type text not null check (type in ('wall', 'floor', 'roof', 'door', 'window', 'stair', 'furniture', 'group')),
  source text not null check (source in ('ai', 'plan', 'manual')),
  transform jsonb not null,
  params_json jsonb not null default '{}'::jsonb,
  geometry_json jsonb,
  primary key (scene_id, node_id),
  foreign key (scene_id, layer_id) references public.layers (scene_id, layer_id) on delete cascade,
  foreign key (scene_id, parent_node_id) references public.scene_nodes (scene_id, node_id) on delete cascade
);

create table public.camera_views (
  scene_id uuid not null references public.scenes (scene_id) on delete cascade,
  view_id text not null,
  name text not null,
  camera_json jsonb not null,
  sort_order integer not null default 0,
  primary key (scene_id, view_id)
);

create table public.export_jobs (
  export_id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references public.scenes (scene_id) on delete cascade,
  format text not null check (format in ('gltf', 'glb', 'obj', 'fbx')),
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  file_url text,
  created_at timestamptz not null default now()
);

create index projects_user_id_idx on public.projects (user_id, updated_at desc);
create index prompts_project_id_idx on public.prompts (project_id, created_at desc);
create index floor_plans_project_id_idx on public.floor_plans (project_id);
create index scenes_project_version_idx on public.scenes (project_id, version desc);
create index scene_nodes_layer_idx on public.scene_nodes (scene_id, layer_id);
create index scene_nodes_parent_idx on public.scene_nodes (scene_id, parent_node_id);
create index camera_views_scene_idx on public.camera_views (scene_id, sort_order);
create index export_jobs_scene_idx on public.export_jobs (scene_id, created_at desc);
create index materials_owner_idx on public.materials (owner_id);

create function public.touch_project() returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_touch before update on public.projects
for each row execute function public.touch_project();

create function public.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name) values (new.id, new.raw_user_meta_data ->> 'name');
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create function public.owns_project(pid uuid) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.projects p where p.project_id = pid and p.user_id = auth.uid());
$$;

create function public.owns_scene(sid uuid) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.scenes s join public.projects p on p.project_id = s.project_id
    where s.scene_id = sid and p.user_id = auth.uid()
  );
$$;

create function public.share_token_header() returns text
language sql
stable
as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-share-token', '');
$$;

create function public.is_shared_scene(sid uuid) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.scenes s
    where s.scene_id = sid and s.shared and s.share_token::text = public.share_token_header()
  );
$$;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.prompts enable row level security;
alter table public.floor_plans enable row level security;
alter table public.scenes enable row level security;
alter table public.layers enable row level security;
alter table public.materials enable row level security;
alter table public.scene_nodes enable row level security;
alter table public.camera_views enable row level security;
alter table public.export_jobs enable row level security;

create policy "profile owner" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "owner access" on public.projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "owner access" on public.prompts
  for all using (public.owns_project(project_id)) with check (public.owns_project(project_id));

create policy "owner access" on public.floor_plans
  for all using (public.owns_project(project_id)) with check (public.owns_project(project_id));

create policy "owner access" on public.scenes
  for all using (public.owns_project(project_id)) with check (public.owns_project(project_id));

create policy "shared read only" on public.scenes
  for select using (shared and share_token::text = public.share_token_header());

create policy "owner access" on public.layers
  for all using (public.owns_scene(scene_id)) with check (public.owns_scene(scene_id));

create policy "shared read only" on public.layers
  for select using (public.is_shared_scene(scene_id));

create policy "owner access" on public.scene_nodes
  for all using (public.owns_scene(scene_id)) with check (public.owns_scene(scene_id));

create policy "shared read only" on public.scene_nodes
  for select using (public.is_shared_scene(scene_id));

create policy "owner access" on public.camera_views
  for all using (public.owns_scene(scene_id)) with check (public.owns_scene(scene_id));

create policy "shared read only" on public.camera_views
  for select using (public.is_shared_scene(scene_id));

create policy "owner access" on public.export_jobs
  for all using (public.owns_scene(scene_id)) with check (public.owns_scene(scene_id));

create policy "builtin read" on public.materials
  for select using (is_builtin);

create policy "owner access" on public.materials
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id and not is_builtin);

insert into storage.buckets (id, name, public) values ('plans', 'plans', false), ('exports', 'exports', false)
on conflict (id) do nothing;

create policy "plans owner read" on storage.objects
  for select using (bucket_id = 'plans' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "plans owner insert" on storage.objects
  for insert with check (bucket_id = 'plans' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "plans owner delete" on storage.objects
  for delete using (bucket_id = 'plans' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "exports owner read" on storage.objects
  for select using (bucket_id = 'exports' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "exports owner insert" on storage.objects
  for insert with check (bucket_id = 'exports' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "exports owner delete" on storage.objects
  for delete using (bucket_id = 'exports' and (storage.foldername(name))[1] = auth.uid()::text);
