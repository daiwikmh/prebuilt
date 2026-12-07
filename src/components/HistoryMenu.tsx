"use client";

import { useState } from "react";
import { getRepo, type SceneVersion } from "@/lib/supabase";
import { useScene } from "@/store/scene";

export function HistoryMenu({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<SceneVersion[]>([]);

  const toggle = async () => {
    if (!open) setVersions(await getRepo().listVersions(projectId));
    setOpen(!open);
  };

  return (
    <div className="relative">
      <button className="btn" onClick={toggle}>
        History
      </button>
      {open && (
        <ul className="absolute right-0 top-10 z-10 flex max-h-64 w-64 flex-col gap-2 overflow-y-auto rounded border border-zinc-700 bg-zinc-900 p-2">
          {versions.map((v) => (
            <li key={v.version} className="flex items-center gap-2">
              <span className="flex-1 text-xs">
                v{v.version} {new Date(v.createdAt).toLocaleString()}
              </span>
              <button
                className="btn"
                onClick={() => {
                  useScene.getState().restore(v.graph);
                  setOpen(false);
                }}
              >
                Restore
              </button>
            </li>
          ))}
          {!versions.length && <li className="text-xs text-zinc-500">No versions yet</li>}
        </ul>
      )}
    </div>
  );
}
