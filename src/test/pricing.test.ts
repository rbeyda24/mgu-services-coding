import { describe, expect, it } from "vitest";
import { quote } from "@/lib/pricing";

describe("pricing", () => {
  it("starts at $75 for the app store alone", () => {
    expect(quote(0, false)).toBe(75);
  });
  it("never goes above $150", () => {
    expect(quote(10, true)).toBe(150);
  });
  it("3 apps costs $105", () => {
    expect(quote(3, false)).toBe(105);
  });
});
