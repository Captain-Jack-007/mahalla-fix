import { departmentForCategory, requiresSafetyWarning, safetyWarningText, ticketCategories, type TicketCategory } from "@/lib/tickets/categories";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";
import { analyzeRequestSchema, incidentAnalysisSchema, type IncidentAnalysis } from "./schemas";

export const runtime = "nodejs";

export async function analyzeIncident(input: unknown): Promise<IncidentAnalysis> {
  const parsed = analyzeRequestSchema.parse(input);
  if (env.AI_MOCK_MODE || env.AI_PROVIDER === "mock") return mockAnalysis(parsed.imageUrl);
  if (!env.AI_API_KEY) throw new HttpError(503, "AI_NOT_CONFIGURED", "Vision AI kaliti sozlanmagan");

  const image = await fetch(parsed.imageUrl);
  if (!image.ok) throw new HttpError(400, "AI_IMAGE_FETCH_FAILED", "Rasmni AI tahliliga yuklab bo'lmadi");
  const mimeType = image.headers.get("content-type")?.split(";")[0] ?? "image/jpeg";
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    throw new HttpError(400, "AI_IMAGE_TYPE_INVALID", "AI uchun rasm turi qo'llab-quvvatlanmaydi");
  }

  const prompt = buildPrompt(parsed.latitude, parsed.longitude);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.AI_MODEL)}:generateContent?key=${encodeURIComponent(env.AI_API_KEY)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: Buffer.from(await image.arrayBuffer()).toString("base64") } }
          ]
        }],
        generationConfig: { temperature: 0.1, responseMimeType: "application/json" }
      })
    });
    if (!response.ok) throw new HttpError(502, "AI_PROVIDER_FAILED", "Vision AI javob bermadi");
    const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = payload.candidates?.[0]?.content?.parts?.find((part) => typeof part.text === "string")?.text;
    if (!text) throw new HttpError(502, "AI_EMPTY_RESPONSE", "Vision AI bo'sh javob qaytardi");
    return incidentAnalysisSchema.parse(repairAiJson(text));
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new HttpError(504, "AI_TIMEOUT", "AI tahlili vaqt chegarasidan oshdi");
    }
    throw new HttpError(502, "AI_INVALID_RESPONSE", "AI javobi noto'g'ri formatda");
  } finally {
    clearTimeout(timeout);
  }
}

function mockAnalysis(imageUrl: string): IncidentAnalysis {
  const lower = imageUrl.toLowerCase();
  const category: TicketCategory = lower.includes("water") ? "water_leak" : lower.includes("unclear") ? "other" : "road_pothole";
  const severity = category === "other" ? "low" : "high";
  const department = departmentForCategory(category);
  return incidentAnalysisSchema.parse({
    category,
    categoryLabelUz: department.categoryLabelUz,
    confidence: category === "other" ? 0.38 : 0.88,
    severity,
    descriptionUz: category === "other"
      ? "Rasmda kommunal muammo aniq ko'rinmadi. Muammo turini qo'lda tanlash tavsiya etiladi."
      : `${department.categoryLabelUz} holati bo'yicha rasm asosida murojaat tayyorlandi. Joylashuv foydalanuvchi tanlagan koordinata bilan tasdiqlanadi.`,
    departmentCode: department.code,
    safetyWarning: requiresSafetyWarning(category, severity) ? safetyWarningText : null
  });
}

function buildPrompt(latitude?: number, longitude?: number): string {
  const location = latitude !== undefined && longitude !== undefined
    ? `Approximate coordinates: ${latitude}, ${longitude}. Do not infer or invent an address.`
    : "No coordinates were provided.";
  return `You are a municipal infrastructure incident classification assistant.

Analyze the supplied image and optional location context.
${location}

Return valid JSON only:
{
  "category": "road_pothole",
  "categoryLabelUz": "Yo'l chuquri",
  "confidence": 0.92,
  "severity": "high",
  "descriptionUz": "Avtomobil yo'lida katta chuqur aniqlangan.",
  "departmentCode": "road_maintenance",
  "safetyWarning": null
}

Rules:
- Select exactly one supported category.
- Estimate severity as critical, high, medium, or low.
- Write Uzbek Latin official description.
- Department code must match the category mapping.
- Do not invent address, cause, affected people, legal conclusion, cost, deadline, responsible person, or emergency-service action.
- If unclear or unrelated, return other with low confidence.`;
}

function repairAiJson(text: string): unknown {
  const raw = text.trim().startsWith("```")
    ? text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : text.trim();
  const value = JSON.parse(raw) as Record<string, unknown>;
  const category = typeof value.category === "string" && (ticketCategories as readonly string[]).includes(value.category)
    ? value.category as TicketCategory
    : "other";
  const department = departmentForCategory(category);
  return {
    category,
    categoryLabelUz: value.categoryLabelUz ?? value.category_label_uz ?? department.categoryLabelUz,
    confidence: typeof value.confidence === "number" ? value.confidence : Number(value.confidence),
    severity: value.severity,
    descriptionUz: value.descriptionUz ?? value.description_uz,
    departmentCode: value.departmentCode ?? value.department ?? department.code,
    safetyWarning: value.safetyWarning ?? value.safety_warning ?? null
  };
}
