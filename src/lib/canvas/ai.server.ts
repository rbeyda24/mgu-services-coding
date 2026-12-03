// Server-only call to Lovable's AI gateway (OpenAI-compatible chat completions).
// LOVABLE_API_KEY is provided by Lovable when Lovable AI is enabled and never
// reaches the browser.
import { AppError } from "./errors";

const DEFAULT_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

/** Overridable for local testing only; production always uses Lovable's gateway. */
function gatewayUrl(): string {
  return process.env["CLASSBOARD_AI_GATEWAY_URL"]?.trim() || DEFAULT_GATEWAY_URL;
}
const DEFAULT_MODEL = "google/gemini-2.5-flash";
const TIMEOUT_MS = 45_000;

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export function aiConfigured(): boolean {
  return !!process.env["LOVABLE_API_KEY"]?.trim();
}

export function aiModel(): string {
  return process.env["CLASSBOARD_AI_MODEL"]?.trim() || DEFAULT_MODEL;
}

export async function chatComplete(
  messages: ChatMessage[],
): Promise<{ text: string; model: string }> {
  const key = process.env["LOVABLE_API_KEY"]?.trim();
  if (!key) throw new AppError("ai_not_configured");
  const model = aiModel();
  let response: Response;
  try {
    response = await fetch(gatewayUrl(), {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, temperature: 0.4 }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new AppError(
      "unreachable",
      "Couldn't reach the AI coach. Check your connection and try again.",
    );
  }
  if (response.status === 429)
    throw new AppError("rate_limited", "The AI coach is busy. Try again in a minute.");
  if (response.status === 402) throw new AppError("ai_credits");
  if (response.status === 401 || response.status === 403) throw new AppError("ai_not_configured");
  if (!response.ok) {
    console.error(
      "[classboard] AI gateway error",
      response.status,
      (await response.text().catch(() => "")).slice(0, 300),
    );
    throw new AppError("unknown", "The AI coach had a problem answering. Try again.");
  }
  let body: { choices?: { message?: { content?: unknown } }[]; model?: string };
  try {
    body = (await response.json()) as typeof body;
  } catch {
    throw new AppError("unknown", "The AI coach sent an answer the app couldn't read.");
  }
  const content = body.choices?.[0]?.message?.content;
  const text = typeof content === "string" ? content.trim() : "";
  if (!text)
    throw new AppError("unknown", "The AI coach didn't return an answer. Try asking another way.");
  return { text, model: typeof body.model === "string" ? body.model : model };
}
