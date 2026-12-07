import { beforeEach, describe, expect, it } from "vitest";
import { createNode } from "@/lib/layout-ui/factory";
import { useScene } from "./scene";

const s = () => useScene.getState();

beforeEach(() => s().load("p1", "Test", null));

describe("scene store", () => {
  it("default layers and materials exist", () => {
    expect(s().graph.layers.map((l) => l.id)).toContain("layer-furniture");
    expect(s().graph.materials.map((m) => m.id)).toContain("mat-brick");
  });

  it("undo and redo restore graphs", () => {
    const wall = createNode("wall");
    s().addNodes([wall]);
    expect(s().graph.nodes).toHaveLength(1);
    s().undo();
    expect(s().graph.nodes).toHaveLength(0);
    s().redo();
    expect(s().graph.nodes).toHaveLength(1);
  });

  it("move is undoable", () => {
    const wall = createNode("wall");
    s().addNodes([wall]);
    s().setTransform(wall.id, { ...wall.transform, position: [5, 1, 5] });
    expect(s().graph.nodes[0].transform.position).toEqual([5, 1, 5]);
    s().undo();
    expect(s().graph.nodes[0].transform.position).toEqual(wall.transform.position);
  });

  it("hidden and locked layers drop selection and block select", () => {
    const sofa = createNode("furniture");
    const wall = createNode("wall");
    s().addNodes([sofa, wall]);
    s().select([sofa.id, wall.id]);
    s().setLayer("layer-furniture", { visible: false });
    expect(s().selection).toEqual([wall.id]);
    s().setLayer("layer-walls", { locked: true });
    expect(s().selection).toEqual([]);
    s().select([wall.id]);
    expect(s().selection).toEqual([]);
    expect(s().graph.nodes).toHaveLength(2);
  });

  it("apply material sets selection only", () => {
    const a = createNode("wall");
    const b = createNode("wall");
    s().addNodes([a, b]);
    s().select([a.id]);
    s().applyMaterial("mat-brick");
    const byId = new Map(s().graph.nodes.map((n) => [n.id, n]));
    expect(byId.get(a.id)?.materialId).toBe("mat-brick");
    expect(byId.get(b.id)?.materialId).not.toBe("mat-brick");
  });

  it("material slider drags coalesce into one undo", () => {
    s().updateMaterial("mat-brick", { roughness: 0.5 });
    s().updateMaterial("mat-brick", { roughness: 0.4 });
    s().updateMaterial("mat-brick", { roughness: 0.3 });
    expect(s().past).toHaveLength(1);
    s().undo();
    expect(s().graph.materials.find((m) => m.id === "mat-brick")?.params.roughness).toBe(0.85);
  });

  it("duplicate and delete selected", () => {
    const wall = createNode("wall");
    s().addNodes([wall]);
    s().duplicateSelected();
    expect(s().graph.nodes).toHaveLength(2);
    expect(s().selection).toHaveLength(1);
    expect(s().selection[0]).not.toBe(wall.id);
    s().removeSelected();
    expect(s().graph.nodes).toHaveLength(1);
  });

  it("regenerate region replaces only region nodes and keeps manual edits", () => {
    const roomWall = createNode("wall", 0, 0, { source: "ai" });
    const otherWall = createNode("wall", 10, 10, { source: "ai" });
    const manual = createNode("furniture", 20, 20);
    s().addNodes([roomWall, otherWall, manual]);
    s().setTransform(otherWall.id, { ...otherWall.transform, position: [11, 1.4, 11] });
    const replacement = createNode("floor", 0, 0, { source: "ai", id: roomWall.id });
    s().regenerate([replacement], [roomWall.id]);
    const nodes = s().graph.nodes;
    expect(nodes.find((n) => n.type === "floor")).toBeTruthy();
    expect(nodes.some((n) => n.id === roomWall.id && n.type === "wall")).toBe(false);
    expect(nodes.find((n) => n.id === otherWall.id)?.transform.position).toEqual([11, 1.4, 11]);
    expect(nodes.find((n) => n.id === manual.id)).toBeTruthy();
    expect(nodes).toHaveLength(3);
  });

  it("regenerated ids never collide with kept nodes", () => {
    const kept = createNode("wall");
    const region = createNode("wall");
    s().addNodes([kept, region]);
    s().regenerate([createNode("wall", 1, 1, { id: kept.id })], [region.id]);
    const ids = s().graph.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
