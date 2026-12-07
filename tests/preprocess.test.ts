import { describe, expect, it } from "vitest";
import { normaliseUnits, preprocess } from "@/lib/ai/preprocess";

describe("preprocess", () => {
  it("converts feet and square feet to metres", () => {
    expect(normaliseUnits("a 10 ft wall")).toBe("a 3.05 m wall");
    expect(normaliseUnits("room of 100 sq ft")).toBe("room of 9.29 m²");
    expect(normaliseUnits("12 sqm hall")).toBe("12 m² hall");
  });

  it("extracts BHK room counts", () => {
    const hints = preprocess("Open-plan 3BHK with a courtyard");
    expect(hints.bedrooms).toBe(3);
    expect(hints.hasHall).toBe(true);
    expect(hints.vague).toBe(false);
  });

  it("extracts explicit bedroom and bathroom counts and numbers", () => {
    const hints = preprocess("2 bedrooms, 2 bathrooms, living room 5m by 6 m");
    expect(hints.bedrooms).toBe(2);
    expect(hints.bathrooms).toBe(2);
    expect(hints.numbers).toEqual(["5m", "6 m"]);
  });

  it("flags vague prompts", () => {
    expect(preprocess("A nice house").vague).toBe(true);
  });
});
