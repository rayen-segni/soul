import { describe, expect, it } from "vitest";
import { SIZING_PROFILES } from "@/config/sizing";
import { recommendSize } from "@/lib/utils/size-recommendation";

describe("recommendSize", () => {
  const fullSizes = ["XS", "S", "M", "L", "XL"];

  it("recommends M for average height and weight", () => {
    const result = recommendSize({
      heightCm: 175,
      weightKg: 70,
      availableSizes: fullSizes,
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.suggestedSize).toBe("M");
      expect(result.exactMatch).toBe(true);
    }
  });

  it("recommends XS for smaller measurements", () => {
    const result = recommendSize({
      heightCm: 158,
      weightKg: 48,
      availableSizes: fullSizes,
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.suggestedSize).toBe("XS");
    }
  });

  it("recommends XL for taller and heavier measurements", () => {
    const result = recommendSize({
      heightCm: 192,
      weightKg: 98,
      availableSizes: fullSizes,
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.suggestedSize).toBe("XL");
    }
  });

  it("never recommends a size unavailable on the product", () => {
    const result = recommendSize({
      heightCm: 175,
      weightKg: 70,
      availableSizes: ["S", "L"],
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(["S", "L"]).toContain(result.suggestedSize);
      expect(result.suggestedSize).toBe("L"); // prefers sizing up on tie
      expect(result.exactMatch).toBe(false);
    }
  });

  it("preserves lowercase product size casing when returning suggestion", () => {
    const result = recommendSize({
      heightCm: 175,
      weightKg: 70,
      availableSizes: ["m", "l"],
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.suggestedSize).toBe("m");
      expect(result.exactMatch).toBe(true);
    }
  });

  it("applies fit override adjustments (slim sizes up, oversized sizes down)", () => {
    const slimResult = recommendSize({
      heightCm: 175,
      weightKg: 70,
      availableSizes: fullSizes,
      profile: SIZING_PROFILES.default,
      fitOverride: "slim",
    });
    const oversizedResult = recommendSize({
      heightCm: 175,
      weightKg: 70,
      availableSizes: fullSizes,
      profile: SIZING_PROFILES.default,
      fitOverride: "oversized",
    });

    expect(slimResult.status).toBe("ok");
    expect(oversizedResult.status).toBe("ok");
    if (slimResult.status === "ok" && oversizedResult.status === "ok") {
      expect(slimResult.suggestedSize).toBe("L");
      expect(oversizedResult.suggestedSize).toBe("S");
    }
  });

  it("rejects out-of-range or NaN measurements", () => {
    expect(
      recommendSize({ heightCm: NaN, weightKg: 70, availableSizes: fullSizes }).status,
    ).toBe("invalid");
    expect(
      recommendSize({ heightCm: 100, weightKg: 70, availableSizes: fullSizes }).status,
    ).toBe("invalid");
    expect(
      recommendSize({ heightCm: 175, weightKg: 25, availableSizes: fullSizes }).status,
    ).toBe("invalid");
  });

  it("returns unavailable when product only has non-standard sizing", () => {
    const result = recommendSize({
      heightCm: 175,
      weightKg: 70,
      availableSizes: ["OneSize"],
    });
    expect(result.status).toBe("unavailable");
  });

  it("returns unavailable when height and weight diverge by 3+ brackets", () => {
    const result = recommendSize({
      heightCm: 152,
      weightKg: 110,
      availableSizes: fullSizes,
    });
    expect(result.status).toBe("unavailable");
  });
});
