"use client";

import { useEffect, useState } from "react";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";
import { bridge } from "./viewport/bridge";

export function StatusBar() {
  const selected = useScene((s) => s.selection.length);
  const nodes = useScene((s) => s.graph.nodes.length);
  const saveStatus = useUi((s) => s.saveStatus);
  const [perf, setPerf] = useState({ fps: 0, triangles: 0 });

  useEffect(() => {
    const id = setInterval(() => setPerf({ fps: bridge.fps, triangles: bridge.triangles }), 500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex h-8 items-center gap-4 border-t border-zinc-800 bg-zinc-900 px-4 text-xs text-zinc-400" data-testid="status-bar">
      <span data-testid="selection-count">{selected} selected</span>
      <span>{nodes} nodes</span>
      <span>{perf.triangles.toLocaleString()} tris</span>
      <span data-testid="fps">{perf.fps} FPS</span>
      <span className="ml-auto">{saveStatus}</span>
    </div>
  );
}
