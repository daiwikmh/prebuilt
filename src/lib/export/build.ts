import * as THREE from "three";
import type { Material, SceneGraph, SceneNode } from "@/lib/scene/types";

const FALLBACK_COLOR = "#b0b0b0";

function num(value: number | string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && value !== undefined && value !== "" ? n : fallback;
}

export function materialFor(source: Material | undefined): THREE.MeshStandardMaterial {
  const params = source?.params;
  const material = new THREE.MeshStandardMaterial({
    name: source?.id ?? "default",
    color: new THREE.Color(params?.color ?? FALLBACK_COLOR),
    roughness: params?.roughness ?? 0.8,
    metalness: params?.metalness ?? 0,
    opacity: params?.opacity ?? 1,
    transparent: (params?.opacity ?? 1) < 1,
  });
  return material;
}

function slabGeometry(node: SceneNode): THREE.BufferGeometry | null {
  const polygon = node.geometry?.polygon;
  if (!polygon || polygon.length < 3) return null;
  const shape = new THREE.Shape(polygon.map(([x, z]) => new THREE.Vector2(x, z)));
  const depth = num(node.params.thickness, 0.1);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.rotateX(Math.PI / 2);
  if (node.type === "roof") geometry.translate(0, depth, 0);
  return geometry;
}

function boxGeometry(node: SceneNode): THREE.BufferGeometry {
  const p = node.params;
  if (node.type === "wall") {
    return new THREE.BoxGeometry(num(p.length, 1), num(p.height, 3), num(p.thickness, 0.2));
  }
  const thickness = node.type === "window" ? 0.05 : node.type === "door" ? num(p.thickness, 0.1) * 0.5 : undefined;
  return new THREE.BoxGeometry(
    num(p.width, num(p.length, 1)),
    num(p.height, 1),
    thickness ?? num(p.depth, num(p.thickness, 1)),
  );
}

function geometryFor(node: SceneNode): THREE.BufferGeometry | null {
  if (node.type === "group") return null;
  if (node.type === "floor" || node.type === "roof") return slabGeometry(node);
  return boxGeometry(node);
}

export function buildThreeScene(graph: SceneGraph): THREE.Scene {
  const scene = new THREE.Scene();
  const hidden = new Set(graph.layers.filter((l) => !l.visible).map((l) => l.id));
  const materials = new Map(graph.materials.map((m) => [m.id, materialFor(m)]));
  const fallback = materialFor(undefined);
  const objects = new Map<string, THREE.Object3D>();

  const visible = graph.nodes.filter((n) => !hidden.has(n.layerId));
  for (const node of visible) {
    const geometry = geometryFor(node);
    const object = geometry
      ? new THREE.Mesh(geometry, (node.materialId && materials.get(node.materialId)) || fallback)
      : new THREE.Group();
    object.name = node.id;
    object.position.set(...node.transform.position);
    object.rotation.set(...node.transform.rotation);
    object.scale.set(...node.transform.scale);
    objects.set(node.id, object);
  }
  for (const node of visible) {
    const parent = node.parentId ? objects.get(node.parentId) : undefined;
    (parent ?? scene).add(objects.get(node.id)!);
  }
  scene.updateMatrixWorld(true);
  return scene;
}
