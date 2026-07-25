import { z } from "zod";
import { departmentForCategory, ticketCategorySchema, ticketSeveritySchema } from "./categories";

export const createTicketSchema = z.object({
  idempotencyKey: z.string().min(12).max(128),
  imageUrl: z.string().min(1),
  storageKey: z.string().min(1),
  imageMimeType: z.enum(["image/jpeg", "image/png", "image/webp"]).nullable().optional(),
  imageSize: z.number().int().positive().max(10 * 1024 * 1024).nullable().optional(),
  latitude: z.number().gte(-90).lte(90),
  longitude: z.number().gte(-180).lte(180),
  address: z.string().max(300).nullable().optional(),
  category: ticketCategorySchema,
  severity: ticketSeveritySchema,
  departmentCode: z.string().min(2).max(80),
  description: z.string().min(10).max(2000),
  aiDescription: z.string().max(2000).nullable().optional(),
  aiConfidence: z.number().min(0).max(1).nullable().optional()
}).superRefine((value, ctx) => {
  if (value.departmentCode !== departmentForCategory(value.category).code) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["departmentCode"], message: "Department does not match selected category" });
  }
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
