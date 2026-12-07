"use client";

import { useState } from "react";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";
import { bridge } from "./viewport/bridge";

export function PresentationBar({ projectId, onExit }: { projectId: string; onExit?: () => void }) {
  const views = useScene((s) => s.graph.cameraViews);
  const walkthrough = useUi((s) => s.walkthrough);
  const setUi = useUi((s) => s.set);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/share/${projectId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div className="absolute right-4 top-4 flex gap-2">
        {onExit && (
          <button className="btn" onClick={copy}>
            {copied ? "Link copied" : "Copy share link"}
          </button>
        )}
        {onExit && (
          <button className="btn" onClick={onExit}>
            Exit
          </button>
        )}
      </div>
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded border border-zinc-700 bg-zinc-900/90 p-2">
        {views.map((v) => (
          <button key={v.id} className="btn" onClick={() => bridge.flyTo?.(v)}>
            {v.name}
          </button>
        ))}
        <button className={`btn ${walkthrough ? "btn-active" : ""}`} onClick={() => setUi({ walkthrough: !walkthrough })}>
          {walkthrough ? "Walking: click scene, Esc to stop" : "Walkthrough (W/A/S/D + mouse)"}
        </button>
      </div>
    </>
  );
}
