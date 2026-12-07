import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { validateBytes } from "gltf-validator";
import { solveLayout } from "@/lib/ai/solver";
import { buildThreeScene } from "@/lib/export/build";
import { exportGraph } from "@/lib/export";
import { graphFrom, threeBhkSpec } from "./fixtures";

const graph = graphFrom(solveLayout(threeBhkSpec, { idPrefix: "e" }).nodes);
const meshCount = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) n += 1;
  });
  return n;
};
const expectedMeshes = buildThreeScene(graph).children.length;

describe("scene builder", () => {
  it("builds one mesh per node and skips hidden layers", () => {
    expect(expectedMeshes).toBe(graph.nodes.length);
    const hidden = { ...graph, layers: graph.layers.map((l) => (l.id === "layer-roof" ? { ...l, visible: false } : l)) };
    expect(buildThreeScene(hidden).children.length).toBe(graph.nodes.filter((n) => n.type !== "roof").length);
  });

  it("applies material params", () => {
    const scene = buildThreeScene(graph);
    const mesh = scene.children.find((c) => (c as THREE.Mesh).material && ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).name === "mat-glass") as THREE.Mesh;
    const material = mesh.material as THREE.MeshStandardMaterial;
    expect(material.opacity).toBeCloseTo(0.4);
    expect(material.transparent).toBe(true);
  });

  it("places floors with top at y 0 and roofs above wall height", () => {
    const scene = buildThreeScene(graph);
    const box = (type: string) => {
      const node = graph.nodes.find((n) => n.type === type)!;
      return new THREE.Box3().setFromObject(scene.getObjectByName(node.id)!);
    };
    expect(box("floor").max.y).toBeCloseTo(0);
    expect(box("floor").min.y).toBeCloseTo(-0.1);
    expect(box("roof").min.y).toBeCloseTo(3);
  });
});

describe("GLB export", () => {
  it("produces a glTF-validator clean GLB that re-imports with equal mesh count", async () => {
    const bytes = await exportGraph(graph, "glb");
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("glTF");
    const report = await validateBytes(bytes);
    expect(report.issues.numErrors).toBe(0);
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) =>
      new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "", resolve, reject),
    );
    expect(meshCount(gltf.scene)).toBe(expectedMeshes);
  });
});

describe("OBJ export", () => {
  it("re-imports with equal mesh count", async () => {
    const bytes = await exportGraph(graph, "obj");
    const root = new OBJLoader().parse(new TextDecoder().decode(bytes));
    expect(meshCount(root)).toBe(expectedMeshes);
  });
});

describe("FBX export", () => {
  it("writes ASCII FBX 7.4 that FBXLoader re-imports with equal mesh count and colours", async () => {
    const bytes = await exportGraph(graph, "fbx");
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith("; FBX 7.4.0 project file")).toBe(true);
    const root = new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "");
    expect(meshCount(root)).toBe(expectedMeshes);
    const brick = graph.materials.find((m) => m.id === "mat-brick")!;
    let found = false;
    root.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshPhongMaterial | undefined;
      if (mat?.name === "mat-brick") {
        found = true;
        expect(mat.color.getHexString()).toBe(new THREE.Color(brick.params.color).getHexString());
      }
    });
    expect(found).toBe(true);
  });
});

describe("empty graph", () => {
  it("exports without throwing", async () => {
    const empty = graphFrom([]);
    expect((await exportGraph(empty, "glb")).length).toBeGreaterThan(0);
    expect((await exportGraph(empty, "obj")).length).toBeGreaterThanOrEqual(0);
    expect((await exportGraph(empty, "fbx")).length).toBeGreaterThan(0);
  });
});

