import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEFAULT_SCALE_M_PER_PX,
  DEFAULT_WALL_HEIGHT,
  DigitizerError,
  calibrateScale,
  callDigitizer,
  extrudePlan,
  knownDimensionSchema,
  validateUpload,
} from "@/lib/digitizer";
import { jsonError } from "../http";

export const runtime = "nodejs";
export const maxDuration = 60;

const optionsSchema = z.object({
  scaleMetresPerPx: z.coerce.number().positive().optional(),
  height: z.coerce.number().min(1).max(10).optional(),
  knownDimension: z
    .string()
    .optional()
    .transform((value, ctx) => {
      if (value === undefined) return undefined;
      const parsed = knownDimensionSchema.safeParse(
        (() => {
          try {
            return JSON.parse(value);
          } catch {
            return null;
          }
        })(),
      );
      if (!parsed.success) {
        ctx.addIssue({ code: "custom", message: "knownDimension must be JSON {x1,y1,x2,y2,metres}" });
        return z.NEVER;
      }
      return parsed.data;
    }),
});

function field(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" && value !== "" ? value : undefined;
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) return jsonError(400, "Expected multipart form data");
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError(400, "Missing file field");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const problem = validateUpload(file.name, file.type, bytes);
  if (problem) return jsonError(415, problem);

  const options = optionsSchema.safeParse({
    scaleMetresPerPx: field(form, "scaleMetresPerPx"),
    height: field(form, "height"),
    knownDimension: field(form, "knownDimension"),
  });
  if (!options.success) return jsonError(400, "Invalid options", options.error.issues);

  const { knownDimension, scaleMetresPerPx, height } = options.data;
  let scale: number;
  try {
    scale = knownDimension ? calibrateScale(knownDimension) : (scaleMetresPerPx ?? DEFAULT_SCALE_M_PER_PX);
  } catch (error) {
    return jsonError(400, error instanceof Error ? error.message : "Invalid scale");
  }

  try {
    const vector = await callDigitizer(new File([bytes], file.name, { type: file.type }), scale);
    const nodes = extrudePlan(vector, {
      height: height ?? DEFAULT_WALL_HEIGHT,
      idPrefix: `plan-${crypto.randomUUID().slice(0, 8)}`,
    });
    return NextResponse.json({
      nodes,
      vector,
      scaleMetresPerPx: scale,
      scaleAssumed: !knownDimension && scaleMetresPerPx === undefined,
    });
  } catch (error) {
    if (error instanceof DigitizerError) return jsonError(error.status, error.message);
    return jsonError(502, "Digitizer service unavailable");
  }
}
