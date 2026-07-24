import { z } from "zod";
import { departmentForCategory, ticketCategorySchema, ticketSeveritySchema } from "@/lib/tickets/categories";

export const incidentAnalysisSchema = z.object({
  category: ticketCategorySchema,
  categoryLabelUz: z.string().min(2).max(120),
  confidence: z.number().min(0).max(1),
  severity: ticketSeveritySchema,
  descriptionUz: z.string().min(10).max(1200),
  departmentCode: z.string().min(2).max(80),
  safetyWarning: z.string().min(5).max(500).nullable()
}).superRefine((value, ctx) => {
  if (value.departmentCode !== departmentForCategory(value.category).code) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["departmentCode"],
      message: "Department does not match category"
    });
  }
});

export type IncidentAnalysis = z.infer<typeof incidentAnalysisSchema>;

export const analyzeRequestSchema = z.object({
  imageUrl: z.string().url(),
  latitude: z.number().gte(-90).lte(90).optional(),
  longitude: z.number().gte(-180).lte(180).optional(),
  language: z.enum(["uz", "ru"]).default("uz")
});
