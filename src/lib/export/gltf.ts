import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import type * as THREE from "three";

class NodeFileReader {
  result: ArrayBuffer | string | null = null;
  onloadend: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  readAsArrayBuffer(blob: Blob) {
    blob.arrayBuffer().then(
      (buffer) => {
        this.result = buffer;
        this.onloadend?.();
      },
      (error) => this.onerror?.(error),
    );
  }

  readAsDataURL(blob: Blob) {
    blob.arrayBuffer().then(
      (buffer) => {
        this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString("base64")}`;
        this.onloadend?.();
      },
      (error) => this.onerror?.(error),
    );
  }
}

export async function exportGlb(scene: THREE.Scene): Promise<Uint8Array> {
  const globals = globalThis as { FileReader?: unknown };
  const original = globals.FileReader;
  if (!original) globals.FileReader = NodeFileReader;
  try {
    const result = await new GLTFExporter().parseAsync(scene, { binary: true });
    return new Uint8Array(result as ArrayBuffer);
  } finally {
    if (!original) delete globals.FileReader;
  }
}
