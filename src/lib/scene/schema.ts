import { z } from "zod";

const vec3 = z.tuple([z.number(), z.number(), z.number()]);

export const nodeTypeSchema = z.enum([
  "wall",
  "floor",
  "roof",
  "door",
  "window",
  "stair",
  "furniture",
  "group",
]);

export const sceneNodeSchema = z.object({
  id: z.string().min(1),
  type: nodeTypeSchema,
  source: z.enum(["ai", "plan", "manual"]),
  parentId: z.string().nullable(),
  layerId: z.string().min(1),
  materialId: z.string().optional(),
  transform: z.object({ position: vec3, rotation: vec3, scale: vec3 }),
  params: z.record(z.string(), z.union([z.number(), z.string()])),
  geometry: z
    .object({ polygon: z.array(z.tuple([z.number(), z.number()])).optional() })
    .optional(),
});

export const layerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  visible: z.boolean(),
  locked: z.boolean(),
  sortOrder: z.number(),
});

export const materialSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(["brick", "timber", "glass", "concrete", "stone", "plaster", "metal"]),
  params: z.object({
    color: z.string(),
    roughness: z.number().min(0).max(1),
    metalness: z.number().min(0).max(1),
    normalStrength: z.number(),
    tiling: z.number().positive(),
    opacity: z.number().min(0).max(1),
  }),
  isBuiltin: z.boolean(),
});

export const cameraViewSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  position: vec3,
  target: vec3,
  fov: z.number(),
  sortOrder: z.number(),
});

export const sceneGraphSchema = z.object({
  version: z.number().int(),
  nodes: z.array(sceneNodeSchema),
  layers: z.array(layerSchema),
  materials: z.array(materialSchema),
  cameraViews: z.array(cameraViewSchema),
});
