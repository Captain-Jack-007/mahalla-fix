import { describe, expect, it, vi } from "vitest";

describe("AI adapter behavior", () => {
  it("returns validated mock analysis for successful local demo mode", async () => {
    vi.stubEnv("AI_MOCK_MODE", "true");
    const { analyzeIncident } = await import("../../lib/ai/provider");
    const result = await analyzeIncident({ imageUrl: "https://example.com/pothole.jpg", language: "uz" });
    expect(result.category).toBe("road_pothole");
    expect(result.confidence).toBeGreaterThanOrEqual(0.55);
    vi.unstubAllEnvs();
  });
});
