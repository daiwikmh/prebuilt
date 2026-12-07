export type NodeType =
  | "wall"
  | "floor"
  | "roof"
  | "door"
  | "window"
  | "stair"
  | "furniture"
  | "group";

export type NodeSource = "ai" | "plan" | "manual";

export type Vec3 = [number, number, number];

export interface Transform {
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

export interface SceneNode {
  id: string;
  type: NodeType;
  source: NodeSource;
  parentId: string | null;
  layerId: string;
  materialId?: string;
  transform: Transform;
  params: Record<string, number | string>;
  geometry?: { polygon?: [number, number][] };
}

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  sortOrder: number;
}

export interface MaterialParams {
  color: string;
  roughness: number;
  metalness: number;
  normalStrength: number;
  tiling: number;
  opacity: number;
}

export interface Material {
  id: string;
  name: string;
  category: "brick" | "timber" | "glass" | "concrete" | "stone" | "plaster" | "metal";
  params: MaterialParams;
  isBuiltin: boolean;
}

export interface CameraView {
  id: string;
  name: string;
  position: Vec3;
  target: Vec3;
  fov: number;
  sortOrder: number;
}

export interface SceneGraph {
  version: number;
  nodes: SceneNode[];
  layers: Layer[];
  materials: Material[];
  cameraViews: CameraView[];
}
