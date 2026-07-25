import { ClientSession, Collection, Db, MongoClient, ObjectId } from "mongodb";
import type { TicketCategory, TicketSeverity, TicketStatus } from "@/lib/tickets/categories";
import { resolveMongoDatabaseName } from "@/lib/mongo-config";

export type UserDocument = {
  _id: ObjectId;
  telegramUserId: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  languageCode: string | null;
  languagePreference?: "uz" | "ru" | null;
  createdAt: Date;
  updatedAt: Date;
};

export type SessionDocument = {
  _id: ObjectId;
  tokenHash: string;
  userId: ObjectId;
  expiresAt: Date;
  createdAt: Date;
};

export type TicketDocument = {
  _id: ObjectId;
  publicTicketId: string;
  idempotencyKey: string;
  userId: ObjectId;
  imageUrl: string;
  storageKey: string;
  imageMimeType?: string | null;
  imageSize?: number | null;
  resolutionImageUrl: string | null;
  latitude: number;
  longitude: number;
  address: string | null;
  category: TicketCategory;
  severity: TicketSeverity;
  departmentCode: string;
  description: string;
  aiDescription: string | null;
  aiConfidence: number | null;
  status: TicketStatus;
  duplicateOfTicketId: ObjectId | null;
  confirmationCount: number;
  adminMessageId: number | null;
  adminGroupChatId?: string | null;
  adminGroupMessageId?: number | null;
  adminDeliveryError: string | null;
  moderationStatus?: "pending_review" | "approved" | "rejected";
  workStatus?: "new" | "accepted" | "assigned" | "in_progress" | "resolved";
  publicationStatus?: "not_published" | "publishing" | "published" | "failed" | null;
  publicationAttempts?: number;
  lastPublicationAttemptAt?: Date | null;
  approvedBy?: string | null;
  approvedAt?: Date | null;
  approvalSource?: "callback" | "reply_text" | null;
  approvedChannelChatId?: string | null;
  approvedChannelMessageId?: number | null;
  approvedChannelMessageType?: "photo" | "text" | null;
  publicationErrorCode?: string | null;
  publicationErrorDescription?: string | null;
  originalReportSnapshot?: Record<string, unknown> | null;
  correctedReportSnapshot?: Record<string, unknown> | null;
  acceptanceNotificationSentAt?: Date | null;
  acceptanceNotificationError?: string | null;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
};

export type TicketStatusEventDocument = {
  _id: ObjectId;
  ticketId: ObjectId;
  previousStatus: TicketStatus | null;
  newStatus: TicketStatus;
  changedBy: "citizen" | "admin" | "system";
  telegramAdminUserId: string | null;
  notificationReservedAt?: Date | null;
  notificationSentAt: Date | null;
  notificationError: string | null;
  createdAt: Date;
};

export type TicketSequenceDocument = {
  _id: ObjectId;
  year: number;
  value: number;
};

export type TelegramUpdateDocument = {
  _id: ObjectId;
  updateId: number;
  processedAt: Date;
};

const globalForMongo = globalThis as unknown as {
  mongoClient?: MongoClient;
  mongoClientPromise?: Promise<MongoClient>;
  mongoIndexesReady?: Promise<void>;
};

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required");

  if (globalForMongo.mongoClient) return globalForMongo.mongoClient;
  if (!globalForMongo.mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 8000
    });
    globalForMongo.mongoClientPromise = client.connect().then((connected) => {
      globalForMongo.mongoClient = connected;
      return connected;
    });
  }
  return globalForMongo.mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(resolveMongoDatabaseName({
    uri: process.env.MONGODB_URI ?? "",
    override: process.env.MONGODB_DB,
    nodeEnv: process.env.NODE_ENV
  }));
}

export async function closeMongoClient(): Promise<void> {
  if (!globalForMongo.mongoClientPromise && !globalForMongo.mongoClient) return;
  const client = globalForMongo.mongoClient ?? await globalForMongo.mongoClientPromise;
  await client?.close();
  delete globalForMongo.mongoClient;
  delete globalForMongo.mongoClientPromise;
  delete globalForMongo.mongoIndexesReady;
}

export async function getCollections() {
  const db = await getDb();
  return {
    users: db.collection<UserDocument>("users"),
    sessions: db.collection<SessionDocument>("sessions"),
    tickets: db.collection<TicketDocument>("tickets"),
    ticketStatusEvents: db.collection<TicketStatusEventDocument>("ticketStatusEvents"),
    ticketSequences: db.collection<TicketSequenceDocument>("ticketSequences"),
    telegramUpdates: db.collection<TelegramUpdateDocument>("telegramUpdates")
  };
}

export async function ensureMongoIndexes(): Promise<void> {
  if (!globalForMongo.mongoIndexesReady) {
    globalForMongo.mongoIndexesReady = createIndexes();
  }
  return globalForMongo.mongoIndexesReady;
}

async function createIndexes() {
  const collections = await getCollections();
  await Promise.all([
    collections.users.createIndex({ telegramUserId: 1 }, { unique: true }),
    collections.sessions.createIndex({ tokenHash: 1 }, { unique: true }),
    collections.sessions.createIndex({ userId: 1 }),
    collections.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    collections.tickets.createIndex({ publicTicketId: 1 }, { unique: true }),
    collections.tickets.createIndex({ userId: 1, idempotencyKey: 1 }, { unique: true }),
    collections.tickets.createIndex({ userId: 1, createdAt: -1 }),
    collections.tickets.createIndex({ status: 1, createdAt: -1 }),
    collections.tickets.createIndex({ idempotencyKey: 1 }),
    collections.tickets.createIndex({ adminGroupChatId: 1, adminGroupMessageId: 1 }, { sparse: true }),
    collections.tickets.createIndex({ publicationStatus: 1, approvedChannelMessageId: 1 }),
    collections.ticketStatusEvents.createIndex({ ticketId: 1, createdAt: 1 }),
    collections.ticketSequences.createIndex({ year: 1 }, { unique: true }),
    collections.telegramUpdates.createIndex({ updateId: 1 }, { unique: true }),
    collections.telegramUpdates.createIndex({ processedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 7 })
  ]);
}

export async function withMongoTransaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
  const client = await getMongoClient();
  const session = client.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    if (result === undefined) throw new Error("MongoDB transaction did not return a result");
    return result;
  } finally {
    await session.endSession();
  }
}

export type MongoCollection<T extends { _id: ObjectId }> = Collection<T>;
