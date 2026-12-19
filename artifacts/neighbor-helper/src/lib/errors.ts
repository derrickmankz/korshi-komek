/** Достаёт понятное сообщение об ошибке из ответа API (поле error) или из самого исключения. */
export function errorMessage(err: unknown, fallback = "Что-то пошло не так"): string {
  if (err && typeof err === "object") {
    const data = (err as { data?: unknown }).data;
    if (data && typeof data === "object" && "error" in data) {
      const msg = (data as { error?: unknown }).error;
      if (typeof msg === "string" && msg) return msg;
    }
    const message = (err as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}
