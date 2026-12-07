# Build contract

Spec: `/Users/daiwi/Downloads/Minor_Project_Report.pdf` (text at `docs/report.txt`).

Units: metres. Y is up. Plan X/Y maps to world X/Z. A wall node's `position` is its centre, `rotation[1]` is yaw, and `params` holds `length`, `height`, `thickness`.

Shared (read-only for agents, ask lead to change): `src/lib/scene/types.ts`, `src/lib/scene/schema.ts`.

## Ownership

Agent FRONT owns: `src/app/**` except `src/app/api/**`, `src/components/**`, `src/store/**`, `src/lib/materials/**`, `src/lib/supabase/**`, `src/lib/layout-ui/**`, `e2e/**`.

Agent BACK owns: `src/app/api/**`, `src/lib/ai/**`, `src/lib/export/**`, `src/lib/digitizer/**`, `services/digitizer/**`, `supabase/**`, `tests/**`.

## Interfaces between the agents

BACK exposes (FRONT calls via fetch):

- `POST /api/generate` body `{ prompt: string, projectId?: string, existing?: SceneGraph, regionNodeIds?: string[] }` -> `{ nodes: SceneNode[], assumptions: string[], spec: object }`
- `POST /api/digitize` multipart `file`, `scaleMetresPerPx?`, `knownDimension?` JSON `{ x1,y1,x2,y2,metres }`, `height?` -> `{ nodes: SceneNode[], vector: object, scaleMetresPerPx: number }`
- `POST /api/export` body `{ graph: SceneGraph, format: "glb" | "obj" | "fbx" }` -> binary file download
- `src/lib/export/index.ts` exports `exportGraph(graph, format): Promise<Uint8Array>` (pure, server-side)

Generated nodes use `layerId` values `layer-walls`, `layer-floors`, `layer-roof`, `layer-openings`, `layer-furniture`. FRONT creates those layers by default. Material ids: `mat-brick`, `mat-timber`, `mat-glass`, `mat-concrete`, `mat-stone`, `mat-plaster`, `mat-metal`; FRONT owns the library, BACK only references the ids.

BACK exposes Supabase SQL in `supabase/migrations/*.sql`. FRONT owns the client in `src/lib/supabase/` and falls back to localStorage when env keys are absent.
