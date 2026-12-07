"use client";

import { useRef, useState, type DragEvent, type MouseEvent } from "react";
import { z } from "zod";
import { sceneNodeSchema } from "@/lib/scene/schema";
import { ACCEPTED_PLAN, metresPerPixel } from "@/lib/layout-ui/factory";
import { useScene } from "@/store/scene";
import { bridge } from "./viewport/bridge";
import { LayersPanel } from "./LayersPanel";

const frameNodes = (nodes: z.infer<typeof sceneNodeSchema>[]) => {
  if (!nodes.length || !bridge.flyTo) return;
  const xs = nodes.map((n) => n.transform.position[0]);
  const zs = nodes.map((n) => n.transform.position[2]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const top = Math.max(...nodes.map((n) => n.transform.position[1]));
  const r = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), top * 1.6, 6);
  bridge.flyTo({ position: [cx + r * 0.9, r * 0.7 + top / 2, cz + r * 0.9], target: [cx, top / 3, cz], fov: 50 });
};

const generated = z.object({
  nodes: z.array(sceneNodeSchema),
  assumptions: z.array(z.string()).optional().default([]),
});
const digitized = z.object({ nodes: z.array(sceneNodeSchema), scaleMetresPerPx: z.number() });

const failure = async (res: Response) => {
  const body = await res.json().catch(() => null);
  return typeof body?.error === "string" ? body.error : `Request failed (${res.status})`;
};

type Pt = [number, number];

export function DesignPanel({ projectId }: { projectId: string }) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [assumptions, setAssumptions] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [size, setSize] = useState<Pt>([0, 0]);
  const [points, setPoints] = useState<Pt[]>([]);
  const [metres, setMetres] = useState("");
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const selection = useScene((s) => s.selection);

  const scale = points.length === 2 ? metresPerPixel(points[0], points[1], Number(metres)) : 0;

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  };

  const generate = (region: boolean) =>
    run(async () => {
      const { graph, selection: sel } = useScene.getState();
      const regionIds = region ? sel : graph.nodes.filter((n) => n.source === "ai").map((n) => n.id);
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt,
          projectId,
          existing: graph,
          ...(region ? { regionNodeIds: regionIds } : {}),
        }),
      });
      if (!res.ok) throw new Error(await failure(res));
      const parsed = generated.safeParse(await res.json());
      if (!parsed.success) throw new Error("Generator returned an invalid scene; nothing was changed");
      setAssumptions(parsed.data.assumptions);
      useScene.getState().regenerate(parsed.data.nodes, regionIds);
      if (!region) useScene.setState({ selection: [] });
      frameNodes(parsed.data.nodes);
    });

  const accept = (f: File | undefined) => {
    setError("");
    if (!f) return;
    if (!ACCEPTED_PLAN.test(f.name)) {
      setError("Unsupported file type. Use PNG, JPG or PDF.");
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPoints([]);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : "");
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    accept(e.dataTransfer.files[0]);
  };

  const onImageClick = (e: MouseEvent<HTMLImageElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const p: Pt = [
      ((e.clientX - r.left) / r.width) * size[0],
      ((e.clientY - r.top) / r.height) * size[1],
    ];
    setPoints((prev) => (prev.length >= 2 ? [p] : [...prev, p]));
  };

  const digitize = () =>
    run(async () => {
      if (!file) return;
      const form = new FormData();
      form.append("file", file);
      if (scale > 0) {
        form.append(
          "knownDimension",
          JSON.stringify({ x1: points[0][0], y1: points[0][1], x2: points[1][0], y2: points[1][1], metres: Number(metres) }),
        );
      }
      const res = await fetch("/api/digitize", { method: "POST", body: form });
      if (!res.ok) throw new Error(await failure(res));
      const parsed = digitized.safeParse(await res.json());
      if (!parsed.success) throw new Error("Digitizer returned an invalid result; nothing was changed");
      const { graph } = useScene.getState();
      const old = graph.nodes.filter((n) => n.source === "plan").map((n) => n.id);
      useScene.getState().regenerate(parsed.data.nodes, old);
      useScene.setState({ selection: [] });
      frameNodes(parsed.data.nodes);
    });

  return (
    <aside className="flex w-80 flex-col overflow-y-auto border-r border-zinc-800 bg-zinc-900" data-testid="design-panel">
      <section className="section">
        <h2 className="panel-title">Design Input</h2>
        <textarea
          className="field h-24 resize-none py-2"
          placeholder="Describe the building, for example: open-plan 3BHK with a courtyard"
          aria-label="Prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" disabled={busy || !prompt.trim()} onClick={() => generate(false)}>
            Generate
          </button>
          <button className="btn flex-1" disabled={busy || !prompt.trim() || !selection.length} onClick={() => generate(true)}>
            Regenerate selection
          </button>
        </div>
        {assumptions.length > 0 && (
          <div className="flex flex-col gap-2 rounded border border-zinc-700 p-2" data-testid="assumptions">
            <span className="text-xs font-semibold text-amber-300">Assumptions applied</span>
            <ul className="list-disc pl-4 text-xs text-zinc-300">
              {assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        )}
      </section>
      <section className="section">
        <h2 className="panel-title">Floor plan</h2>
        <div
          className={`flex h-24 cursor-pointer items-center justify-center rounded border border-dashed text-xs text-zinc-400 ${dragging ? "border-amber-500" : "border-zinc-700"}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          data-testid="plan-drop"
        >
          {file ? file.name : "Drop a PNG, JPG or PDF plan"}
        </div>
        <input
          ref={input}
          type="file"
          hidden
          accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
          data-testid="plan-input"
          onChange={(e) => accept(e.target.files?.[0])}
        />
        {preview && (
          <div className="relative">
            <img
              src={preview}
              alt="Floor plan"
              className="w-full cursor-crosshair rounded"
              onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
              onClick={onImageClick}
            />
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${size[0] || 1} ${size[1] || 1}`}>
              {points.length === 2 && (
                <line x1={points[0][0]} y1={points[0][1]} x2={points[1][0]} y2={points[1][1]} stroke="#f59e0b" strokeWidth={size[0] / 200} />
              )}
              {points.map((p) => (
                <circle key={p.join()} cx={p[0]} cy={p[1]} r={size[0] / 80} fill="#f59e0b" />
              ))}
            </svg>
          </div>
        )}
        {file && (
          <>
            <p className="text-xs text-zinc-400">
              {preview
                ? "Click two points on a known dimension, then enter its length."
                : "PDF preview unavailable; scale is detected automatically."}
            </p>
            {preview && (
              <div className="flex items-center gap-2">
                <input
                  className="field"
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="Metres"
                  aria-label="Known dimension in metres"
                  value={metres}
                  onChange={(e) => setMetres(e.target.value)}
                />
                <span className="w-32 text-xs text-zinc-400" data-testid="scale-readout">
                  {scale > 0 ? `${scale.toFixed(4)} m/px` : `${points.length}/2 points`}
                </span>
              </div>
            )}
            <button className="btn btn-primary" disabled={busy} onClick={digitize}>
              Digitize plan
            </button>
          </>
        )}
      </section>
      <LayersPanel />
    </aside>
  );
}
