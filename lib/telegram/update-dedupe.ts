export function shouldSuppressTelegramUpdate(existingUpdate: unknown): boolean {
  return Boolean(existingUpdate);
}
