import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "../../features/reporting/api-client";

describe("apiRequest", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("includes credentials and maps route-handler error fields to client error codes", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      error: "TELEGRAM_INIT_DATA_MISSING",
      message: "Telegram initData yuborilishi kerak"
    }), { status: 400 }));

    await expect(apiRequest("/api/auth/telegram", { method: "POST", body: "{}" })).rejects.toMatchObject({
      code: "TELEGRAM_INIT_DATA_MISSING",
      message: "Telegram initData yuborilishi kerak"
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/telegram", expect.objectContaining({
      credentials: "include"
    }));
  });
});
