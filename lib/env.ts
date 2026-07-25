import { z } from "zod";
import { mongoUriHasDatabaseName } from "@/lib/mongo-config";

const booleanFromEnv = z.preprocess(parseEnvBoolean, z.boolean());

export function parseEnvBoolean(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  return value;
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  TELEGRAM_WEBHOOK_URL: z.string().url().optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_BOT_USERNAME: z.string().optional(),
  TELEGRAM_ADMIN_CHAT_ID: z.string().optional(),
  TELEGRAM_ADMIN_USER_IDS: z.string().default(""),
  TELEGRAM_APPROVED_CHANNEL_ID: z.string().optional(),
  TELEGRAM_AUTH_MAX_AGE_SECONDS: z.coerce.number().int().positive().default(86400),
  MONGODB_URI: z.string().optional(),
  MONGODB_DB: z.string().optional(),
  AI_PROVIDER: z.enum(["qwen", "gemini", "mock"]).default("qwen"),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default("qwen-vl-plus"),
  AI_BASE_URL: z.string().url().optional(),
  AI_MOCK_MODE: booleanFromEnv.default(false),
  SESSION_SECRET: z.string().optional(),
  ENABLE_DEV_AUTH_MOCK: booleanFromEnv.default(false),
  DEV_AUTH_TELEGRAM_USER_ID: z.string().default("777000"),
  STORAGE_PROVIDER: z.enum(["vercel_blob"]).default("vercel_blob"),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024)
});

export const env = envSchema.parse(process.env);

export class ProductionConfigError extends Error {
  constructor(public readonly missingKeys: string[]) {
    super(`Missing or unsafe production configuration: ${missingKeys.join(", ")}`);
  }
}

export function assertProductionReady() {
  if (env.NODE_ENV !== "production") return;
  const missing: string[] = [];
  if (!env.MONGODB_URI || !/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI)) missing.push("MONGODB_URI=mongodb+srv://...");
  if (!env.MONGODB_DB?.trim() && !mongoUriHasDatabaseName(env.MONGODB_URI)) missing.push("MONGODB_URI database path or MONGODB_DB");
  if (!env.TELEGRAM_BOT_TOKEN) missing.push("TELEGRAM_BOT_TOKEN");
  if (!env.TELEGRAM_WEBHOOK_SECRET) missing.push("TELEGRAM_WEBHOOK_SECRET");
  if (!env.TELEGRAM_ADMIN_CHAT_ID) missing.push("TELEGRAM_ADMIN_CHAT_ID");
  if (!env.TELEGRAM_ADMIN_USER_IDS) missing.push("TELEGRAM_ADMIN_USER_IDS");
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) missing.push("SESSION_SECRET");
  if (env.ENABLE_DEV_AUTH_MOCK) missing.push("ENABLE_DEV_AUTH_MOCK=false");
  if (env.AI_MOCK_MODE) missing.push("AI_MOCK_MODE=false");
  if ((env.AI_PROVIDER === "qwen" || env.AI_PROVIDER === "gemini") && !env.AI_API_KEY) missing.push("AI_API_KEY");
  if (missing.length) throw new ProductionConfigError(missing);
}

export function adminUserIdSet(): Set<string> {
  return parseAdminUserIds(env.TELEGRAM_ADMIN_USER_IDS);
}

export function parseAdminUserIds(value: string): Set<string> {
  return new Set(value.split(",").map((part) => part.trim()).filter(Boolean));
}
