import type { NodeSource, SceneNode } from "@/lib/scene/types";

export type Point = [number, number];

export const LAYERS = {
  walls: "layer-walls",
  floors: "layer-floors",
  roof: "layer-roof",
  openings: "layer-openings",
  furniture: "layer-furniture",
} as const;

export const DOOR_HEIGHT = 2.1;
export const WINDOW_SILL = 0.9;
export const WINDOW_HEIGHT = 1.2;

export function yawOf(dx: number, dz: number): number {
  return Math.atan2(-dz, dx);
}

export function wallNode(args: {
  id: string;
  from: Point;
  to: Point;
  height: number;
  thickness: number;
  materialId: string;
  source: NodeSource;
  baseY?: number;
}): SceneNode {
  const { from, to, height, thickness, source } = args;
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  return {
    id: args.id,
    type: "wall",
    source,
    parentId: null,
    layerId: LAYERS.walls,
    materialId: args.materialId,
    transform: {
      position: [(from[0] + to[0]) / 2, (args.baseY ?? 0) + height / 2, (from[1] + to[1]) / 2],
      rotation: [0, yawOf(dx, dz), 0],
      scale: [1, 1, 1],
    },
    params: { length, height, thickness },
  };
}

export function openingNodes(args: {
  id: string;
  kind: "door" | "window";
  centre: Point;
  yaw: number;
  width: number;
  thickness: number;
  wallHeight: number;
  wallMaterialId: string;
  source: NodeSource;
  baseY?: number;
}): SceneNode[] {
  const { id, kind, centre, yaw, width, thickness, wallHeight, source } = args;
  const base = args.baseY ?? 0;
  const sill = kind === "window" ? WINDOW_SILL : 0;
  const height = kind === "window" ? WINDOW_HEIGHT : DOOR_HEIGHT;
  const top = sill + height;
  const cos = Math.cos(yaw);
  const sin = -Math.sin(yaw);
  const half = width / 2;
  const from: Point = [centre[0] - cos * half, centre[1] - sin * half];
  const to: Point = [centre[0] + cos * half, centre[1] + sin * half];
  const nodes: SceneNode[] = [
    {
      id,
      type: kind,
      source,
      parentId: null,
      layerId: LAYERS.openings,
      materialId: kind === "window" ? "mat-glass" : "mat-timber",
      transform: {
        position: [centre[0], base + sill + height / 2, centre[1]],
        rotation: [0, yaw, 0],
        scale: [1, 1, 1],
      },
      params: { width, height, thickness, sillHeight: sill },
    },
  ];
  const filler = (suffix: string, baseY: number, h: number) =>
    wallNode({
      id: `${id}-${suffix}`,
      from,
      to,
      height: h,
      thickness,
      materialId: args.wallMaterialId,
      source,
      baseY,
    });
  if (sill > 0) nodes.push(filler("sill", base, sill));
  if (wallHeight - top > 0.05) nodes.push(filler("lintel", base + top, wallHeight - top));
  return nodes;
}

export function slabNode(args: {
  id: string;
  type: "floor" | "roof";
  polygon: Point[];
  thickness: number;
  baseY: number;
  materialId: string;
  source: NodeSource;
}): SceneNode {
  return {
    id: args.id,
    type: args.type,
    source: args.source,
    parentId: null,
    layerId: args.type === "floor" ? LAYERS.floors : LAYERS.roof,
    materialId: args.materialId,
    transform: { position: [0, args.baseY, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    params: { thickness: args.thickness },
    geometry: { polygon: args.polygon },
  };
}
