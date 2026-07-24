"use client";

export type ApiError = { message: string; code: string };

export async function apiRequest<T>(path: string, options: RequestInit & { token?: string } = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.token) headers.set("authorization", `Bearer ${options.token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(path, { ...options, headers });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as ApiError | null;
    throw { message: payload?.message ?? "So'rov bajarilmadi", code: payload?.code ?? "REQUEST_FAILED" } satisfies ApiError;
  }
  return response.json() as Promise<T>;
}
