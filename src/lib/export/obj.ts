import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter.js";
import type * as THREE from "three";

export function exportObj(scene: THREE.Scene): Uint8Array {
  return new TextEncoder().encode(new OBJExporter().parse(scene));
}
