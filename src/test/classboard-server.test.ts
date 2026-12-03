import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildUrl,
  canvasGet,
  canvasGetAll,
  normalizeBaseUrl,
  parseNextLink,
} from "@/lib/canvas/client.server";
import { AppError, unwrap } from "@/lib/canvas/errors";
import {
  SESSION_MAX_AGE_S,
  createSessionValue,
  passcodeMatches,
  safeEqual,
  sessionSecret,
  verifySessionValue,
} from "@/lib/canvas/session";

const config = { baseUrl: "https://school.instructure.com", token: "secret-token" };

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("base url", () => {
  it("normalizes common inputs", () => {
    expect(normalizeBaseUrl("school.instructure.com")).toBe("https://school.instructure.com");
    expect(normalizeBaseUrl(" https://school.instructure.com/ ")).toBe(
      "https://school.instructure.com",
    );
    expect(normalizeBaseUrl("https://school.instructure.com/courses")).toBe(
      "https://school.instructure.com",
    );
  });

  it("rejects insecure or empty values", () => {
    expect(normalizeBaseUrl("http://school.instructure.com")).toBeNull();
    expect(normalizeBaseUrl("")).toBeNull();
    expect(normalizeBaseUrl(undefined)).toBeNull();
  });

  it("builds api urls with repeated array params", () => {
    const url = new URL(
      buildUrl(config.baseUrl, "/courses", {
        "include[]": ["a", "b"],
        per_page: 5,
        skip: undefined,
      }),
    );
    expect(url.pathname).toBe("/api/v1/courses");
    expect(url.searchParams.getAll("include[]")).toEqual(["a", "b"]);
    expect(url.searchParams.has("skip")).toBe(false);
  });
});

describe("link header", () => {
  it("finds the next page", () => {
    const header =
      '<https://s.test/api/v1/courses?page=1>; rel="current", <https://s.test/api/v1/courses?page=2>; rel="next", <https://s.test/api/v1/courses?page=9>; rel="last"';
    expect(parseNextLink(header)).toBe("https://s.test/api/v1/courses?page=2");
    expect(parseNextLink('<https://s.test/x>; rel="last"')).toBeNull();
    expect(parseNextLink(null)).toBeNull();
  });
});

describe("canvas requests", () => {
  it("sends the token, follows pagination and strips the while(1) guard", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json([{ id: "1" }], {
          headers: { link: `<${config.baseUrl}/api/v1/courses?page=2>; rel="next"` },
        }),
      )
      .mockResolvedValueOnce(new Response('while(1);[{"id":"2"}]', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await canvasGetAll<{ id: string }>(config, "/courses");
    expect(result.map((r) => r.id)).toEqual(["1", "2"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer secret-token");
  });

  it("never follows a next link to another host", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json([{ id: "1" }], { headers: { link: '<https://evil.test/steal>; rel="next"' } }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const result = await canvasGetAll(config, "/courses");
    expect(result).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("maps 401 to token_invalid without retrying", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => new Response("unauthorized", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(canvasGet(config, "/users/self/profile")).rejects.toMatchObject({
      code: "token_invalid",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries once on a server error", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("oops", { status: 502 }))
      .mockResolvedValueOnce(json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(canvasGet(config, "/x")).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports network failures as unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(canvasGet(config, "/x")).rejects.toMatchObject({ code: "unreachable" });
  });

  it("maps 403 rate limits separately from forbidden", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation(
          async () => new Response("403 Forbidden (Rate Limit Exceeded)", { status: 403 }),
        ),
    );
    await expect(canvasGet(config, "/x")).rejects.toMatchObject({ code: "rate_limited" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => new Response("nope", { status: 403 })),
    );
    await expect(canvasGet(config, "/x")).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("session", () => {
  const secret = sessionSecret("1234", "tok");

  it("creates values that verify", async () => {
    const value = await createSessionValue(secret);
    expect(await verifySessionValue(value, secret)).toBe(true);
  });

  it("rejects tampered, foreign and expired values", async () => {
    const now = Date.now();
    const value = await createSessionValue(secret, now);
    const [exp, sig] = value.split(".");
    expect(await verifySessionValue(`${Number(exp) + 1000}.${sig}`, secret)).toBe(false);
    expect(await verifySessionValue(value, sessionSecret("9999", "tok"))).toBe(false);
    expect(await verifySessionValue(value, secret, now + (SESSION_MAX_AGE_S + 1) * 1000)).toBe(
      false,
    );
    expect(await verifySessionValue("garbage", secret)).toBe(false);
    expect(await verifySessionValue(undefined, secret)).toBe(false);
  });

  it("compares passcodes safely", async () => {
    expect(await passcodeMatches(" 1234 ", "1234")).toBe(true);
    expect(await passcodeMatches("1235", "1234")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("abc", "abc")).toBe(true);
  });

  it("uses an explicit secret when provided", () => {
    expect(sessionSecret("a", "b", "explicit")).toBe("explicit");
  });
});

describe("result unwrapping", () => {
  it("returns data or throws a coded error", () => {
    expect(unwrap({ ok: true, data: 5 })).toBe(5);
    try {
      unwrap({ ok: false, error: { code: "forbidden", message: "no" } });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect((e as AppError).code).toBe("forbidden");
    }
  });
});
