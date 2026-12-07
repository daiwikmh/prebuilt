import type { LlmClient } from "@/lib/ai/client";
import type { SceneSpec } from "@/lib/ai/spec";
import type { SceneGraph } from "@/lib/scene/types";

export const threeBhkSpec: SceneSpec = {
  building: { floors: 1, style: "modern", unit: "m" },
  rooms: [
    { id: "living", type: "living", area: 28, adjacent: ["kitchen", "courtyard"] },
    { id: "kitchen", type: "kitchen", area: 10 },
    { id: "bed1", type: "bedroom", area: 14, attached_bath: true },
    { id: "bed2", type: "bedroom", area: 12 },
    { id: "bed3", type: "bedroom", area: 12 },
    { id: "courtyard", type: "open", area: 20 },
  ],
  openings: [{ room: "living", wall: "south", kind: "window", width: 2.4 }],
  materials: { exterior_wall: "brick", floor: "timber" },
};

export function scriptedLlm(replies: string[]): LlmClient & { calls: number } {
  const client = {
    calls: 0,
    async chat() {
      const reply = replies[Math.min(client.calls, replies.length - 1)];
      client.calls += 1;
      return { content: reply };
    },
  };
  return client;
}

export const materials: SceneGraph["materials"] = [
  { id: "mat-brick", name: "Brick", category: "brick", isBuiltin: true, params: { color: "#a0522d", roughness: 0.9, metalness: 0, normalStrength: 1, tiling: 1, opacity: 1 } },
  { id: "mat-plaster", name: "Plaster", category: "plaster", isBuiltin: true, params: { color: "#e8e4dc", roughness: 0.95, metalness: 0, normalStrength: 1, tiling: 1, opacity: 1 } },
  { id: "mat-timber", name: "Timber", category: "timber", isBuiltin: true, params: { color: "#8b6b4a", roughness: 0.7, metalness: 0, normalStrength: 1, tiling: 1, opacity: 1 } },
  { id: "mat-glass", name: "Glass", category: "glass", isBuiltin: true, params: { color: "#bfe3f0", roughness: 0.05, metalness: 0, normalStrength: 0, tiling: 1, opacity: 0.4 } },
  { id: "mat-concrete", name: "Concrete", category: "concrete", isBuiltin: true, params: { color: "#9a9a9a", roughness: 0.9, metalness: 0, normalStrength: 1, tiling: 1, opacity: 1 } },
  { id: "mat-stone", name: "Stone", category: "stone", isBuiltin: true, params: { color: "#8a8680", roughness: 0.85, metalness: 0, normalStrength: 1, tiling: 1, opacity: 1 } },
];

export const layers: SceneGraph["layers"] = ["walls", "floors", "roof", "openings", "furniture"].map((n, i) => ({
  id: `layer-${n}`,
  name: n,
  visible: true,
  locked: false,
  sortOrder: i,
}));

export function graphFrom(nodes: SceneGraph["nodes"]): SceneGraph {
  return { version: 1, nodes, layers, materials, cameraViews: [] };
}
