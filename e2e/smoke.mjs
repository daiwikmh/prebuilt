import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const out = process.env.SHOT_DIR ?? ".";
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const step = (name) => console.log("ok:", name);

await page.goto(`${base}/dashboard`);
await page.waitForURL("**/login");
step("dashboard redirects guests to login");

await page.getByRole("button", { name: "Continue as guest" }).click();
await page.getByRole("heading", { name: "Projects" }).waitFor();
step("guest login reaches dashboard (TC-01)");

await page.getByLabel("Project title").fill("Test House");
await page.getByRole("button", { name: "New Design" }).click();
await page.waitForURL("**/project/**");
await page.getByTestId("viewport").locator("canvas").waitFor();
step("project workspace with canvas (TC-03)");

await page.getByLabel("Add element").selectOption("wall");
await page.getByText("1 selected").waitFor();
await page.getByTestId("swatch-brick").click();
const wallMat = await page.evaluate(() => window.__scene.getState().graph.nodes[0].materialId);
if (wallMat !== "mat-brick") throw new Error(`material ${wallMat}`);
step("wall added and Brick applied (TC-11)");

await page.getByLabel("Roughness").fill("0.3");
const rough = await page.evaluate(() => window.__scene.getState().graph.materials.find((m) => m.id === "mat-brick").params.roughness);
if (Math.abs(rough - 0.3) > 1e-6) throw new Error(`roughness ${rough}`);
step("material slider edits live");

await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/wall-brick.png` });

await page.getByRole("button", { name: "Hide Walls" }).click();
const layers = await page.evaluate(() => window.__scene.getState().graph.layers.filter((l) => !l.visible).map((l) => l.id));
if (layers.join() !== "layer-walls") throw new Error(`layers ${layers}`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/wall-hidden.png` });
step("layer toggle (TC-12)");

await page.getByRole("button", { name: "Show Walls" }).click();
await page.waitForTimeout(2000);
const persisted = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("avs:scene:")).length);
if (persisted !== 1) throw new Error("scene not autosaved");
step("autosaved to localStorage (FR-11)");

console.log("console errors:", JSON.stringify(errors, null, 1));
await browser.close();
