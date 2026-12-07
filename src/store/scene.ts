import { create } from "zustand";
import type { CameraView, Material, SceneGraph, SceneNode, Transform } from "@/lib/scene/types";
import { newId } from "@/lib/layout-ui/factory";
import { emptyGraph, withDefaults } from "./defaults";
import * as ops from "./ops";

const HISTORY_LIMIT = 100;
const COALESCE_MS = 600;

interface SceneState {
  projectId: string | null;
  title: string;
  graph: SceneGraph;
  selection: string[];
  past: SceneGraph[];
  future: SceneGraph[];
  lastKey: string;
  lastAt: number;
  load: (projectId: string, title: string, graph: SceneGraph | null) => void;
  edit: (fn: (g: SceneGraph) => SceneGraph, key?: string) => void;
  select: (ids: string[], additive?: boolean) => void;
  addNodes: (nodes: SceneNode[]) => void;
  setTransform: (id: string, transform: Transform) => void;
  removeSelected: () => void;
  duplicateSelected: () => void;
  setLayer: (id: string, patch: Partial<{ visible: boolean; locked: boolean }>) => void;
  applyMaterial: (materialId: string) => void;
  updateMaterial: (id: string, params: Partial<Material["params"]>) => void;
  addCameraView: (view: Omit<CameraView, "id" | "sortOrder">) => void;
  removeCameraView: (id: string) => void;
  regenerate: (nodes: SceneNode[], regionIds: string[]) => void;
  restore: (graph: SceneGraph) => void;
  undo: () => void;
  redo: () => void;
}

const prune = (graph: SceneGraph, selection: string[]) => {
  const blocked = ops.lockedOrHidden(graph);
  const existing = new Set(graph.nodes.map((n) => n.id));
  return selection.filter((id) => existing.has(id) && !blocked.has(id));
};

export const useScene = create<SceneState>()((set, get) => ({
  projectId: null,
  title: "",
  graph: emptyGraph(),
  selection: [],
  past: [],
  future: [],
  lastKey: "",
  lastAt: 0,

  load: (projectId, title, graph) =>
    set({
      projectId,
      title,
      graph: graph ? withDefaults(graph) : emptyGraph(),
      selection: [],
      past: [],
      future: [],
      lastKey: "",
    }),

  edit: (fn, key = "") => {
    const s = get();
    const next = fn(s.graph);
    if (next === s.graph) return;
    const now = Date.now();
    const coalesce = key !== "" && key === s.lastKey && now - s.lastAt < COALESCE_MS;
    set({
      graph: next,
      past: coalesce ? s.past : [...s.past, s.graph].slice(-HISTORY_LIMIT),
      future: [],
      selection: prune(next, s.selection),
      lastKey: key,
      lastAt: now,
    });
  },

  select: (ids, additive = false) => {
    const s = get();
    const base = additive ? s.selection : [];
    const merged = additive
      ? ids.reduce((acc, id) => (acc.includes(id) ? acc.filter((x) => x !== id) : [...acc, id]), base)
      : ids;
    set({ selection: prune(s.graph, merged) });
  },

  addNodes: (nodes) => {
    get().edit((g) => ops.addNodes(g, nodes));
    set({ selection: prune(get().graph, nodes.map((n) => n.id)) });
  },

  setTransform: (id, transform) => get().edit((g) => ops.setTransform(g, id, transform)),

  removeSelected: () => {
    const ids = get().selection;
    if (ids.length) get().edit((g) => ops.removeNodes(g, ids));
  },

  duplicateSelected: () => {
    const ids = get().selection;
    if (!ids.length) return;
    let created: string[] = [];
    get().edit((g) => {
      const out = ops.duplicateNodes(g, ids);
      created = out.ids;
      return out.graph;
    });
    set({ selection: prune(get().graph, created) });
  },

  setLayer: (id, patch) => get().edit((g) => ops.setLayer(g, id, patch)),

  applyMaterial: (materialId) => {
    const ids = get().selection;
    if (ids.length) get().edit((g) => ops.applyMaterial(g, ids, materialId));
  },

  updateMaterial: (id, params) => get().edit((g) => ops.updateMaterial(g, id, params), `mat:${id}`),

  addCameraView: (view) =>
    get().edit((g) => ({
      ...g,
      cameraViews: [...g.cameraViews, { ...view, id: newId(), sortOrder: g.cameraViews.length }],
    })),

  removeCameraView: (id) =>
    get().edit((g) => ({ ...g, cameraViews: g.cameraViews.filter((v) => v.id !== id) })),

  regenerate: (nodes, regionIds) => {
    let created: string[] = [];
    get().edit((g) => {
      const out = ops.regenerateRegion(g, regionIds, nodes);
      created = out.ids;
      return out.graph;
    });
    set({ selection: prune(get().graph, created) });
  },

  restore: (graph) => get().edit(() => withDefaults(graph)),

  undo: () => {
    const s = get();
    const prev = s.past[s.past.length - 1];
    if (!prev) return;
    set({
      graph: prev,
      past: s.past.slice(0, -1),
      future: [s.graph, ...s.future],
      selection: prune(prev, s.selection),
      lastKey: "",
    });
  },

  redo: () => {
    const s = get();
    const next = s.future[0];
    if (!next) return;
    set({
      graph: next,
      past: [...s.past, s.graph],
      future: s.future.slice(1),
      selection: prune(next, s.selection),
      lastKey: "",
    });
  },
}));

if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  Object.assign(window, { __scene: useScene });
}
