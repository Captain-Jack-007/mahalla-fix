import crypto from "node:crypto";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";
import { ensureMongoIndexes, getCollections, type UserDocument } from "@/lib/db";
import type { ValidatedTelegramUser } from "./validate-init-data";

export type AuthenticatedUser = {
  id: string;
  telegramUserId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  languageCode: string | null;
};

export async function upsertTelegramUser(input: ValidatedTelegramUser) {
  await ensureMongoIndexes();
  const { users } = await getCollections();
  const now = new Date();
  const user = await users.findOneAndUpdate(
    { telegramUserId: input.telegramUserId },
    {
      $set: {
        firstName: input.firstName,
        lastName: input.lastName,
        username: input.username,
        languageCode: input.languageCode,
        updatedAt: now
      },
      $setOnInsert: {
        _id: new ObjectId(),
        telegramUserId: input.telegramUserId,
        createdAt: now
      }
    },
    { upsert: true, returnDocument: "after" }
  );
  if (!user) {
    throw new HttpError(503, "USER_UPSERT_FAILED", "Foydalanuvchi sessiyasini yaratib bo'lmadi");
  }
  return toAuthenticatedUser(user);
}

export async function issueSession(userId: string): Promise<string> {
  await ensureMongoIndexes();
  const userObjectId = parseObjectId(userId);
  const token = crypto.randomBytes(32).toString("base64url");
  const now = new Date();
  const { sessions } = await getCollections();
  await sessions.insertOne({
    _id: new ObjectId(),
    userId: userObjectId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + env.TELEGRAM_AUTH_MAX_AGE_SECONDS * 1000),
    createdAt: now
  });
  return token;
}

export async function authenticateToken(token: string): Promise<AuthenticatedUser | null> {
  await ensureMongoIndexes();
  const { sessions, users } = await getCollections();
  const session = await sessions.findOne({ tokenHash: hashToken(token) });
  if (!session || session.expiresAt.getTime() < Date.now()) return null;
  const user = await users.findOne({ _id: session.userId });
  return user ? toAuthenticatedUser(user) : null;
}

export async function requireUserFromRequest(request: Request): Promise<AuthenticatedUser> {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : (await cookies()).get("mahalla_session")?.value;
  if (!token) throw new HttpError(401, "AUTH_REQUIRED", "Telegram sessiyasi topilmadi");
  const user = await authenticateToken(token);
  if (!user) throw new HttpError(401, "AUTH_INVALID", "Telegram sessiyasi haqiqiy emas yoki eskirgan");
  return user;
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function parseObjectId(value: string): ObjectId {
  if (!ObjectId.isValid(value)) throw new HttpError(401, "AUTH_INVALID", "Telegram sessiyasi haqiqiy emas yoki eskirgan");
  return new ObjectId(value);
}

function toAuthenticatedUser(user: UserDocument): AuthenticatedUser {
  return {
    id: user._id.toString(),
    telegramUserId: user.telegramUserId,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    languageCode: user.languageCode
  };
}
