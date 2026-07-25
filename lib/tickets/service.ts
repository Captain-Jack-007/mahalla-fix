import { ClientSession, MongoServerError, ObjectId } from "mongodb";
import {
  ensureMongoIndexes,
  getCollections,
  type TicketDocument,
  type TicketStatusEventDocument,
  withMongoTransaction
} from "@/lib/db";
import { HttpError } from "@/lib/http";
import { notifyCitizenStatus, sendAdminTicketMessage } from "@/lib/telegram/notifications";
import {
  departmentForCategory,
  formatPublicTicketId,
  ticketCategorySchema,
  ticketSeveritySchema,
  ticketStatusSchema,
  type TicketStatus
} from "./categories";
import { createTicketSchema, type CreateTicketInput } from "./schemas";
import { isValidStatusTransition } from "./status-machine";

type TicketWithEvents = TicketDocument & { statusEvents?: TicketStatusEventDocument[] };

type StatusUpdateResult =
  | {
      ticket: TicketDocument;
      ownerTelegramUserId: string;
      changed: true;
      eventId: string;
      reason: "changed";
    }
  | {
      ticket: TicketDocument;
      ownerTelegramUserId: string;
      changed: false;
      eventId: null;
      reason: "duplicate" | "invalid_transition";
    };

export async function createTicket(userId: string, input: CreateTicketInput) {
  await ensureMongoIndexes();
  const data = createTicketSchema.parse(input);
  const userObjectId = parseObjectId(userId, "AUTH_INVALID");
  const collections = await getCollections();

  const existing = await findTicketByIdempotencyKey(userObjectId, data.idempotencyKey);
  if (existing) return { ticket: existing, idempotent: true };

  let ticket: TicketWithEvents;
  try {
    ticket = await withMongoTransaction(async (session) => {
      const idempotentTicket = await findTicketByIdempotencyKey(userObjectId, data.idempotencyKey, session);
      if (idempotentTicket) return idempotentTicket;

      const now = new Date();
      const ticketDocument: TicketDocument = {
        _id: new ObjectId(),
        publicTicketId: await generatePublicTicketId(session),
        idempotencyKey: data.idempotencyKey,
        userId: userObjectId,
        imageUrl: data.imageUrl,
        storageKey: data.storageKey,
        imageMimeType: data.imageMimeType ?? null,
        imageSize: data.imageSize ?? null,
        resolutionImageUrl: null,
        latitude: data.latitude,
        longitude: data.longitude,
        address: data.address ?? null,
        category: data.category,
        severity: data.severity,
        departmentCode: data.departmentCode,
        description: data.description,
        aiDescription: data.aiDescription ?? null,
        aiConfidence: data.aiConfidence ?? null,
        status: "submitted",
        duplicateOfTicketId: null,
        confirmationCount: 0,
        adminMessageId: null,
        adminDeliveryError: null,
        createdAt: now,
        updatedAt: now,
        resolvedAt: null
      };
      const initialEvent: TicketStatusEventDocument = {
        _id: new ObjectId(),
        ticketId: ticketDocument._id,
        previousStatus: null,
        newStatus: "submitted",
        changedBy: "citizen",
        telegramAdminUserId: null,
        notificationReservedAt: null,
        notificationSentAt: null,
        notificationError: null,
        createdAt: now
      };

      await collections.tickets.insertOne(ticketDocument, { session });
      await collections.ticketStatusEvents.insertOne(initialEvent, { session });
      return { ...ticketDocument, statusEvents: [initialEvent] };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const idempotentTicket = await findTicketByIdempotencyKey(userObjectId, data.idempotencyKey);
      if (idempotentTicket) return { ticket: idempotentTicket, idempotent: true };
    }
    throw error;
  }

  const category = ticketCategorySchema.parse(ticket.category);
  const delivery = await sendAdminTicketMessage({
    publicTicketId: ticket.publicTicketId,
    imageUrl: ticket.imageUrl,
    category,
    severity: ticketSeveritySchema.parse(ticket.severity),
    description: ticket.description,
    aiConfidence: ticket.aiConfidence,
    address: ticket.address,
    latitude: ticket.latitude,
    longitude: ticket.longitude,
    createdAt: ticket.createdAt,
    status: "submitted"
  });

  await collections.tickets.updateOne(
    { _id: ticket._id },
    {
      $set: {
        adminMessageId: delivery.messageId,
        adminDeliveryError: delivery.error,
        updatedAt: new Date()
      }
    }
  );
  const updated = await findTicketById(ticket._id);
  return { ticket: updated ?? ticket, idempotent: false };
}

export async function listUserTickets(userId: string) {
  await ensureMongoIndexes();
  const userObjectId = parseObjectId(userId, "AUTH_INVALID");
  const { tickets } = await getCollections();
  const rows = await tickets.find({ userId: userObjectId }).sort({ createdAt: -1 }).toArray();
  return Promise.all(rows.map((ticket) => attachStatusEvents(ticket)));
}

export async function getUserTicket(userId: string, publicTicketId: string) {
  await ensureMongoIndexes();
  const userObjectId = parseObjectId(userId, "AUTH_INVALID");
  const { tickets } = await getCollections();
  const ticket = await tickets.findOne({ userId: userObjectId, publicTicketId });
  if (!ticket) throw new HttpError(404, "TICKET_NOT_FOUND", "Ticket topilmadi");
  return attachStatusEvents(ticket);
}

export async function updateTicketStatus(input: {
  publicTicketId: string;
  requestedStatus: TicketStatus;
  telegramAdminUserId: string;
}): Promise<StatusUpdateResult> {
  await ensureMongoIndexes();
  const requestedStatus = ticketStatusSchema.parse(input.requestedStatus);
  const collections = await getCollections();

  return withMongoTransaction(async (session) => {
    const ticket = await collections.tickets.findOne({ publicTicketId: input.publicTicketId }, { session });
    if (!ticket) throw new HttpError(404, "TICKET_NOT_FOUND", "Ticket topilmadi");

    const owner = await collections.users.findOne({ _id: ticket.userId }, { projection: { telegramUserId: 1 }, session });
    if (!owner) throw new HttpError(503, "TICKET_OWNER_MISSING", "Ticket egasi topilmadi");

    const currentStatus = ticketStatusSchema.parse(ticket.status);
    if (currentStatus === requestedStatus) {
      return {
        ticket,
        ownerTelegramUserId: owner.telegramUserId,
        changed: false,
        eventId: null,
        reason: "duplicate" as const
      };
    }
    if (!isValidStatusTransition(currentStatus, requestedStatus)) {
      return {
        ticket,
        ownerTelegramUserId: owner.telegramUserId,
        changed: false,
        eventId: null,
        reason: "invalid_transition" as const
      };
    }

    const now = new Date();
    const updated = await collections.tickets.findOneAndUpdate(
      { _id: ticket._id, status: currentStatus },
      {
        $set: {
          status: requestedStatus,
          updatedAt: now,
          resolvedAt: requestedStatus === "resolved" ? now : ticket.resolvedAt
        }
      },
      { returnDocument: "after", session }
    );
    if (!updated) {
      const latest = await collections.tickets.findOne({ _id: ticket._id }, { session });
      if (latest?.status === requestedStatus) {
        return {
          ticket: latest,
          ownerTelegramUserId: owner.telegramUserId,
          changed: false,
          eventId: null,
          reason: "duplicate" as const
        };
      }
      return {
        ticket: latest ?? ticket,
        ownerTelegramUserId: owner.telegramUserId,
        changed: false,
        eventId: null,
        reason: "invalid_transition" as const
      };
    }

    const event: TicketStatusEventDocument = {
      _id: new ObjectId(),
      ticketId: ticket._id,
      previousStatus: currentStatus,
      newStatus: requestedStatus,
      changedBy: "admin",
      telegramAdminUserId: input.telegramAdminUserId,
      notificationReservedAt: null,
      notificationSentAt: null,
      notificationError: null,
      createdAt: now
    };
    await collections.ticketStatusEvents.insertOne(event, { session });

    return {
      ticket: updated,
      ownerTelegramUserId: owner.telegramUserId,
      changed: true,
      eventId: event._id.toString(),
      reason: "changed" as const
    };
  });
}

export async function notifyStatusChange(result: StatusUpdateResult) {
  if (!result.changed) return { sent: false, skipped: true, error: null };
  await ensureMongoIndexes();
  const eventObjectId = parseObjectId(result.eventId, "STATUS_EVENT_INVALID");
  const { ticketStatusEvents } = await getCollections();
  const now = new Date();
  const staleReservationCutoff = new Date(now.getTime() - 5 * 60 * 1000);
  const event = await ticketStatusEvents.findOneAndUpdate(
    {
      _id: eventObjectId,
      notificationSentAt: null,
      $or: [
        { notificationReservedAt: null },
        { notificationReservedAt: { $exists: false } },
        { notificationReservedAt: { $lt: staleReservationCutoff } }
      ]
    },
    { $set: { notificationReservedAt: now } },
    { returnDocument: "after" }
  );
  if (!event) return { sent: false, skipped: true, error: null };

  const status = ticketStatusSchema.parse(event.newStatus);
  const notification = await notifyCitizenStatus(result.ownerTelegramUserId, result.ticket.publicTicketId, status);
  await ticketStatusEvents.updateOne(
    { _id: event._id },
    {
      $set: {
        notificationReservedAt: null,
        notificationSentAt: notification.sent ? new Date() : null,
        notificationError: notification.error
      }
    }
  );
  return { sent: notification.sent, skipped: false, error: notification.error };
}

async function findTicketByIdempotencyKey(userId: ObjectId, idempotencyKey: string, session?: ClientSession) {
  const { tickets } = await getCollections();
  const ticket = await tickets.findOne({ userId, idempotencyKey }, session ? { session } : undefined);
  return ticket ? attachStatusEvents(ticket, session) : null;
}

async function findTicketById(ticketId: ObjectId) {
  const { tickets } = await getCollections();
  const ticket = await tickets.findOne({ _id: ticketId });
  return ticket ? attachStatusEvents(ticket) : null;
}

async function attachStatusEvents(ticket: TicketDocument, session?: ClientSession): Promise<TicketWithEvents> {
  const { ticketStatusEvents } = await getCollections();
  const statusEvents = await ticketStatusEvents.find({ ticketId: ticket._id }, session ? { session } : undefined).sort({ createdAt: 1 }).toArray();
  return { ...ticket, statusEvents };
}

async function generatePublicTicketId(session: ClientSession) {
  const year = new Date().getFullYear();
  const { ticketSequences } = await getCollections();
  const sequence = await ticketSequences.findOneAndUpdate(
    { year },
    { $inc: { value: 1 }, $setOnInsert: { _id: new ObjectId(), year } },
    { upsert: true, returnDocument: "after", session }
  );
  if (!sequence) throw new HttpError(503, "PUBLIC_ID_FAILED", "Ticket raqamini yaratib bo'lmadi");
  return formatPublicTicketId(year, sequence.value);
}

export function ticketToDto(ticket: TicketWithEvents) {
  const category = ticketCategorySchema.parse(ticket.category);
  return {
    id: ticket._id.toString(),
    publicTicketId: ticket.publicTicketId,
    imageUrl: ticket.imageUrl,
    imageMimeType: ticket.imageMimeType ?? null,
    imageSize: ticket.imageSize ?? null,
    latitude: ticket.latitude,
    longitude: ticket.longitude,
    address: ticket.address,
    category,
    categoryLabelUz: departmentForCategory(category).categoryLabelUz,
    severity: ticketSeveritySchema.parse(ticket.severity),
    departmentCode: ticket.departmentCode,
    departmentNameUz: departmentForCategory(category).nameUz,
    description: ticket.description,
    aiDescription: ticket.aiDescription,
    aiConfidence: ticket.aiConfidence,
    status: ticketStatusSchema.parse(ticket.status),
    adminDeliveryError: ticket.adminDeliveryError,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
    statusEvents: ticket.statusEvents?.map((event) => ({
      id: event._id.toString(),
      previousStatus: event.previousStatus,
      newStatus: event.newStatus,
      changedBy: event.changedBy,
      createdAt: event.createdAt.toISOString()
    })) ?? []
  };
}

function parseObjectId(value: string, code: string): ObjectId {
  if (!ObjectId.isValid(value)) throw new HttpError(401, code, "Sessiya identifikatori haqiqiy emas");
  return new ObjectId(value);
}

function isDuplicateKeyError(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === 11000;
}
