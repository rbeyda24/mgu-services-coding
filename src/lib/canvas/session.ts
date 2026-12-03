// Passcode session: a signed, expiring value stored in an httpOnly cookie.
// Pure functions (Web Crypto only) so they run on Workers, Node and in tests.

export const SESSION_COOKIE = "cb_session";
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 180; // 180 days: stay signed in on the home screen

const encoder = new TextEncoder();

function toBase64Url(bytes: ArrayBuffer): string {
  let binary = "";
  for (const b of new Uint8Array(bytes)) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toBase64Url(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

async function sha256(value: string): Promise<string> {
  return toBase64Url(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

/** Constant-time comparison of two strings of possibly different lengths. */
export function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** Compares passcodes via their hashes so timing doesn't reveal length or prefix. */
export async function passcodeMatches(input: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(input.trim()), sha256(expected.trim())]);
  return safeEqual(a, b);
}

/**
 * The signing secret is derived from the passcode and token, so changing either one
 * signs every device out.
 */
export function sessionSecret(passcode: string, token: string, explicit?: string | null): string {
  return explicit?.trim() || `cb-v1|${passcode}|${token}`;
}

export async function createSessionValue(secret: string, nowMs = Date.now()): Promise<string> {
  const exp = Math.floor(nowMs / 1000) + SESSION_MAX_AGE_S;
  return `${exp}.${await hmac(secret, `v1.${exp}`)}`;
}

export async function verifySessionValue(
  value: string | undefined | null,
  secret: string,
  nowMs = Date.now(),
): Promise<boolean> {
  if (!value) return false;
  const [expRaw, sig, extra] = value.split(".");
  if (!expRaw || !sig || extra !== undefined || !/^\d+$/.test(expRaw)) return false;
  const exp = Number(expRaw);
  if (exp * 1000 <= nowMs) return false;
  return safeEqual(sig, await hmac(secret, `v1.${exp}`));
}
