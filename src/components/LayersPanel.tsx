"use client";

import { useMemo } from "react";
import type { SceneNode } from "@/lib/scene/types";
import { useScene } from "@/store/scene";

const OUTLINER_LIMIT = 200;

function Row({ node, depth, kids }: { node: SceneNode; depth: number; kids: Map<string, SceneNode[]> }) {
  const selected = useScene((s) => s.selection.includes(node.id));
  const select = useScene((s) => s.select);
  return (
    <>
      <button
        className={`flex h-8 items-center gap-2 truncate rounded px-2 text-left text-xs hover:bg-zinc-800 ${selected ? "bg-amber-500/20 text-amber-300" : ""}`}
        style={{ paddingLeft: 8 + depth * 16 }}
        onClick={(e) => select([node.id], e.shiftKey || e.metaKey || e.ctrlKey)}
      >
        <span>{node.type}</span>
        <span className="text-zinc-500">{node.id.slice(0, 6)}</span>
        <span className="ml-auto text-zinc-500">{node.source}</span>
      </button>
      {kids.get(node.id)?.map((k) => (
        <Row key={k.id} node={k} depth={depth + 1} kids={kids} />
      ))}
    </>
  );
}

export function LayersPanel() {
  const layers = useScene((s) => s.graph.layers);
  const nodes = useScene((s) => s.graph.nodes);
  const setLayer = useScene((s) => s.setLayer);

  const { roots, kids, counts } = useMemo(() => {
    const ids = new Set(nodes.map((n) => n.id));
    const map = new Map<string, SceneNode[]>();
    const top: SceneNode[] = [];
    const count = new Map<string, number>();
    for (const n of nodes) {
      count.set(n.layerId, (count.get(n.layerId) ?? 0) + 1);
      if (n.parentId && ids.has(n.parentId)) map.set(n.parentId, [...(map.get(n.parentId) ?? []), n]);
      else top.push(n);
    }
    return { roots: top, kids: map, counts: count };
  }, [nodes]);

  return (
    <>
      <section className="section">
        <h2 className="panel-title">Scene Layers</h2>
        <ul className="flex flex-col gap-2">
          {[...layers]
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((l) => (
              <li key={l.id} className="flex items-center gap-2" data-testid={`layer-${l.id}`}>
                <span className={`flex-1 truncate ${l.visible ? "" : "text-zinc-600 line-through"}`}>{l.name}</span>
                <span className="text-xs text-zinc-500">{counts.get(l.id) ?? 0}</span>
                <button
                  className={`btn w-16 ${l.visible ? "" : "btn-active"}`}
                  aria-label={`${l.visible ? "Hide" : "Show"} ${l.name}`}
                  onClick={() => setLayer(l.id, { visible: !l.visible })}
                >
                  {l.visible ? "Hide" : "Show"}
                </button>
                <button
                  className={`btn w-16 ${l.locked ? "btn-active" : ""}`}
                  aria-label={`${l.locked ? "Unlock" : "Lock"} ${l.name}`}
                  onClick={() => setLayer(l.id, { locked: !l.locked })}
                >
                  {l.locked ? "Unlock" : "Lock"}
                </button>
              </li>
            ))}
        </ul>
      </section>
      <section className="section">
        <h2 className="panel-title">Outliner</h2>
        <div className="flex max-h-64 flex-col overflow-y-auto" data-testid="outliner">
          {roots.slice(0, OUTLINER_LIMIT).map((n) => (
            <Row key={n.id} node={n} depth={0} kids={kids} />
          ))}
          {roots.length > OUTLINER_LIMIT && (
            <p className="p-2 text-xs text-zinc-500">+{roots.length - OUTLINER_LIMIT} more</p>
          )}
          {!roots.length && <p className="text-xs text-zinc-500">Empty scene</p>}
        </div>
      </section>
    </>
  );
}
