import { describe, expect, it } from "vitest";
import { createNode, metresPerPixel, wallFromPoints } from "./factory";
import { doorBoxes, resolveCollision, wallBoxes } from "./collision";

describe("layout-ui", () => {
  it("wall from points has right length and centre", () => {
    const w = wallFromPoints([0, 0], [3, 4]);
    expect(w.params.length).toBeCloseTo(5);
    expect(w.transform.position[0]).toBeCloseTo(1.5);
    expect(w.transform.position[2]).toBeCloseTo(2);
  });

  it("calibration gives metres per pixel", () => {
    expect(metresPerPixel([0, 0], [100, 0], 5)).toBeCloseTo(0.05);
    expect(metresPerPixel([0, 0], [0, 0], 5)).toBe(0);
  });

  it("player cannot pass a wall at any yaw", () => {
    for (const yaw of [0, 0.7, 2.1]) {
      const w = createNode("wall", 0, 0);
      w.transform.rotation = [0, yaw, 0];
      const walls = wallBoxes([w]);
      const nx = -Math.sin(yaw);
      const nz = -Math.cos(yaw);
      const [x, z] = resolveCollision(nx * 0.05, nz * 0.05, walls, [], 0.3);
      const side = (x * nx + z * nz) ;
      expect(side).toBeGreaterThanOrEqual(0.1 + 0.3 - 1e-6);
    }
  });

  it("player can pass through a door opening", () => {
    const w = createNode("wall", 0, 0);
    const d = createNode("door", 0, 0);
    const [x, z] = resolveCollision(0, 0, wallBoxes([w]), doorBoxes([d], 0.3), 0.3);
    expect([x, z]).toEqual([0, 0]);
  });
});
