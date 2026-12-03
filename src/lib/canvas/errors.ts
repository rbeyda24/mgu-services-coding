import type { AppErrorPayload, ErrorCode, Result } from "./types";

/** Error with a stable code that the UI can turn into a helpful message. */
export class AppError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message?: string) {
    super(message ?? defaultMessage(code));
    this.name = "AppError";
    this.code = code;
  }
  toPayload(): AppErrorPayload {
    return { code: this.code, message: this.message };
  }
}

export function defaultMessage(code: ErrorCode): string {
  switch (code) {
    case "not_configured":
      return "The app isn't set up yet. Add your Canvas secrets in Lovable.";
    case "unauthorized":
      return "You're signed out. Enter your passcode to continue.";
    case "bad_passcode":
      return "That passcode didn't match.";
    case "token_invalid":
      return "Canvas rejected the access token. It may have expired or been deleted — create a new one in Canvas and update the CANVAS_TOKEN secret.";
    case "forbidden":
      return "Canvas doesn't allow access to this item.";
    case "not_found":
      return "This item couldn't be found in Canvas. It may have been removed or unpublished.";
    case "rate_limited":
      return "Canvas is limiting requests right now. Try again in a minute.";
    case "canvas_down":
      return "Canvas is having trouble right now. Try again shortly.";
    case "unreachable":
      return "Couldn't reach Canvas. Check your connection and try again.";
    case "bad_request":
      return "That request wasn't valid.";
    case "ai_not_configured":
      return "The AI coach isn't turned on yet. Enable Lovable AI for this project, then try again.";
    case "ai_credits":
      return "The AI coach is out of credits. Add credits in Lovable (Settings → Usage), then try again.";
    default:
      return "Something went wrong. Try again.";
  }
}

export function toErrorPayload(error: unknown): AppErrorPayload {
  if (error instanceof AppError) return error.toPayload();
  return { code: "unknown", message: defaultMessage("unknown") };
}

/** Client side: turn a server Result into data or a thrown AppError (for React Query). */
export function unwrap<T>(result: Result<T>): T {
  if (result.ok) return result.data;
  throw new AppError(result.error.code, result.error.message);
}

export function errorCodeOf(error: unknown): ErrorCode {
  if (error instanceof AppError) return error.code;
  if (error instanceof TypeError) return "unreachable"; // fetch failed (offline)
  return "unknown";
}

/** Errors where retrying immediately will not help. */
export function isPermanent(code: ErrorCode): boolean {
  return (
    code === "not_configured" ||
    code === "unauthorized" ||
    code === "bad_passcode" ||
    code === "token_invalid" ||
    code === "forbidden" ||
    code === "not_found" ||
    code === "bad_request" ||
    code === "ai_not_configured" ||
    code === "ai_credits"
  );
}

/**
 * Reads a Canvas id from URL search params. The router turns number-like values
 * ("101") into numbers, so accept both and normalize to a string.
 */
export function searchId(value: unknown): string | undefined {
  const s =
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? String(value) : value;
  return typeof s === "string" && /^[0-9~]{1,40}$/.test(s) ? s : undefined;
}
