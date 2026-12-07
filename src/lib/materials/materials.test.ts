import { describe, expect, it } from "vitest";
import { materialSchema } from "@/lib/scene/schema";
import { defaultMaterialIdFor, defaultMaterials } from "./defaults";
import { getThreeMaterial } from "./textures";

describe("materials", () => {
  it("defaults satisfy schema with contract ids", () => {
    const list = defaultMaterials();
    list.forEach((m) => expect(materialSchema.safeParse(m).success).toBe(true));
    expect(list.map((m) => m.id).sort()).toEqual(
      ["mat-brick", "mat-concrete", "mat-glass", "mat-metal", "mat-plaster", "mat-stone", "mat-timber"],
    );
  });

  it("every node type has a known default material", () => {
    const ids = new Set(defaultMaterials().map((m) => m.id));
    Object.values(defaultMaterialIdFor).forEach((id) => expect(ids.has(id)).toBe(true));
  });

  it("live edits update the same three material", () => {
    const brick = defaultMaterials()[0];
    const a = getThreeMaterial(brick);
    const b = getThreeMaterial({ ...brick, params: { ...brick.params, roughness: 0.2, color: "#ffffff", opacity: 0.5 } });
    expect(b).toBe(a);
    expect(a.roughness).toBe(0.2);
    expect(a.color.getHexString()).toBe("ffffff");
    expect(a.transparent).toBe(true);
  });
});
