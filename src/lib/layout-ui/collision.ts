import type { SceneNode } from "@/lib/scene/types";

export interface Box {
  cx: number;
  cz: number;
  cos: number;
  sin: number;
  hl: number;
  ht: number;
}

const num = (v: number | string | undefined, fallback: number) =>
  typeof v === "number" ? v : fallback;

export const toBox = (node: SceneNode, lengthKey: string, thicknessKey: string): Box => {
  const yaw = node.transform.rotation[1];
  return {
    cx: node.transform.position[0],
    cz: node.transform.position[2],
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
    hl: (num(node.params[lengthKey], 1) * node.transform.scale[0]) / 2,
    ht: (num(node.params[thicknessKey], 0.2) * node.transform.scale[2]) / 2,
  };
};

const local = (b: Box, x: number, z: number): [number, number] => {
  const dx = x - b.cx;
  const dz = z - b.cz;
  return [dx * b.cos - dz * b.sin, dx * b.sin + dz * b.cos];
};

const inside = (b: Box, x: number, z: number) => {
  const [lx, lz] = local(b, x, z);
  return Math.abs(lx) <= b.hl && Math.abs(lz) <= b.ht;
};

export const wallBoxes = (nodes: SceneNode[]) =>
  nodes.filter((n) => n.type === "wall").map((n) => toBox(n, "length", "thickness"));

export const doorBoxes = (nodes: SceneNode[], radius: number) =>
  nodes
    .filter((n) => n.type === "door")
    .map((n) => {
      const b = toBox(n, "width", "thickness");
      return { ...b, hl: Math.max(b.hl - radius, 0.05), ht: 0.6 };
    });

export const resolveCollision = (
  x: number,
  z: number,
  walls: Box[],
  doors: Box[],
  radius: number,
): [number, number] => {
  for (let pass = 0; pass < 3; pass++) {
    for (const w of walls) {
      if (doors.some((d) => inside(d, x, z))) continue;
      const [lx, lz] = local(w, x, z);
      const nx = Math.max(-w.hl, Math.min(w.hl, lx));
      const nz = Math.max(-w.ht, Math.min(w.ht, lz));
      let dx = lx - nx;
      let dz = lz - nz;
      let dist = Math.hypot(dx, dz);
      if (dist >= radius) continue;
      let tx = lx;
      let tz = lz;
      if (dist === 0) {
        const px = w.hl - Math.abs(lx);
        const pz = w.ht - Math.abs(lz);
        if (px < pz) {
          dx = Math.sign(lx) || 1;
          dz = 0;
          tx = (w.hl + radius) * dx;
        } else {
          dz = Math.sign(lz) || 1;
          dx = 0;
          tz = (w.ht + radius) * dz;
        }
      } else {
        tx = nx + (dx / dist) * radius;
        tz = nz + (dz / dist) * radius;
        dist = radius;
      }
      x = w.cx + tx * w.cos + tz * w.sin;
      z = w.cz - tx * w.sin + tz * w.cos;
    }
  }
  return [x, z];
};
