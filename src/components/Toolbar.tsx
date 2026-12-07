"use client";

import type { NodeType } from "@/lib/scene/types";
import { createNode, snap } from "@/lib/layout-ui/factory";
import { useScene } from "@/store/scene";
import { useUi, type GizmoMode } from "@/store/ui";
import { bridge } from "./viewport/bridge";

const ADD: NodeType[] = ["wall", "floor", "roof", "door", "window", "stair", "furniture", "group"];
const GIZMOS: [GizmoMode, string][] = [
  ["translate", "Move"],
  ["rotate", "Rotate"],
  ["scale", "Scale"],
];

export function Toolbar() {
  const ui = useUi();
  const scene = useScene();

  const add = (type: NodeType) => {
    const target = bridge.getPose?.().target ?? [0, 0, 0];
    scene.addNodes([createNode(type, snap(target[0], 0.5), snap(target[2], 0.5))]);
    ui.set({ tool: "select" });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className={`btn ${ui.tool === "select" ? "btn-active" : ""}`} onClick={() => ui.set({ tool: "select" })}>
        Select
      </button>
      <button className={`btn ${ui.tool === "wall" ? "btn-active" : ""}`} onClick={() => ui.set({ tool: "wall" })}>
        Draw wall
      </button>
      <select
        className="field w-24"
        aria-label="Add element"
        value=""
        onChange={(e) => e.target.value && add(e.target.value as NodeType)}
      >
        <option value="">Add...</option>
        {ADD.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      {GIZMOS.map(([mode, label]) => (
        <button key={mode} className={`btn ${ui.gizmo === mode ? "btn-active" : ""}`} onClick={() => ui.set({ gizmo: mode })}>
          {label}
        </button>
      ))}
      <button className={`btn ${ui.snap ? "btn-active" : ""}`} onClick={() => ui.set({ snap: !ui.snap })}>
        Snap
      </button>
      <button className="btn" disabled={!scene.selection.length} onClick={scene.duplicateSelected}>
        Duplicate
      </button>
      <button className="btn" disabled={!scene.selection.length} onClick={scene.removeSelected}>
        Delete
      </button>
      <button className="btn" disabled={!scene.past.length} onClick={scene.undo}>
        Undo
      </button>
      <button className="btn" disabled={!scene.future.length} onClick={scene.redo}>
        Redo
      </button>
    </div>
  );
}
