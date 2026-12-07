"use client";

import { useMemo, useState } from "react";
import { z } from "zod";
import type { Material, MaterialParams } from "@/lib/scene/types";
import { swatchUrl } from "@/lib/materials/textures";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";
import { bridge } from "./viewport/bridge";

type Format = "glb" | "obj" | "fbx";
const FORMATS: [Format, string][] = [
  ["glb", "glTF"],
  ["obj", "OBJ"],
  ["fbx", "FBX"],
];
const SLIDERS: [keyof MaterialParams, string, number, number, number][] = [
  ["roughness", "Roughness", 0, 1, 0.01],
  ["metalness", "Metalness", 0, 1, 0.01],
  ["normalStrength", "Normal strength", 0, 3, 0.05],
  ["tiling", "Tiling", 0.1, 8, 0.1],
  ["opacity", "Opacity", 0, 1, 0.01],
];
const SWATCH_ORDER = ["mat-brick", "mat-timber", "mat-glass", "mat-concrete", "mat-stone", "mat-plaster", "mat-metal"];

function Swatch({ material, active, onPick }: { material: Material; active: boolean; onPick: () => void }) {
  const url = useMemo(() => swatchUrl(material), [material.category]);
  return (
    <button
      onClick={onPick}
      aria-label={material.name}
      aria-pressed={active}
      data-testid={`swatch-${material.category}`}
      className={`flex h-16 flex-col justify-end gap-2 rounded border p-2 text-left text-xs ${active ? "border-amber-500" : "border-zinc-700"}`}
      style={{
        backgroundColor: material.params.color,
        backgroundImage: url ? `url(${url})` : undefined,
        backgroundBlendMode: "multiply",
        backgroundSize: "32px 32px",
      }}
    >
      <span className="w-fit rounded bg-zinc-950/70 px-2 text-zinc-100">{material.name}</span>
    </button>
  );
}

export function MaterialsPanel({ projectId, title }: { projectId: string; title: string }) {
  const materials = useScene((s) => s.graph.materials);
  const views = useScene((s) => s.graph.cameraViews);
  const selectedMaterial = useScene((s) => {
    const first = s.graph.nodes.find((n) => n.id === s.selection[0]);
    return first?.materialId;
  });
  const activeId = useUi((s) => s.activeMaterialId);
  const setUi = useUi((s) => s.set);
  const scene = useScene();
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<Format | null>(null);

  const currentId = selectedMaterial ?? activeId;
  const current = materials.find((m) => m.id === currentId);
  const ordered = SWATCH_ORDER.map((id) => materials.find((m) => m.id === id)).filter((m): m is Material => !!m);

  const exportAs = async (format: Format) => {
    setExporting(format);
    setError("");
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ graph: useScene.getState().graph, format }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(z.string().safeParse(body?.error).data ?? `Export failed (${res.status})`);
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title || projectId}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  };

  const saveView = () => {
    const pose = bridge.getPose?.();
    if (pose) scene.addCameraView({ name: `View ${views.length + 1}`, ...pose });
  };

  return (
    <aside className="flex w-80 flex-col overflow-y-auto border-l border-zinc-800 bg-zinc-900" data-testid="materials-panel">
      <section className="section">
        <h2 className="panel-title">Materials</h2>
        <div className="grid grid-cols-2 gap-2">
          {ordered.map((m) => (
            <Swatch
              key={m.id}
              material={m}
              active={m.id === currentId}
              onPick={() => {
                setUi({ activeMaterialId: m.id });
                scene.applyMaterial(m.id);
              }}
            />
          ))}
        </div>
        {current && (
          <div className="flex flex-col gap-2" data-testid="material-params">
            <label className="flex items-center justify-between gap-2 text-xs">
              Colour
              <input
                type="color"
                className="h-8 w-16 rounded border border-zinc-700 bg-zinc-900"
                aria-label="Colour"
                value={current.params.color}
                onChange={(e) => scene.updateMaterial(current.id, { color: e.target.value })}
              />
            </label>
            {SLIDERS.map(([key, label, min, max, step]) => (
              <label key={key} className="flex items-center gap-2 text-xs">
                <span className="w-32">{label}</span>
                <input
                  type="range"
                  className="flex-1 accent-amber-500"
                  aria-label={label}
                  min={min}
                  max={max}
                  step={step}
                  value={current.params[key] as number}
                  onChange={(e) => scene.updateMaterial(current.id, { [key]: Number(e.target.value) })}
                />
                <span className="w-8 text-right text-zinc-400">{(current.params[key] as number).toFixed(2)}</span>
              </label>
            ))}
          </div>
        )}
      </section>
      <section className="section">
        <h2 className="panel-title">Camera views</h2>
        <button className="btn" onClick={saveView}>
          Save current view
        </button>
        <ul className="flex flex-col gap-2">
          {views.map((v) => (
            <li key={v.id} className="flex items-center gap-2">
              <span className="flex-1 truncate">{v.name}</span>
              <button className="btn" onClick={() => bridge.flyTo?.(v)}>
                Go
              </button>
              <button className="btn" onClick={() => scene.removeCameraView(v.id)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="section">
        <h2 className="panel-title">Export</h2>
        <div className="grid grid-cols-3 gap-2">
          {FORMATS.map(([format, label]) => (
            <button key={format} className="btn" disabled={exporting !== null} onClick={() => exportAs(format)}>
              {exporting === format ? "..." : label}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        )}
      </section>
    </aside>
  );
}
