"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { getRepo } from "@/lib/supabase";
import { useScene } from "@/store/scene";
import { PresentationBar } from "./PresentationBar";

const Viewport = dynamic(() => import("./viewport/Viewport"), { ssr: false });

export function SharedView({ projectId }: { projectId: string }) {
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    getRepo()
      .loadScene(projectId)
      .then((graph) => {
        if (!graph) return setState("missing");
        useScene.getState().load(projectId, "", graph);
        setState("ready");
      })
      .catch(() => setState("missing"));
  }, [projectId]);

  if (state === "loading") return <main className="p-8 text-zinc-400">Loading</main>;
  if (state === "missing") return <main className="p-8 text-zinc-400">This design is not available.</main>;
  return (
    <div className="relative h-screen" data-testid="shared-view">
      <Viewport readOnly />
      <PresentationBar projectId={projectId} />
    </div>
  );
}
