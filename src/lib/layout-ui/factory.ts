import type { NodeType, SceneNode, Vec3 } from "@/lib/scene/types";
import { defaultMaterialIdFor } from "@/lib/materials/defaults";

export const newId = () => crypto.randomUUID();

export const layerForType: Record<NodeType, string> = {
  wall: "layer-walls",
  floor: "layer-floors",
  roof: "layer-roof",
  door: "layer-openings",
  window: "layer-openings",
  stair: "layer-furniture",
  furniture: "layer-furniture",
  group: "layer-furniture",
};

export const defaultParams: Record<NodeType, Record<string, number>> = {
  wall: { length: 4, height: 2.8, thickness: 0.2 },
  floor: { width: 4, depth: 4, thickness: 0.2 },
  roof: { width: 6, depth: 6, thickness: 0.2 },
  door: { width: 0.9, height: 2.1, thickness: 0.1 },
  window: { width: 1.2, height: 1.2, thickness: 0.1 },
  stair: { width: 1, height: 2.8, length: 3, steps: 12 },
  furniture: { width: 1, height: 0.8, depth: 1 },
  group: {},
};

const baseY = (type: NodeType, params: Record<string, number>) => {
  if (type === "floor") return 0;
  if (type === "roof") return 3;
  if (type === "window") return 0.9 + params.height / 2;
  if (type === "group") return 0;
  return params.height / 2;
};

export const createNode = (
  type: NodeType,
  x = 0,
  z = 0,
  overrides: Partial<SceneNode> = {},
): SceneNode => {
  const params = { ...defaultParams[type] };
  const position: Vec3 = [x, baseY(type, params), z];
  return {
    id: newId(),
    type,
    source: "manual",
    parentId: null,
    layerId: layerForType[type],
    materialId: defaultMaterialIdFor[type],
    transform: { position, rotation: [0, 0, 0], scale: [1, 1, 1] },
    params,
    ...overrides,
  };
};

export const snap = (value: number, step: number) => Math.round(value / step) * step;

export const wallFromPoints = (
  a: [number, number],
  b: [number, number],
  height = 2.8,
  thickness = 0.2,
): SceneNode => {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  return createNode("wall", (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, {
    transform: {
      position: [(a[0] + b[0]) / 2, height / 2, (a[1] + b[1]) / 2],
      rotation: [0, Math.atan2(-dz, dx), 0],
      scale: [1, 1, 1],
    },
    params: { length: Math.hypot(dx, dz), height, thickness },
  });
};

export const metresPerPixel = (
  p1: [number, number],
  p2: [number, number],
  metres: number,
) => {
  const px = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  return px > 0 && metres > 0 ? metres / px : 0;
};

export const ACCEPTED_PLAN = /\.(png|jpe?g|pdf)$/i;
