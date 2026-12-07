import { z } from "zod";
import { NextResponse } from "next/server";
import { createLlmClient, LlmNotConfigured } from "@/lib/ai/client";
import { GenerationError, generateScene } from "@/lib/ai/generate";
import { sceneGraphSchema } from "@/lib/scene/schema";
import { jsonError } from "../http";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  projectId: z.string().optional(),
  existing: sceneGraphSchema.optional(),
  regionNodeIds: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Invalid request body", parsed.error.issues);
  let llm;
  try {
    llm = createLlmClient();
  } catch (error) {
    if (error instanceof LlmNotConfigured) return jsonError(503, "AI generation is not configured: set LLM_API_KEY");
    throw error;
  }
  try {
    const { prompt, existing, regionNodeIds } = parsed.data;
    const idPrefix = `ai-${crypto.randomUUID().slice(0, 8)}`;
    const result = await generateScene(llm, { prompt, existing, regionNodeIds, idPrefix });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof GenerationError) return jsonError(error.status, error.message);
    return jsonError(500, "Generation failed");
  }
}
