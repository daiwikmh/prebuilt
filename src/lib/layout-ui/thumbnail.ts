import type { SceneGraph } from "@/lib/scene/types";

export const planThumbnail = (graph: SceneGraph): string => {
  const segs: [number, number, number, number][] = [];
  for (const n of graph.nodes) {
    if (n.type !== "wall") continue;
    const len = Number(n.params.length ?? 0);
    const yaw = n.transform.rotation[1];
    const [x, , z] = n.transform.position;
    const dx = (Math.cos(yaw) * len) / 2;
    const dz = (-Math.sin(yaw) * len) / 2;
    segs.push([x - dx, z - dz, x + dx, z + dz]);
  }
  if (!segs.length) return "";
  const xs = segs.flatMap((s) => [s[0], s[2]]);
  const zs = segs.flatMap((s) => [s[1], s[3]]);
  const minX = Math.min(...xs);
  const minZ = Math.min(...zs);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...zs) - minZ, 1);
  const k = 160 / span;
  const lines = segs
    .map((s) => `<line x1="${(s[0] - minX) * k + 20}" y1="${(s[1] - minZ) * k + 20}" x2="${(s[2] - minX) * k + 20}" y2="${(s[3] - minZ) * k + 20}"/>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#1c2128"/><g stroke="#e6edf3" stroke-width="3" stroke-linecap="round">${lines}</g></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
