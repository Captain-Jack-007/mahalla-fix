import { beforeEach, describe, expect, it, vi } from "vitest";

const callTelegramMock = vi.hoisted(() => vi.fn());

vi.mock("../../lib/telegram/bot-api", () => ({
  callTelegram: callTelegramMock,
  escapeHtml: (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}));

describe("approved-channel publication", () => {
  beforeEach(() => {
    vi.resetModules();
    callTelegramMock.mockReset();
  });

  it("falls back from sendPhoto to sendMessage and returns the text message id", async () => {
    callTelegramMock
      .mockResolvedValueOnce({ ok: false, error_code: 400, description: "Bad Request: wrong file identifier" })
      .mockResolvedValueOnce({ ok: true, result: { message_id: 777 } });

    const { publishApprovedTicketToChannel } = await import("../../lib/telegram/notifications");
    const result = await publishApprovedTicketToChannel({
      chatId: "-100approved",
      status: "accepted",
      ticket: {
        publicTicketId: "MF-2026-000124",
        imageUrl: "https://blob.vercel-storage.com/report.jpg",
        category: "road_pothole",
        severity: "high",
        description: "Yo'l qoplamasi buzilgan.",
        aiConfidence: 0.9,
        address: null,
        latitude: 41.3,
        longitude: 69.2,
        createdAt: new Date("2026-07-25T00:00:00.000Z")
      }
    });

    expect(callTelegramMock).toHaveBeenNthCalledWith(1, "sendPhoto", expect.objectContaining({
      chat_id: "-100approved",
      photo: "https://blob.vercel-storage.com/report.jpg"
    }));
    expect(callTelegramMock).toHaveBeenNthCalledWith(2, "sendMessage", expect.objectContaining({
      chat_id: "-100approved",
      text: expect.stringContaining("📷 Rasm: https://blob.vercel-storage.com/report.jpg")
    }));
    expect(result).toEqual({
      ok: true,
      messageId: 777,
      messageType: "text",
      errorCode: null,
      errorDescription: null
    });
  });
});
