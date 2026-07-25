import { ObjectId } from "mongodb";
import { ensureMongoIndexes, getCollections, type UserDocument } from "@/lib/db";
import { isBotLocale, type BotLocale } from "./onboarding";

export type TelegramBotUserProfile = {
  telegramUserId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  languageCode: string | null;
};

export async function upsertTelegramBotUser(profile: TelegramBotUserProfile): Promise<UserDocument> {
  await ensureMongoIndexes();
  const { users } = await getCollections();
  const now = new Date();
  const user = await users.findOneAndUpdate(
    { telegramUserId: profile.telegramUserId },
    {
      $set: {
        firstName: profile.firstName,
        lastName: profile.lastName,
        username: profile.username,
        languageCode: profile.languageCode,
        updatedAt: now
      },
      $setOnInsert: {
        _id: new ObjectId(),
        telegramUserId: profile.telegramUserId,
        languagePreference: null,
        createdAt: now
      }
    },
    { upsert: true, returnDocument: "after" }
  );
  if (!user) throw new Error("Telegram bot user upsert failed");
  return user;
}

export async function setTelegramLanguagePreference(profile: TelegramBotUserProfile, locale: BotLocale): Promise<void> {
  await ensureMongoIndexes();
  const { users } = await getCollections();
  const now = new Date();
  await users.updateOne(
    { telegramUserId: profile.telegramUserId },
    languagePreferenceUpdate(profile, locale, now),
    { upsert: true }
  );
}

export function savedLanguagePreference(user: Pick<UserDocument, "languagePreference" | "languageCode"> | null): BotLocale | null {
  if (isBotLocale(user?.languagePreference)) return user.languagePreference;
  return null;
}

export function languagePreferenceUpdate(profile: TelegramBotUserProfile, locale: BotLocale, now: Date) {
  return {
    $set: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      username: profile.username,
      languageCode: profile.languageCode,
      languagePreference: locale,
      updatedAt: now
    },
    $setOnInsert: {
      _id: new ObjectId(),
      telegramUserId: profile.telegramUserId,
      createdAt: now
    }
  };
}
