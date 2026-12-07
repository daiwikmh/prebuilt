import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneNode } from "@/lib/scene/types";
import { defaultParams } from "@/lib/layout-ui/factory";

const cache = new Map<string, THREE.BufferGeometry>();

const param = (node: SceneNode, key: string) => {
  const v = node.params[key];
  return typeof v === "number" ? v : (defaultParams[node.type][key] ?? 1);
};

export const unitBox = new THREE.BoxGeometry(1, 1, 1);

const metricBox = (w: number, h: number, d: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute("uv");
  const scales: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [su, sv] = scales[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  return g;
};

const extruded = (polygon: [number, number][], thickness: number, below: boolean) => {
  const shape = new THREE.Shape(polygon.map(([x, y]) => new THREE.Vector2(x, -y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  g.translate(0, 0, below ? -thickness : 0);
  g.rotateX(-Math.PI / 2);
  return g;
};

const stairs = (width: number, height: number, length: number, steps: number) => {
  const n = Math.max(1, Math.round(steps));
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const h = (height / n) * (i + 1);
    const g = metricBox(width, h, length / n);
    g.translate(0, h / 2 - height / 2, (i + 0.5) * (length / n) - length / 2);
    parts.push(g);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged ?? metricBox(width, height, length);
};

export const isBoxType = (node: SceneNode) =>
  ["wall", "door", "window", "furniture"].includes(node.type) ||
  ((node.type === "floor" || node.type === "roof") && !node.geometry?.polygon);

export const boxDims = (node: SceneNode): [number, number, number] => {
  switch (node.type) {
    case "wall":
      return [param(node, "length"), param(node, "height"), param(node, "thickness")];
    case "door":
    case "window":
      return [param(node, "width"), param(node, "height"), param(node, "thickness")];
    case "floor":
    case "roof":
      return [param(node, "width"), param(node, "thickness"), param(node, "depth")];
    default:
      return [param(node, "width"), param(node, "height"), param(node, "depth")];
  }
};

export const nodeGeometry = (node: SceneNode): THREE.BufferGeometry | null => {
  if (node.type === "group") return null;
  const polygon = node.geometry?.polygon;
  const thickness = param(node, "thickness");
  let key: string;
  let build: () => THREE.BufferGeometry;
  if ((node.type === "floor" || node.type === "roof") && polygon && polygon.length >= 3) {
    const below = node.type === "floor";
    key = `${node.type}:${thickness}:${JSON.stringify(polygon)}`;
    build = () => extruded(polygon, thickness, below);
  } else if (node.type === "stair") {
    const args = [param(node, "width"), param(node, "height"), param(node, "length"), param(node, "steps")] as const;
    key = `stair:${args.join(",")}`;
    build = () => stairs(...args);
  } else {
    const [w, h, d] = boxDims(node);
    const dy = node.type === "floor" ? -h / 2 : node.type === "roof" ? h / 2 : 0;
    key = `box:${w},${h},${d},${dy}`;
    build = () => {
      const g = metricBox(w, h, d);
      if (dy) g.translate(0, dy, 0);
      return g;
    };
  }
  let g = cache.get(key);
  if (!g) {
    g = build();
    cache.set(key, g);
  }
  return g;
};
