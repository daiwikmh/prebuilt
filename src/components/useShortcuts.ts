"use client";

import { useEffect } from "react";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";

export const useShortcuts = () => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      const ui = useUi.getState();
      if (ui.walkthrough) return;
      const scene = useScene.getState();
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) scene.redo();
        else scene.undo();
      } else if (mod && key === "y") {
        e.preventDefault();
        scene.redo();
      } else if (mod && key === "d") {
        e.preventDefault();
        scene.duplicateSelected();
      } else if (key === "delete" || key === "backspace") scene.removeSelected();
      else if (key === "escape") {
        ui.set({ tool: "select" });
        scene.select([]);
      } else if (!mod && key === "w") ui.set({ gizmo: "translate" });
      else if (!mod && key === "e") ui.set({ gizmo: "rotate" });
      else if (!mod && key === "r") ui.set({ gizmo: "scale" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
};
