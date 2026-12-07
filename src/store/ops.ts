import type { Material, SceneGraph, SceneNode, Transform } from "@/lib/scene/types";
import { newId } from "@/lib/layout-ui/factory";
import { withDefaults } from "./defaults";

export const descendants = (nodes: SceneNode[], ids: Iterable<string>) => {
  const out = new Set(ids);
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of nodes) {
      if (n.parentId && out.has(n.parentId) && !out.has(n.id)) {
        out.add(n.id);
        grew = true;
      }
    }
  }
  return out;
};

export const addNodes = (g: SceneGraph, nodes: SceneNode[]): SceneGraph =>
  withDefaults({ ...g, nodes: [...g.nodes, ...nodes] });

export const removeNodes = (g: SceneGraph, ids: string[]): SceneGraph => {
  const gone = descendants(g.nodes, ids);
  return { ...g, nodes: g.nodes.filter((n) => !gone.has(n.id)) };
};

export const patchNode = (g: SceneGraph, id: string, patch: Partial<SceneNode>): SceneGraph => ({
  ...g,
  nodes: g.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
});

export const setTransform = (g: SceneGraph, id: string, transform: Transform) =>
  patchNode(g, id, { transform });

export const duplicateNodes = (g: SceneGraph, ids: string[]) => {
  const set = descendants(g.nodes, ids);
  const map = new Map<string, string>();
  for (const n of g.nodes) if (set.has(n.id)) map.set(n.id, newId());
  const copies = g.nodes
    .filter((n) => set.has(n.id))
    .map<SceneNode>((n) => {
      const root = !n.parentId || !set.has(n.parentId);
      const [x, y, z] = n.transform.position;
      return {
        ...n,
        id: map.get(n.id)!,
        parentId: n.parentId && map.has(n.parentId) ? map.get(n.parentId)! : n.parentId,
        transform: { ...n.transform, position: root ? [x + 0.5, y, z + 0.5] : [x, y, z] },
      };
    });
  return { graph: { ...g, nodes: [...g.nodes, ...copies] }, ids: ids.map((i) => map.get(i)!).filter(Boolean) };
};

export const setLayer = (
  g: SceneGraph,
  id: string,
  patch: Partial<{ visible: boolean; locked: boolean }>,
): SceneGraph => ({ ...g, layers: g.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) });

export const applyMaterial = (g: SceneGraph, ids: string[], materialId: string): SceneGraph => {
  const set = new Set(ids);
  return { ...g, nodes: g.nodes.map((n) => (set.has(n.id) ? { ...n, materialId } : n)) };
};

export const updateMaterial = (g: SceneGraph, id: string, params: Partial<Material["params"]>): SceneGraph => ({
  ...g,
  materials: g.materials.map((m) => (m.id === id ? { ...m, params: { ...m.params, ...params } } : m)),
});

export const regenerateRegion = (
  g: SceneGraph,
  regionIds: string[],
  generated: SceneNode[],
): { graph: SceneGraph; ids: string[] } => {
  const region = descendants(g.nodes, regionIds);
  const kept = g.nodes.filter((n) => !region.has(n.id));
  const taken = new Set(kept.map((n) => n.id));
  const remap = new Map<string, string>();
  for (const n of generated) if (taken.has(n.id)) remap.set(n.id, newId());
  const fresh = generated.map((n) => ({
    ...n,
    id: remap.get(n.id) ?? n.id,
    parentId: n.parentId ? (remap.get(n.parentId) ?? n.parentId) : null,
  }));
  return {
    graph: withDefaults({ ...g, nodes: [...kept, ...fresh] }),
    ids: fresh.map((n) => n.id),
  };
};

export const lockedOrHidden = (g: SceneGraph) => {
  const blocked = new Set(g.layers.filter((l) => l.locked || !l.visible).map((l) => l.id));
  return new Set(g.nodes.filter((n) => blocked.has(n.layerId)).map((n) => n.id));
};
