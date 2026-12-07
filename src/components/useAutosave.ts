"use client";

import { useEffect } from "react";
import { getRepo } from "@/lib/supabase";
import { planThumbnail } from "@/lib/layout-ui/thumbnail";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";

const DEBOUNCE_MS = 1500;
const VERSION_GAP_MS = 5 * 60 * 1000;

export const useAutosave = (projectId: string, ready: boolean) => {
  useEffect(() => {
    if (!ready) return;
    let last = useScene.getState().graph;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastVersionAt = 0;
    let pending = false;

    const flush = async () => {
      timer = undefined;
      if (!pending) return;
      pending = false;
      const graph = useScene.getState().graph;
      const fresh = Date.now() - lastVersionAt > VERSION_GAP_MS;
      useUi.getState().set({ saveStatus: "saving" });
      try {
        await getRepo().saveScene(projectId, graph, planThumbnail(graph), fresh);
        if (fresh) lastVersionAt = Date.now();
        useUi.getState().set({ saveStatus: "saved" });
      } catch {
        useUi.getState().set({ saveStatus: "error" });
      }
    };

    const unsubscribe = useScene.subscribe((s) => {
      if (s.graph === last) return;
      last = s.graph;
      pending = true;
      clearTimeout(timer);
      timer = setTimeout(flush, DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      clearTimeout(timer);
      flush();
    };
  }, [projectId, ready]);
};
