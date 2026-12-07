import { z } from "zod";
import { EXPORT_MIME, exportGraph } from "@/lib/export";
import { recordExportJob } from "@/lib/export/jobs";
import { sceneGraphSchema } from "@/lib/scene/schema";
import { jsonError } from "../http";

export const runtime = "nodejs";

const bodySchema = z.object({
  graph: sceneGraphSchema,
  format: z.enum(["glb", "obj", "fbx"]),
  sceneId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Invalid request body", parsed.error.issues);
  const { graph, format, sceneId } = parsed.data;
  let bytes: Uint8Array;
  try {
    bytes = await exportGraph(graph, format);
  } catch {
    return jsonError(500, "Export failed");
  }
  await recordExportJob({
    authorization: request.headers.get("authorization"),
    sceneId,
    format,
    bytes,
    mime: EXPORT_MIME[format],
  }).catch(() => undefined);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": EXPORT_MIME[format],
      "Content-Disposition": `attachment; filename="scene.${format}"`,
      "Content-Length": String(bytes.length),
    },
  });
}
