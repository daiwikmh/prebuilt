import type { SceneGraph } from "@/lib/scene/types";
import { buildThreeScene } from "./build";
import { exportFbx } from "./fbx";
import { exportGlb } from "./gltf";
import { exportObj } from "./obj";

export type ExportFormat = "glb" | "obj" | "fbx";

export const EXPORT_MIME: Record<ExportFormat, string> = {
  glb: "model/gltf-binary",
  obj: "text/plain; charset=utf-8",
  fbx: "application/octet-stream",
};

export async function exportGraph(graph: SceneGraph, format: ExportFormat): Promise<Uint8Array> {
  const scene = buildThreeScene(graph);
  if (format === "glb") return exportGlb(scene);
  if (format === "obj") return exportObj(scene);
  return exportFbx(scene);
}
