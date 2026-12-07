import { afterEach, describe, expect, it } from "vitest";
import { POST as generate } from "@/app/api/generate/route";
import { POST as digitize } from "@/app/api/digitize/route";
import { POST as exportRoute } from "@/app/api/export/route";
import { graphFrom } from "./fixtures";

const json = (url: string, body: unknown) =>
  new Request(`http://x${url}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });

const saved = process.env.LLM_API_KEY;
afterEach(() => {
  if (saved === undefined) delete process.env.LLM_API_KEY;
  else process.env.LLM_API_KEY = saved;
});

describe("POST /api/generate", () => {
  it("returns 503 JSON when no key is configured", async () => {
    delete process.env.LLM_API_KEY;
    const res = await generate(json("/api/generate", { prompt: "3BHK" }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/LLM_API_KEY/);
  });

  it("returns 400 for a bad body", async () => {
    const res = await generate(json("/api/generate", { prompt: "" }));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/digitize", () => {
  it("TC-08 rejects an exe upload with 415", async () => {
    const form = new FormData();
    form.append("file", new File([new Uint8Array([0x4d, 0x5a])], "setup.exe", { type: "application/x-msdownload" }));
    const res = await digitize(new Request("http://x/api/digitize", { method: "POST", body: form }));
    expect(res.status).toBe(415);
    expect((await res.json()).error).toMatch(/Unsupported/);
  });

  it("returns 400 without a file", async () => {
    const res = await digitize(new Request("http://x/api/digitize", { method: "POST", body: new FormData() }));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/export", () => {
  it("returns a GLB attachment", async () => {
    const res = await exportRoute(json("/api/export", { graph: graphFrom([]), format: "glb" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("model/gltf-binary");
    expect(new TextDecoder().decode((await res.arrayBuffer()).slice(0, 4))).toBe("glTF");
  });

  it("returns 400 for an unknown format", async () => {
    const res = await exportRoute(json("/api/export", { graph: graphFrom([]), format: "dwg" }));
    expect(res.status).toBe(400);
  });
});
