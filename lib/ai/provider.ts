import {
  departmentForCategory,
  departmentsByCategory,
  requiresSafetyWarning,
  safetyWarningText,
  ticketCategories,
  ticketSeverities,
  type TicketCategory,
  type TicketSeverity
} from "@/lib/tickets/categories";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";
import { analyzeRequestSchema, incidentAnalysisSchema, type IncidentAnalysis } from "./schemas";

export const runtime = "nodejs";
const qwenDefaultBaseUrl = "https://dashscope-intl.aliyuncs.com/compatible-mode/v1";

export async function analyzeIncident(input: unknown): Promise<IncidentAnalysis> {
  const parsed = analyzeRequestSchema.parse(input);
  if (env.AI_MOCK_MODE || env.AI_PROVIDER === "mock") return mockAnalysis(parsed.imageUrl, parsed.language);
  if (!env.AI_API_KEY) throw new HttpError(503, "AI_NOT_CONFIGURED", "Vision AI kaliti sozlanmagan");

  if (env.AI_PROVIDER === "qwen") {
    return analyzeWithQwen({
      imageUrl: parsed.imageUrl,
      language: parsed.language,
      ...(parsed.latitude !== undefined ? { latitude: parsed.latitude } : {}),
      ...(parsed.longitude !== undefined ? { longitude: parsed.longitude } : {})
    });
  }

  const image = await fetch(parsed.imageUrl);
  if (!image.ok) throw new HttpError(400, "AI_IMAGE_FETCH_FAILED", "Rasmni AI tahliliga yuklab bo'lmadi");
  const mimeType = image.headers.get("content-type")?.split(";")[0] ?? "image/jpeg";
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    throw new HttpError(400, "AI_IMAGE_TYPE_INVALID", "AI uchun rasm turi qo'llab-quvvatlanmaydi");
  }

  const prompt = buildPrompt(parsed.language, parsed.latitude, parsed.longitude);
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

async function analyzeWithQwen(input: {
  imageUrl: string;
  latitude?: number;
  longitude?: number;
  language: "uz" | "ru";
}): Promise<IncidentAnalysis> {
  const prompt = buildPrompt(input.language, input.latitude, input.longitude);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(`${(env.AI_BASE_URL ?? qwenDefaultBaseUrl).replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.AI_API_KEY}`,
        "content-type": "application/json"
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.AI_MODEL,
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: input.imageUrl } }
          ]
        }],
        temperature: 0.1,
        response_format: { type: "json_object" }
      })
    });
    if (!response.ok) throw new HttpError(502, "AI_PROVIDER_FAILED", "Vision AI javob bermadi");
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const text = payload.choices?.[0]?.message?.content;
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

function mockAnalysis(imageUrl: string, language: "uz" | "ru"): IncidentAnalysis {
  const lower = imageUrl.toLowerCase();
  const category: TicketCategory = lower.includes("water") ? "water_leak" : lower.includes("unclear") ? "other" : "road_pothole";
  const severity = category === "other" ? "low" : "high";
  const department = departmentForCategory(category);
  const descriptionUz = category === "other"
    ? language === "ru"
      ? "На фото муниципальная проблема видна недостаточно ясно. Рекомендуется выбрать категорию вручную."
      : "Rasmda kommunal muammo aniq ko'rinmadi. Muammo turini qo'lda tanlash tavsiya etiladi."
    : language === "ru"
      ? `По фото подготовлено обращение по категории "${department.categoryLabelUz}". Местоположение подтверждается выбранными координатами.`
      : `${department.categoryLabelUz} holati bo'yicha rasm asosida murojaat tayyorlandi. Joylashuv foydalanuvchi tanlagan koordinata bilan tasdiqlanadi.`;
  return incidentAnalysisSchema.parse({
    category,
    categoryLabelUz: department.categoryLabelUz,
    confidence: category === "other" ? 0.38 : 0.88,
    severity,
    descriptionUz,
    departmentCode: department.code,
    safetyWarning: requiresSafetyWarning(category, severity) ? safetyWarningText : null
  });
}

function buildPrompt(language: "uz" | "ru", latitude?: number, longitude?: number): string {
  const location = latitude !== undefined && longitude !== undefined
    ? `Approximate coordinates: ${latitude}, ${longitude}. Do not infer or invent an address.`
    : "No coordinates were provided.";
  const outputLanguage = language === "ru" ? "Russian" : "Uzbek Latin";
  const descriptionExample = language === "ru"
    ? "На автомобильной дороге обнаружена крупная яма."
    : "Avtomobil yo'lida katta chuqur aniqlangan.";
  const categoryList = ticketCategories.join(", ");
  const severityList = ticketSeverities.join(", ");
  const departmentMapping = ticketCategories
    .map((category) => `${category} -> ${departmentsByCategory[category].code} (${departmentsByCategory[category].categoryLabelUz})`)
    .join("\n");
  return `You are a municipal infrastructure incident classification assistant.

Analyze the supplied image and optional location context.
${location}

Requested citizen language: ${language}.
The value of "descriptionUz" is a legacy API field name. Its text MUST be written in ${outputLanguage}.
- If language is "uz", write natural Uzbek Latin.
- If language is "ru", write natural Russian.
- Do not mix Uzbek and Russian in the description.

Return valid JSON only:
{
  "category": "road_pothole",
  "categoryLabelUz": "Yo'l chuquri",
  "confidence": 0.92,
  "severity": "high",
  "descriptionUz": "${descriptionExample}",
  "departmentCode": "road_maintenance",
  "safetyWarning": null
}

Rules:
- Select exactly one supported category from this list: ${categoryList}.
- Estimate severity from this list only: ${severityList}.
- Use exactly this category-to-department mapping:
${departmentMapping}
- Write the official description in the requested citizen language.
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
  const severity = normalizeSeverity(value.severity);
  const confidence = normalizeConfidence(value.confidence);
  const safetyWarning = isTicketSeverity(severity) && requiresSafetyWarning(category, severity)
    ? safetyWarningText
    : value.safetyWarning ?? value.safety_warning ?? null;
  return {
    category,
    categoryLabelUz: department.categoryLabelUz,
    confidence,
    severity,
    descriptionUz: value.descriptionUz ?? value.description_uz,
    departmentCode: department.code,
    safetyWarning
  };
}

function normalizeSeverity(value: unknown): TicketSeverity | unknown {
  if (typeof value !== "string") return value;
  const normalized = value.trim().toLowerCase();
  return (ticketSeverities as readonly string[]).includes(normalized) ? normalized as TicketSeverity : value;
}

function normalizeConfidence(value: unknown): number {
  const confidence = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(confidence)) return Number.NaN;
  return Math.min(1, Math.max(0, confidence));
}

function isTicketSeverity(value: unknown): value is TicketSeverity {
  return typeof value === "string" && (ticketSeverities as readonly string[]).includes(value);
}
