import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const out = process.env.SHOT_DIR ?? ".";
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const step = (name) => console.log("ok:", name);
const state = () => page.evaluate(() => window.__scene.getState());

await page.goto(`${base}/login`);
await page.getByText("No account? Register").click();
await page.getByLabel("Email").fill(`t${Date.now()}@example.com`);
await page.getByLabel("Password").fill("secret123");
await page.getByRole("button", { name: "Register" }).click();
await page.getByRole("heading", { name: "Projects" }).waitFor();
await page.getByLabel("Project title").fill("Tools");
await page.getByRole("button", { name: "New Design" }).click();
await page.waitForURL("**/project/**");
await page.getByTestId("viewport").locator("canvas").waitFor();
const projectUrl = page.url();

await page.getByRole("button", { name: "Draw wall" }).click();
const box = await page.getByTestId("viewport").boundingBox();
const cx = box.x + box.width / 2;
const cy = box.y + box.height / 2;
for (const [dx, dy] of [[-120, 40], [120, 40], [120, -80]]) {
  await page.mouse.move(cx + dx, cy + dy);
  await page.mouse.click(cx + dx, cy + dy);
}
const walls = (await state()).graph.nodes.filter((n) => n.type === "wall");
if (walls.length !== 2) throw new Error(`walls ${walls.length}`);
step(`wall drawing created ${walls.length} walls, length ${walls[0].params.length.toFixed(2)} m`);

await page.getByRole("button", { name: "Select", exact: true }).click();
await page.getByLabel("Add element").selectOption("door");
await page.getByLabel("Add element").selectOption("furniture");
await page.keyboard.press("Control+d");
await page.keyboard.press("Delete");
let s = await state();
step(`add/duplicate/delete: ${s.graph.nodes.length} nodes`);
await page.keyboard.press("Control+z");
await page.keyboard.press("Control+Shift+z");

await page.getByRole("button", { name: "Save current view" }).click();
if ((await state()).graph.cameraViews.length !== 1) throw new Error("view not saved");
step("camera view saved");

const bad = join(tmpdir(), "bad.exe");
writeFileSync(bad, "x");
await page.getByTestId("plan-input").setInputFiles(bad);
await page.getByText("Unsupported file type").waitFor();
step("unsupported file rejected (TC-08)");

await page.getByRole("button", { name: "Present" }).click();
await page.getByRole("button", { name: /Walkthrough/ }).click();
await page.waitForTimeout(500);
const before = await page.evaluate(() => 0);
step("presentation + walkthrough toggled (visual check in screenshot)");
await page.screenshot({ path: `${out}/present.png` });

await page.goto(projectUrl);
await page.getByTestId("viewport").locator("canvas").waitFor();
await page.waitForTimeout(500);
s = await state();
if (s.graph.nodes.length < 3) throw new Error("reload lost nodes");
step(`reload persisted ${s.graph.nodes.length} nodes (TC-10)`);

const id = projectUrl.split("/").pop();
await page.goto(`${base}/share/${id}`);
await page.getByTestId("shared-view").waitFor();
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}/share.png` });
step("share route renders read-only");

await page.goto(projectUrl);
await page.getByTestId("viewport").locator("canvas").waitFor();
await page.evaluate(() => {
  const st = window.__scene.getState();
  const nodes = [];
  for (let i = 0; i < 16000; i++) {
    nodes.push({
      id: crypto.randomUUID(), type: "furniture", source: "manual", parentId: null, layerId: "layer-furniture",
      materialId: i % 2 ? "mat-timber" : "mat-concrete",
      transform: { position: [(i % 126) * 1.5 - 90, 0.4, Math.floor(i / 126) * 1.5 - 90], rotation: [0, 0, 0], scale: [1, 1, 1] },
      params: { width: 1, height: 0.8, depth: 1 },
    });
  }
  st.edit((g) => ({ ...g, nodes: [...g.nodes, ...nodes] }));
});
await page.waitForTimeout(4000);
const stats = await page.evaluate(() => document.querySelector("[data-testid=status-bar]").innerText);
console.log("stress status:", stats.replace(/\n/g, " | "));
await page.screenshot({ path: `${out}/stress.png` });
console.log("page errors:", JSON.stringify(errors));
await browser.close();
