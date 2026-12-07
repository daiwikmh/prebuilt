import { create } from "zustand";

export type Tool = "select" | "wall";
export type GizmoMode = "translate" | "rotate" | "scale";
export type SaveStatus = "saved" | "saving" | "error";

interface UiState {
  tool: Tool;
  gizmo: GizmoMode;
  snap: boolean;
  presenting: boolean;
  walkthrough: boolean;
  activeMaterialId: string;
  saveStatus: SaveStatus;
  set: (patch: Partial<Omit<UiState, "set">>) => void;
}

export const useUi = create<UiState>()((set) => ({
  tool: "select",
  gizmo: "translate",
  snap: true,
  presenting: false,
  walkthrough: false,
  activeMaterialId: "mat-brick",
  saveStatus: "saved",
  set: (patch) => set(patch),
}));
