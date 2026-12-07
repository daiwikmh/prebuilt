import { describe, expect, it } from "vitest";
import { GenerationError, generateScene, regionFootprint } from "@/lib/ai/generate";
import { graphFrom, scriptedLlm, threeBhkSpec } from "./fixtures";
import { solveLayout } from "@/lib/ai/solver";

const valid = JSON.stringify(threeBhkSpec);

describe("generateScene", () => {
  it("TC-04 builds nodes for a 3BHK prompt", async () => {
    const llm = scriptedLlm([valid]);
    const out = await generateScene(llm, { prompt: "Open-plan 3BHK with a courtyard" });
    expect(out.nodes.filter((n) => n.type === "floor").length).toBe(7);
    expect(llm.calls).toBe(1);
  });

  it("TC-05 re-prompts on malformed output and never emits it", async () => {
    const llm = scriptedLlm(["not json at all", '{"rooms": "x"}', valid]);
    const out = await generateScene(llm, { prompt: "Open-plan 3BHK with a courtyard" });
    expect(llm.calls).toBe(3);
    expect(out.spec).toEqual(threeBhkSpec);
  });

  it("TC-05 fails with 422 after two retries", async () => {
    const llm = scriptedLlm(["garbage"]);
    await expect(generateScene(llm, { prompt: "a 2 bedroom flat" })).rejects.toMatchObject({ status: 422 });
    expect(llm.calls).toBe(3);
  });

  it("re-prompts when bedroom count contradicts the prompt", async () => {
    const two = JSON.stringify({ ...threeBhkSpec, rooms: threeBhkSpec.rooms.filter((r) => r.id !== "bed3") });
    const llm = scriptedLlm([two, valid]);
    await generateScene(llm, { prompt: "3BHK" });
    expect(llm.calls).toBe(2);
  });

  it("passes the validation error back to the model", async () => {
    const seen: string[] = [];
    const llm = {
      async chat(messages: { content: string }[]) {
        seen.push(messages[messages.length - 1].content);
        return { content: seen.length === 1 ? '{"building":{}}' : valid };
      },
    };
    await generateScene(llm, { prompt: "a courtyard house" });
    expect(seen[1]).toContain("invalid");
  });

  it("TC-06 returns assumptions for a vague prompt", async () => {
    const llm = scriptedLlm([valid]);
    const out = await generateScene(llm, { prompt: "A nice house" });
    expect(out.assumptions.length).toBeGreaterThan(0);
    expect(out.assumptions[0]).toContain("default");
  });

  it("surfaces model-stated assumptions", async () => {
    const llm = scriptedLlm([JSON.stringify({ ...threeBhkSpec, assumptions: ["Assumed 1 floor"] })]);
    const out = await generateScene(llm, { prompt: "A nice house" });
    expect(out.assumptions).toContain("Assumed 1 floor");
  });

  it("maps llm transport failure to 502", async () => {
    const llm = {
      async chat(): Promise<{ content: string }> {
        throw new Error("boom");
      },
    };
    await expect(generateScene(llm, { prompt: "x" })).rejects.toBeInstanceOf(GenerationError);
  });
});

describe("region regeneration", () => {
  const base = solveLayout(threeBhkSpec, { idPrefix: "old" });
  const graph = graphFrom(base.nodes);

  it("computes the footprint of selected floors", () => {
    const floor = base.nodes.find((n) => n.type === "floor" && n.id.includes("floor"))!;
    const fp = regionFootprint(graph, [floor.id]);
    const p = floor.geometry!.polygon!;
    expect(fp.width).toBeCloseTo(p[1][0] - p[0][0]);
    expect(fp.depth).toBeCloseTo(p[2][1] - p[1][1]);
  });

  it("returns only replacement nodes inside the region", async () => {
    const floor = base.nodes.find((n) => n.type === "floor")!;
    const fp = regionFootprint(graph, [floor.id]);
    const spec = JSON.stringify({
      building: { floors: 1, style: "modern", unit: "m" },
      rooms: [{ id: "study", type: "study", area: 9 }],
    });
    const out = await generateScene(scriptedLlm([spec]), {
      prompt: "make this a study",
      existing: graph,
      regionNodeIds: [floor.id],
      idPrefix: "new",
    });
    const oldIds = new Set(base.nodes.map((n) => n.id));
    expect(out.nodes.every((n) => !oldIds.has(n.id))).toBe(true);
    const newFloor = out.nodes.find((n) => n.type === "floor")!;
    const xs = newFloor.geometry!.polygon!.map((q) => q[0]);
    expect(Math.min(...xs)).toBeCloseTo(fp.x);
    expect(Math.max(...xs)).toBeCloseTo(fp.x + fp.width);
  });

  it("rejects unknown region ids", () => {
    expect(() => regionFootprint(graph, ["nope"])).toThrow(GenerationError);
  });
});
