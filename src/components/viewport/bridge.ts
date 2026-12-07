import type { Vec3 } from "@/lib/scene/types";

export interface CameraPose {
  position: Vec3;
  target: Vec3;
  fov: number;
}

export const bridge = {
  getPose: null as null | (() => CameraPose),
  flyTo: null as null | ((pose: CameraPose) => void),
  fps: 0,
  triangles: 0,
};
