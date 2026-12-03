// Server-only Canvas REST client. The access token never leaves the server.
import { AppError } from "./errors";

const TIMEOUT_MS = 15_000;
const MAX_PAGES = 20;

export type CanvasConfig = { baseUrl: string; token: string };

/** Normalizes "school.instructure.com", "https://school.instructure.com/" etc. to an https origin. */
export function normalizeBaseUrl(raw: string | undefined | null): string | null {
  const value = raw?.trim();
  if (!value) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !local) return null;
  return url.origin;
}

export function readCanvasEnv(): { baseUrl: string | null; token: string | null } {
  const token = process.env["CANVAS_TOKEN"]?.trim() || null;
  return { baseUrl: normalizeBaseUrl(process.env["CANVAS_BASE_URL"]), token };
}

export function getCanvasConfig(): CanvasConfig {
  const { baseUrl, token } = readCanvasEnv();
  if (!baseUrl || !token) throw new AppError("not_configured");
  return { baseUrl, token };
}

/** Parses an RFC 5988 Link header and returns the rel="next" URL, if any. */
export function parseNextLink(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(",")) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="?([^";]+)"?/i);
    if (match?.[1] && match[2]?.toLowerCase() === "next") return match[1];
  }
  return null;
}

type Params = Record<string, string | number | boolean | (string | number)[] | undefined>;

export function buildUrl(baseUrl: string, path: string, params: Params = {}): string {
  const url = new URL(path.startsWith("/api/") ? path : `/api/v1${path}`, baseUrl);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) value.forEach((v) => url.searchParams.append(key, String(v)));
    else url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function mapStatus(status: number, body: string, headers: Headers): AppError {
  if (status === 401) return new AppError("token_invalid");
  if (status === 403) {
    if (/rate limit/i.test(body)) return new AppError("rate_limited");
    return new AppError("forbidden");
  }
  if (status === 404) return new AppError("not_found");
  if (status === 429) return new AppError("rate_limited");
  if (status === 400 || status === 422) return new AppError("bad_request");
  if (status >= 500) return new AppError("canvas_down");
  void headers;
  return new AppError("unknown", `Canvas returned an unexpected response (${status}).`);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function requestOnce(url: string, config: CanvasConfig): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: "application/json+canvas-string-ids",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "manual",
    });
  } catch {
    throw new AppError("unreachable");
  }
  if (response.status >= 300 && response.status < 400) {
    // Canvas redirects to the login page when a token is rejected by SSO setups.
    throw new AppError("token_invalid");
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw mapStatus(response.status, body, response.headers);
  }
  return response;
}

/** GET with one retry for transient failures (rate limits, 5xx, network). */
async function request(url: string, config: CanvasConfig): Promise<Response> {
  try {
    return await requestOnce(url, config);
  } catch (error) {
    if (
      error instanceof AppError &&
      (error.code === "rate_limited" ||
        error.code === "canvas_down" ||
        error.code === "unreachable")
    ) {
      await sleep(error.code === "rate_limited" ? 1200 : 400);
      return requestOnce(url, config);
    }
    throw error;
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  // Canvas may prefix JSON with "while(1);" as an anti-hijacking guard.
  const cleaned = text.replace(/^while\(1\);/, "");
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new AppError("canvas_down", "Canvas sent a response the app couldn't read.");
  }
}

export async function canvasGet<T>(
  config: CanvasConfig,
  path: string,
  params?: Params,
): Promise<T> {
  const response = await request(buildUrl(config.baseUrl, path, params), config);
  return readJson<T>(response);
}

/** GETs every page of a list endpoint (following Link rel="next" on the same origin only). */
export async function canvasGetAll<T>(
  config: CanvasConfig,
  path: string,
  params: Params = {},
): Promise<T[]> {
  const results: T[] = [];
  let url: string | null = buildUrl(config.baseUrl, path, { per_page: 100, ...params });
  const origin = new URL(config.baseUrl).origin;
  for (let page = 0; url && page < MAX_PAGES; page++) {
    const response = await request(url, config);
    const data = await readJson<T[] | unknown>(response);
    if (!Array.isArray(data))
      throw new AppError("canvas_down", "Canvas sent an unexpected response.");
    results.push(...(data as T[]));
    const next = parseNextLink(response.headers.get("link"));
    // Never send the token to another host, even if a Link header points there.
    url = next && new URL(next, origin).origin === origin ? new URL(next, origin).toString() : null;
  }
  return results;
}
