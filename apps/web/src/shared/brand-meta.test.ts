import { describe, expect, it } from "vitest";

import { BRAND, TAGLINE } from "./brand";
import { PAGE_TITLE, PRIMARY_URL, SHARE_IMAGE, siteBase } from "./brand-meta";

describe("siteBase", () => {
  it("uses localhost in development and the primary address in production", () => {
    expect(siteBase({ NODE_ENV: "development" }).origin).toBe("http://localhost:3000");
    expect(siteBase({}).origin).toBe("http://localhost:3000");
    expect(siteBase({ NODE_ENV: "production" }).origin).toBe(PRIMARY_URL);
  });
  it("lets NEXT_PUBLIC_SITE_URL win", () => {
    expect(siteBase({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://preview.example.org/x" }).origin).toBe("https://preview.example.org");
  });
  it("ignores a value that is not a web address", () => {
    expect(siteBase({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "not a url" }).origin).toBe(PRIMARY_URL);
    expect(siteBase({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "javascript:alert(1)" }).origin).toBe(PRIMARY_URL);
    expect(siteBase({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "" }).origin).toBe(PRIMARY_URL);
  });
  it("makes the share picture an absolute address", () => {
    expect(new URL(SHARE_IMAGE.url, siteBase({ NODE_ENV: "production" })).href).toBe(`${PRIMARY_URL}/brand/share-1200x630.png`);
  });
});

describe("the strings", () => {
  it("take the name and tagline from brand.ts", () => {
    expect(PAGE_TITLE).toBe(`${BRAND} — ${TAGLINE}`);
    expect(SHARE_IMAGE.alt.startsWith(BRAND)).toBe(true);
  });
  it("describe a 1.91 : 1 picture", () => {
    expect(SHARE_IMAGE.width / SHARE_IMAGE.height).toBeCloseTo(1.9, 1);
  });
});
