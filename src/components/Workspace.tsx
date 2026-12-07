"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { getRepo } from "@/lib/supabase";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";
import { DesignPanel } from "./DesignPanel";
import { HistoryMenu } from "./HistoryMenu";
import { MaterialsPanel } from "./MaterialsPanel";
import { PresentationBar } from "./PresentationBar";
import { StatusBar } from "./StatusBar";
import { Toolbar } from "./Toolbar";
import { useAutosave } from "./useAutosave";
import { useShortcuts } from "./useShortcuts";
import { useUser } from "./useUser";

const Viewport = dynamic(() => import("./viewport/Viewport"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-zinc-500">Loading viewport</div>,
});

export function Workspace({ projectId }: { projectId: string }) {
  const { user } = useUser();
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const title = useScene((s) => s.title);
  const presenting = useUi((s) => s.presenting);
  const setUi = useUi((s) => s.set);
  const frame = useRef<HTMLDivElement>(null);

  useAutosave(projectId, state === "ready");
  useShortcuts();

  useEffect(() => {
    if (!user) return;
    (async () => {
      const repo = getRepo();
      const project = await repo.getProject(projectId);
      if (!project) return setState("missing");
      useScene.getState().load(projectId, project.title, await repo.loadScene(projectId));
      setState("ready");
    })();
  }, [user, projectId]);

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setUi({ presenting: false, walkthrough: false });
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [setUi]);

  const present = () => {
    setUi({ presenting: true, tool: "select" });
    frame.current?.requestFullscreen?.().catch(() => undefined);
  };

  const exit = () => {
    setUi({ presenting: false, walkthrough: false });
    if (document.fullscreenElement) document.exitFullscreen();
  };

  if (state === "missing") {
    return (
      <main className="flex h-screen flex-col items-center justify-center gap-4">
        <p>Project not found.</p>
        <Link className="btn" href="/dashboard">
          Back to projects
        </Link>
      </main>
    );
  }
  if (state === "loading") return <main className="p-8 text-zinc-400">Loading</main>;

  return (
    <div ref={frame} className="flex h-screen flex-col bg-zinc-950">
      {!presenting && (
        <header className="flex h-12 items-center gap-4 border-b border-zinc-800 bg-zinc-900 px-4">
          <Link href="/dashboard" className="btn">
            Projects
          </Link>
          <h1 className="flex-1 truncate font-medium text-zinc-100" data-testid="project-title">
            {title}
          </h1>
          <HistoryMenu projectId={projectId} />
          <button className="btn btn-primary" onClick={present}>
            Present
          </button>
        </header>
      )}
      <div className="flex min-h-0 flex-1">
        {!presenting && <DesignPanel projectId={projectId} />}
        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1" data-testid="viewport">
            <Viewport readOnly={presenting} />
            {!presenting && (
              <div className="absolute left-4 top-4 right-4">
                <Toolbar />
              </div>
            )}
            {presenting && <PresentationBar projectId={projectId} onExit={exit} />}
          </div>
          {!presenting && <StatusBar />}
        </main>
        {!presenting && <MaterialsPanel projectId={projectId} title={title} />}
      </div>
    </div>
  );
}
