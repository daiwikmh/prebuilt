import { describe, expect, it } from "vitest";
import { solveLayout } from "@/lib/ai/solver";
import { sceneSpecSchema } from "@/lib/ai/spec";
import type { SceneNode } from "@/lib/scene/types";
import { threeBhkSpec } from "./fixtures";

const count = (nodes: SceneNode[], type: string) => nodes.filter((n) => n.type === type).length;

describe("solveLayout", () => {
  const { nodes, assumptions } = solveLayout(threeBhkSpec, { idPrefix: "t" });

  it("accepts the fixture under the schema", () => {
    expect(sceneSpecSchema.safeParse(threeBhkSpec).success).toBe(true);
  });

  it("emits one floor per room and a roof for every enclosed room", () => {
    expect(count(nodes, "floor")).toBe(7);
    expect(count(nodes, "roof")).toBe(6);
  });

  it("emits walls and openings with ai source and known layers", () => {
    expect(count(nodes, "wall")).toBeGreaterThan(8);
    expect(count(nodes, "door")).toBeGreaterThanOrEqual(6);
    expect(count(nodes, "window")).toBeGreaterThanOrEqual(1);
    const layers = new Set(["layer-walls", "layer-floors", "layer-roof", "layer-openings"]);
    for (const n of nodes) {
      expect(n.source).toBe("ai");
      expect(layers.has(n.layerId)).toBe(true);
    }
  });

  it("uses unique ids and wall params in metres", () => {
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
    for (const wall of nodes.filter((n) => n.type === "wall")) {
      expect(Number(wall.params.length)).toBeGreaterThan(0);
      expect(wall.params.height).toBeGreaterThan(0);
      expect(wall.params.thickness).toBeGreaterThan(0);
    }
  });

  it("keeps floor areas equal to requested areas", () => {
    const areas = nodes
      .filter((n) => n.type === "floor")
      .map((n) => {
        const p = n.geometry!.polygon!;
        return Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[1][1]));
      })
      .sort((a, b) => a - b);
    const wanted = [4, 10, 12, 12, 14, 20, 28];
    areas.forEach((a, i) => expect(a).toBeCloseTo(wanted[i], 3));
  });

  it("references the brick material and records attached bath", () => {
    expect(nodes.some((n) => n.materialId === "mat-brick")).toBe(true);
    expect(assumptions.some((a) => a.includes("next to bed1"))).toBe(true);
  });

  it("is deterministic", () => {
    expect(solveLayout(threeBhkSpec, { idPrefix: "t" }).nodes).toEqual(nodes);
  });

  it("fits a region footprint and returns only nodes inside it", () => {
    const spec = sceneSpecSchema.parse({
      building: { floors: 1, style: "modern", unit: "m" },
      rooms: [{ id: "bed", type: "bedroom", area: 20 }],
    });
    const result = solveLayout(spec, { footprint: { x: 10, z: 20, width: 5, depth: 4 } });
    const floor = result.nodes.find((n) => n.type === "floor")!;
    const xs = floor.geometry!.polygon!.map((p) => p[0]);
    const zs = floor.geometry!.polygon!.map((p) => p[1]);
    expect(Math.min(...xs)).toBeCloseTo(10);
    expect(Math.max(...xs)).toBeCloseTo(15);
    expect(Math.min(...zs)).toBeCloseTo(20);
    expect(Math.max(...zs)).toBeCloseTo(24);
  });

  it("notes unknown materials and extra floors", () => {
    const spec = sceneSpecSchema.parse({
      building: { floors: 2, style: "x", unit: "m" },
      rooms: [{ id: "a", type: "living", area: 20 }],
      materials: { exterior_wall: "unobtainium" },
    });
    const result = solveLayout(spec);
    expect(result.assumptions.some((a) => a.includes("unobtainium"))).toBe(true);
    expect(result.assumptions.some((a) => a.includes("ground floor"))).toBe(true);
  });
});
