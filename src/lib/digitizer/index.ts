import { z } from "zod";
import { openingNodes, slabNode, wallNode, yawOf, type Point } from "@/lib/ai/nodes";
import type { SceneNode } from "@/lib/scene/types";

export const DEFAULT_WALL_HEIGHT = 3.0;
export const DEFAULT_SCALE_M_PER_PX = 0.02;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MIN_THICKNESS = 0.1;
const FLOOR_THICKNESS = 0.1;

export const knownDimensionSchema = z.object({
  x1: z.number(),
  y1: z.number(),
  x2: z.number(),
  y2: z.number(),
  metres: z.number().positive(),
});

export type KnownDimension = z.infer<typeof knownDimensionSchema>;

export const planVectorSchema = z.object({
  unit: z.literal("m"),
  scaleMetresPerPx: z.number(),
  image: z.object({ width: z.number(), height: z.number() }),
  walls: z.array(
    z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number(), thickness: z.number() }),
  ),
  openings: z.array(
    z.object({
      kind: z.enum(["door", "window"]),
      x: z.number(),
      y: z.number(),
      width: z.number(),
      angle: z.number(),
      thickness: z.number(),
    }),
  ),
  rooms: z.array(z.object({ polygon: z.array(z.tuple([z.number(), z.number()])), area: z.number() })),
});

export type PlanVector = z.infer<typeof planVectorSchema>;

export function calibrateScale(dimension: KnownDimension): number {
  const pixels = Math.hypot(dimension.x2 - dimension.x1, dimension.y2 - dimension.y1);
  if (pixels <= 0) throw new Error("known dimension has zero pixel length");
  return dimension.metres / pixels;
}

const SIGNATURES: Record<string, { ext: string[]; mime: string[]; magic: number[][] }> = {
  png: { ext: ["png"], mime: ["image/png"], magic: [[0x89, 0x50, 0x4e, 0x47]] },
  jpg: { ext: ["jpg", "jpeg"], mime: ["image/jpeg"], magic: [[0xff, 0xd8, 0xff]] },
  pdf: { ext: ["pdf"], mime: ["application/pdf"], magic: [[0x25, 0x50, 0x44, 0x46]] },
};

export function validateUpload(name: string, mime: string, bytes: Uint8Array): string | null {
  if (bytes.length === 0) return "Uploaded file is empty";
  if (bytes.length > MAX_UPLOAD_BYTES) return `File exceeds ${MAX_UPLOAD_BYTES / 1024 / 1024} MB limit`;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const kind = Object.values(SIGNATURES).find((s) => s.ext.includes(ext));
  if (!kind) return `Unsupported file type ".${ext}". Upload PNG, JPG or PDF`;
  if (!kind.mime.includes(mime)) return `File type "${mime}" does not match ".${ext}"`;
  const matches = kind.magic.some((m) => m.every((b, i) => bytes[i] === b));
  if (!matches) return `File content is not a valid ${ext.toUpperCase()}`;
  return null;
}

export function extrudePlan(
  vector: PlanVector,
  options: { height?: number; idPrefix?: string } = {},
): SceneNode[] {
  const height = options.height ?? DEFAULT_WALL_HEIGHT;
  const prefix = options.idPrefix ?? "plan";
  const nodes: SceneNode[] = [];
  let counter = 0;
  const nextId = (tag: string) => `${prefix}-${tag}-${counter++}`;

  for (const wall of vector.walls) {
    const from: Point = [wall.x1, wall.y1];
    const to: Point = [wall.x2, wall.y2];
    nodes.push(
      wallNode({
        id: nextId("wall"),
        from,
        to,
        height,
        thickness: Math.max(wall.thickness, MIN_THICKNESS),
        materialId: "mat-plaster",
        source: "plan",
      }),
    );
  }

  for (const room of vector.rooms) {
    nodes.push(
      slabNode({
        id: nextId("floor"),
        type: "floor",
        polygon: room.polygon,
        thickness: FLOOR_THICKNESS,
        baseY: 0,
        materialId: "mat-concrete",
        source: "plan",
      }),
    );
  }

  for (const opening of vector.openings) {
    const radians = (opening.angle * Math.PI) / 180;
    nodes.push(
      ...openingNodes({
        id: nextId(opening.kind),
        kind: opening.kind,
        centre: [opening.x, opening.y],
        yaw: yawOf(Math.cos(radians), Math.sin(radians)),
        width: opening.width,
        thickness: Math.max(opening.thickness, MIN_THICKNESS),
        wallHeight: height,
        wallMaterialId: "mat-plaster",
        source: "plan",
      }),
    );
  }
  return nodes;
}

export async function callDigitizer(
  file: File,
  scaleMetresPerPx: number,
  baseUrl: string = process.env.DIGITIZER_URL || "http://127.0.0.1:8100",
): Promise<PlanVector> {
  const form = new FormData();
  form.append("file", file, file.name);
  form.append("scale_m_per_px", String(scaleMetresPerPx));
  const response = await fetch(`${baseUrl}/digitize`, {
    method: "POST",
    body: form,
    headers: process.env.DIGITIZER_TOKEN ? { "x-digitizer-token": process.env.DIGITIZER_TOKEN } : undefined,
    signal: AbortSignal.timeout(58_000),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new DigitizerError(
      typeof detail.detail === "string" ? detail.detail : "Digitizer rejected the file",
      response.status === 422 ? 422 : 502,
    );
  }
  return planVectorSchema.parse(await response.json());
}

export class DigitizerError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}


