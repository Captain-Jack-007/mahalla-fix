import { describe, expect, it } from "vitest";
import { parseStatusCallback } from "../../lib/telegram/callbacks";

describe("Telegram callbacks", () => {
  it("strictly parses valid status callbacks", () => {
    expect(parseStatusCallback("ticket_status:MF-2026-000123:accepted")).toEqual({
      publicTicketId: "MF-2026-000123",
      status: "accepted"
    });
  });

  it("rejects malformed callbacks", () => {
    expect(() => parseStatusCallback("ticket_status:abc:accepted")).toThrow();
    expect(() => parseStatusCallback("ticket_status:MF-2026-000123:done")).toThrow();
  });
});
