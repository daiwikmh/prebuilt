import type { Material, MaterialParams, NodeType } from "@/lib/scene/types";

const make = (
  id: string,
  name: string,
  category: Material["category"],
  params: MaterialParams,
): Material => ({ id, name, category, params, isBuiltin: true });

export const defaultMaterials = (): Material[] => [
  make("mat-brick", "Brick", "brick", { color: "#a5502f", roughness: 0.85, metalness: 0, normalStrength: 1, tiling: 1, opacity: 1 }),
  make("mat-timber", "Timber", "timber", { color: "#b07a45", roughness: 0.6, metalness: 0, normalStrength: 0.5, tiling: 1, opacity: 1 }),
  make("mat-glass", "Glass", "glass", { color: "#a8d4e6", roughness: 0.05, metalness: 0, normalStrength: 0, tiling: 1, opacity: 0.35 }),
  make("mat-concrete", "Concrete", "concrete", { color: "#9a9a96", roughness: 0.9, metalness: 0, normalStrength: 0.6, tiling: 1, opacity: 1 }),
  make("mat-stone", "Stone", "stone", { color: "#8c857a", roughness: 0.8, metalness: 0, normalStrength: 1, tiling: 1, opacity: 1 }),
  make("mat-plaster", "Plaster", "plaster", { color: "#ece7dc", roughness: 0.95, metalness: 0, normalStrength: 0.2, tiling: 1, opacity: 1 }),
  make("mat-metal", "Metal", "metal", { color: "#b8bcc2", roughness: 0.35, metalness: 1, normalStrength: 0.3, tiling: 1, opacity: 1 }),
];

export const defaultMaterialIdFor: Record<NodeType, string> = {
  wall: "mat-plaster",
  floor: "mat-concrete",
  roof: "mat-metal",
  door: "mat-timber",
  window: "mat-glass",
  stair: "mat-concrete",
  furniture: "mat-timber",
  group: "mat-plaster",
};
