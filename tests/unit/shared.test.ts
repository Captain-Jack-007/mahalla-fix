import { describe, expect, it } from "vitest";
import {
  departmentForCategory,
  formatPublicTicketId,
  safetyWarningText
} from "../../lib/tickets/categories";
import { incidentAnalysisSchema } from "../../lib/ai/schemas";
import { isValidStatusTransition } from "../../lib/tickets/status-machine";

describe("shared domain contracts", () => {
  it("generates public ticket IDs in the required format", () => {
    expect(formatPublicTicketId(2026, 123)).toBe("MF-2026-000123");
    expect(() => formatPublicTicketId(2026, 0)).toThrow();
  });

  it("keeps category-to-department mapping canonical", () => {
    expect(departmentForCategory("road_pothole").nameUz).toBe("Yo'l ta'mirlash xizmati");
    expect(departmentForCategory("water_leak").code).toBe("water_supply");
    expect(departmentForCategory("other").nameUz).toBe("Umumiy dispetcher");
  });

  it("validates AI structured output and category-consistent department", () => {
    expect(() => incidentAnalysisSchema.parse({
      category: "road_pothole",
      categoryLabelUz: "Yo'l chuquri",
      confidence: 0.92,
      severity: "high",
      descriptionUz: "Avtomobil yo'lida chuqur aniqlangan.",
      departmentCode: "road_maintenance",
      safetyWarning: safetyWarningText
    })).not.toThrow();

    expect(() => incidentAnalysisSchema.parse({
      category: "road_pothole",
      categoryLabelUz: "Yo'l chuquri",
      confidence: 1.2,
      severity: "urgent",
      descriptionUz: "bad",
      departmentCode: "water_supply",
      safetyWarning: null
    })).toThrow();
  });

  it("enforces status transition rules", () => {
    expect(isValidStatusTransition("submitted", "accepted")).toBe(true);
    expect(isValidStatusTransition("accepted", "in_progress")).toBe(true);
    expect(isValidStatusTransition("in_progress", "resolved")).toBe(true);
    expect(isValidStatusTransition("submitted", "resolved")).toBe(false);
    expect(isValidStatusTransition("rejected", "accepted")).toBe(false);
  });
});
