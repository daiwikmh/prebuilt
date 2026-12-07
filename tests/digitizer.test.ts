import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  calibrateScale,
  extrudePlan,
  planVectorSchema,
  validateUpload,
  type PlanVector,
} from "@/lib/digitizer";
import { sceneNodeSchema } from "@/lib/scene/schema";

const vector: PlanVector = planVectorSchema.parse({
  unit: "m",
  scaleMetresPerPx: 0.05,
  image: { width: 800, height: 600 },
  walls: [
    { x1: 0, y1: 0, x2: 5, y2: 0, thickness: 0.2 },
    { x1: 5, y1: 0, x2: 5, y2: 4, thickness: 0.2 },
  ],
  openings: [
    { kind: "door", x: 2.5, y: 0, width: 0.9, angle: 0, thickness: 0.2 },
    { kind: "window", x: 5, y: 2, width: 1.2, angle: 90, thickness: 0.2 },
  ],
  rooms: [{ polygon: [[0, 0], [5, 0], [5, 4], [0, 4]], area: 20 }],
});

describe("calibrateScale", () => {
  it("TC-09 maps a marked 5 m dimension to metres per pixel", () => {
    const scale = calibrateScale({ x1: 100, y1: 100, x2: 200, y2: 100, metres: 5 });
    expect(scale).toBeCloseTo(0.05);
    const wallPx = 140;
    expect(wallPx * scale).toBeCloseTo(7, 6);
  });

  it("handles diagonal marks and rejects zero length", () => {
    expect(calibrateScale({ x1: 0, y1: 0, x2: 30, y2: 40, metres: 5 })).toBeCloseTo(0.1);
    expect(() => calibrateScale({ x1: 3, y1: 3, x2: 3, y2: 3, metres: 5 })).toThrow();
  });
});

describe("extrudePlan", () => {
  const nodes = extrudePlan(vector, { idPrefix: "p" });

  it("extrudes walls to 3 m with source plan and matching lengths", () => {
    const walls = nodes.filter((n) => n.type === "wall" && n.id.includes("wall"));
    expect(walls).toHaveLength(2);
    expect(walls[0].params.height).toBe(3);
    expect(walls[0].params.length).toBeCloseTo(5);
    expect(walls[1].params.length).toBeCloseTo(4);
    expect(walls[0].transform.position).toEqual([2.5, 1.5, 0]);
    expect(walls[1].transform.rotation[1]).toBeCloseTo(-Math.PI / 2);
    expect(nodes.every((n) => n.source === "plan")).toBe(true);
  });

  it("honours a custom height", () => {
    const tall = extrudePlan(vector, { height: 4, idPrefix: "q" });
    expect(tall.find((n) => n.type === "wall")!.params.height).toBe(4);
  });

  it("creates floors from room polygons and door and window nodes", () => {
    expect(nodes.filter((n) => n.type === "floor")).toHaveLength(1);
    expect(nodes.filter((n) => n.type === "door")).toHaveLength(1);
    expect(nodes.filter((n) => n.type === "window")).toHaveLength(1);
    expect(nodes.find((n) => n.type === "floor")!.geometry!.polygon).toHaveLength(4);
  });

  it("emits schema-valid nodes with unique ids", () => {
    for (const n of nodes) expect(sceneNodeSchema.safeParse(n).success).toBe(true);
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
  });
});

describe("validateUpload", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]);
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
  const exe = new Uint8Array([0x4d, 0x5a, 0, 0]);

  it("accepts png and pdf", () => {
    expect(validateUpload("plan.png", "image/png", png)).toBeNull();
    expect(validateUpload("plan.PDF", "application/pdf", pdf)).toBeNull();
  });

  it("TC-08 rejects an exe with a clear message", () => {
    expect(validateUpload("setup.exe", "application/x-msdownload", exe)).toMatch(/Unsupported file type/);
  });

  it("rejects disguised files, mismatched mime and oversize", () => {
    expect(validateUpload("evil.png", "image/png", exe)).toMatch(/not a valid PNG/);
    expect(validateUpload("a.png", "image/jpeg", png)).toMatch(/does not match/);
    expect(validateUpload("a.png", "image/png", new Uint8Array(MAX_UPLOAD_BYTES + 1))).toMatch(/limit/);
    expect(validateUpload("a.png", "image/png", new Uint8Array(0))).toMatch(/empty/);
  });
});
