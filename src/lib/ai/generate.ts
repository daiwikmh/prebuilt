import { z } from "zod";
import type { SceneGraph, SceneNode } from "@/lib/scene/types";
import type { LlmClient, ChatMessage } from "./client";
import { describeHints, preprocess, type PromptHints } from "./preprocess";
import { solveLayout, type Footprint } from "./solver";
import { sceneSpecSchema, ROOM_TYPES, type SceneSpec } from "./spec";

export const MAX_RETRIES = 2;

export class GenerationError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface GenerateInput {
  prompt: string;
  existing?: SceneGraph;
  regionNodeIds?: string[];
  idPrefix?: string;
}

export interface GenerateOutput {
  nodes: SceneNode[];
  assumptions: string[];
  spec: SceneSpec;
}

const VAGUE_NOTE = "Prompt gave no sizes or room counts; default programme applied.";

function systemPrompt(): string {
  const schema = JSON.stringify(z.toJSONSchema(sceneSpecSchema));
  return [
    "You convert architectural descriptions into a JSON scene specification. Output JSON only.",
    "Never output geometry or coordinates. Use metres and square metres (unit \"m\", area in m2).",
    `Room types: ${ROOM_TYPES.join(", ")}. A courtyard or garden is type \"open\".`,
    "A room listed in openings must exist in rooms. adjacent lists room ids that should touch.",
    "Materials words: brick, timber, glass, concrete, stone, plaster, metal.",
    "If the description is vague, choose sensible defaults (1 floor, modern, living, kitchen, 2 bedrooms, bathroom) and list every default you chose as a string in assumptions.",
    `The JSON must satisfy this JSON schema: ${schema}`,
  ].join("\n");
}

function contextLine(existing: SceneGraph | undefined, footprint: Footprint | undefined): string {
  if (!existing) return "";
  const region = footprint
    ? ` Regenerate only the region ${footprint.width.toFixed(1)} m by ${footprint.depth.toFixed(1)} m; its rooms must total about ${(footprint.width * footprint.depth).toFixed(0)} m2.`
    : "";
  return `Existing scene has ${existing.nodes.length} elements.${region}`;
}

function userPrompt(hints: PromptHints, context: string): string {
  const extracted = describeHints(hints);
  return [
    `Description: ${hints.normalised}`,
    extracted ? `Extracted facts (must be honoured): ${extracted}` : "",
    context,
  ]
    .filter(Boolean)
    .join("\n");
}

export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("response contains no JSON object");
  return JSON.parse(body.slice(start, end + 1));
}

function checkHints(spec: SceneSpec, hints: PromptHints): string | null {
  if (hints.bedrooms !== undefined) {
    const count = spec.rooms.filter((r) => r.type === "bedroom").length;
    if (count !== hints.bedrooms) {
      return `the description asks for ${hints.bedrooms} bedrooms but rooms contains ${count}`;
    }
  }
  return null;
}

function describeIssues(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
  }
  return error instanceof Error ? error.message : "invalid response";
}

export async function requestSpec(llm: LlmClient, hints: PromptHints, context: string): Promise<SceneSpec> {
  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt() },
    { role: "user", content: userPrompt(hints, context) },
  ];
  let lastError = "";
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let content: string;
    try {
      content = (await llm.chat(messages)).content;
    } catch {
      throw new GenerationError("LLM request failed", 502);
    }
    try {
      const spec = sceneSpecSchema.parse(extractJson(content));
      const mismatch = checkHints(spec, hints);
      if (!mismatch) return spec;
      throw new Error(mismatch);
    } catch (error) {
      lastError = describeIssues(error);
      messages.push(
        { role: "assistant", content },
        { role: "user", content: `Your JSON was invalid: ${lastError}. Return corrected JSON only.` },
      );
    }
  }
  throw new GenerationError(`Model output failed validation after ${MAX_RETRIES} retries: ${lastError}`, 422);
}

export function regionFootprint(existing: SceneGraph, ids: string[]): Footprint {
  const wanted = new Set(ids);
  const picked = existing.nodes.filter((n) => wanted.has(n.id));
  if (!picked.length) throw new GenerationError("regionNodeIds match no nodes in existing", 422);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const grow = (x: number, z: number) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  };
  for (const node of picked) {
    const [px, , pz] = node.transform.position;
    if (node.geometry?.polygon) {
      node.geometry.polygon.forEach(([x, z]) => grow(x, z));
    } else if (node.type === "wall") {
      const half = Number(node.params.length ?? 0) / 2;
      const yaw = node.transform.rotation[1];
      grow(px - Math.cos(yaw) * half, pz + Math.sin(yaw) * half);
      grow(px + Math.cos(yaw) * half, pz - Math.sin(yaw) * half);
    } else {
      grow(px, pz);
    }
  }
  const width = maxX - minX;
  const depth = maxZ - minZ;
  if (width < 1 || depth < 1) throw new GenerationError("selected region is smaller than 1 m", 422);
  return { x: minX, z: minZ, width, depth };
}

export async function generateScene(llm: LlmClient, input: GenerateInput): Promise<GenerateOutput> {
  const hints = preprocess(input.prompt);
  const footprint =
    input.existing && input.regionNodeIds?.length
      ? regionFootprint(input.existing, input.regionNodeIds)
      : undefined;
  const spec = await requestSpec(llm, hints, contextLine(input.existing, footprint));
  const solved = solveLayout(spec, { idPrefix: input.idPrefix, footprint });
  const stated = (a: string) => Number(/(\d+)\s*floors?\b/i.exec(a)?.[1] ?? spec.building.floors);
  const assumptions = (spec.assumptions ?? []).filter((a) => stated(a) === spec.building.floors);
  if (hints.vague && !assumptions.length) assumptions.push(VAGUE_NOTE);
  assumptions.push(...solved.assumptions);
  return { nodes: solved.nodes, assumptions, spec };
}
