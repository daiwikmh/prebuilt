import type { Layer, SceneGraph } from "@/lib/scene/types";
import { defaultMaterials } from "@/lib/materials/defaults";

export const defaultLayers = (): Layer[] =>
  [
    ["layer-walls", "Walls"],
    ["layer-floors", "Floors"],
    ["layer-roof", "Roof"],
    ["layer-openings", "Openings"],
    ["layer-furniture", "Furniture"],
  ].map(([id, name], sortOrder) => ({ id, name, visible: true, locked: false, sortOrder }));

export const emptyGraph = (): SceneGraph => ({
  version: 1,
  nodes: [],
  layers: defaultLayers(),
  materials: defaultMaterials(),
  cameraViews: [],
});

export const withDefaults = (graph: SceneGraph): SceneGraph => {
  const layerIds = new Set(graph.layers.map((l) => l.id));
  const materialIds = new Set(graph.materials.map((m) => m.id));
  const missingLayers = defaultLayers().filter((l) => !layerIds.has(l.id));
  const missingMaterials = defaultMaterials().filter((m) => !materialIds.has(m.id));
  const used = new Set(graph.nodes.map((n) => n.layerId));
  const extra = [...used]
    .filter((id) => !layerIds.has(id) && !missingLayers.some((l) => l.id === id))
    .map((id, i) => ({ id, name: id, visible: true, locked: false, sortOrder: 100 + i }));
  if (!missingLayers.length && !missingMaterials.length && !extra.length) return graph;
  return {
    ...graph,
    layers: [...graph.layers, ...missingLayers, ...extra],
    materials: [...graph.materials, ...missingMaterials],
  };
};
