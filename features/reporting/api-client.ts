"use client";

export type ApiError = { message: string; code: string };
type ApiErrorPayload = { message?: string; code?: string; error?: string };

export async function apiRequest<T>(path: string, options: RequestInit & { token?: string } = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.token) headers.set("authorization", `Bearer ${options.token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(path, { ...options, headers, credentials: "include" });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as ApiErrorPayload | null;
    throw { message: payload?.message ?? "So'rov bajarilmadi", code: payload?.code ?? payload?.error ?? "REQUEST_FAILED" } satisfies ApiError;
  }
  return response.json() as Promise<T>;
}
