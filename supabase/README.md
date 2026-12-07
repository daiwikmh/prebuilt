# Supabase schema

Migrations: `migrations/20260101000000_init.sql` (schema, indexes, RLS, storage), `migrations/20260101000100_builtin_materials.sql` (seed, placeholder colours; the app material library is authoritative).

Not executed against a Postgres instance; SQL is unverified.

Deviations from spec Table 4.1: layer, node, material and view ids are `text` (the scene graph uses ids such as `layer-walls`); `scene_nodes` gains `params_json`; `export_jobs.format` also allows `glb`; `scenes` gains `shared` and `share_token`.

## Tables

| Table | Key | Notes |
| --- | --- | --- |
| profiles | id (auth.users) | created by trigger on signup |
| projects | project_id | owner `user_id` |
| prompts | project_id FK | |
| floor_plans | project_id FK, prompt_id FK | |
| scenes | project_id FK, unique (project_id, version) | `graph_json`, `shared`, `share_token` |
| layers | (scene_id, layer_id) | |
| materials | material_id | `owner_id` null for built-ins |
| scene_nodes | (scene_id, node_id) | FK to layers and parent node |
| camera_views | (scene_id, view_id) | |
| export_jobs | scene_id FK | status pending, done, failed |

## Indexes

| Index | Serves |
| --- | --- |
| projects_user_id_idx (user_id, updated_at desc) | project list |
| prompts_project_id_idx | prompt history |
| floor_plans_project_id_idx | plans of a project |
| scenes_project_version_idx (project_id, version desc) | latest scene and version list |
| scene_nodes_layer_idx | nodes per layer |
| scene_nodes_parent_idx | child lookup |
| camera_views_scene_idx | ordered views |
| export_jobs_scene_idx | export history |
| materials_owner_idx | user materials |

## Policies

| Table | Policy | Rule |
| --- | --- | --- |
| profiles | profile owner | `auth.uid() = id` |
| projects | owner access | `auth.uid() = user_id` |
| prompts, floor_plans, scenes | owner access | `owns_project(project_id)` |
| layers, scene_nodes, camera_views, export_jobs | owner access | `owns_scene(scene_id)` |
| scenes | shared read only | select when `shared` and `share_token` equals request header `x-share-token` |
| layers, scene_nodes, camera_views | shared read only | select when `is_shared_scene(scene_id)` |
| materials | builtin read | select when `is_builtin` |
| materials | owner access | `auth.uid() = owner_id` and not built-in |
| storage.objects | plans / exports owner read, insert, delete | first path folder equals `auth.uid()` |

Shared scenes: the client sends header `x-share-token: <share_token>`; listing other shared scenes is not possible without the token.

Buckets: `plans`, `exports` (both private). Object path: `<user_id>/...`.
