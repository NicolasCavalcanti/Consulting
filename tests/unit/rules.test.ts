import { afterEach, describe, expect, it, vi } from "vitest";
import { SERVICES } from "@/content/services";
import { t } from "@/content/ui";
import { computeSlots, zonedToUtc } from "@/lib/booking";
import { cronSecret, decrypt, encrypt, totp, verifyTotp } from "@/lib/crypto";
import { emailConfig, emailReady, paymentsEnabled } from "@/lib/env";
import { fromFields, toFields } from "@/lib/json-form";
import { scoreLead } from "@/lib/leads";
import { renderMarkdown } from "@/lib/markdown";
import { channelOf, parseAttribution } from "@/lib/ops";
import { safeRedirect, toPublic, ptToInternal } from "@/lib/routes";
import { DEFAULT_SETTINGS } from "@/lib/settings";

const lead = { name: "A", company: "B", email: "a@b.co", problem: "roi", description: "x", goal: "y", role: "c-level", urgency: "now", investment: "gt150k" };
describe("lead scoring", () => {
  const w = DEFAULT_SETTINGS.scoring;
  it("ranks a strong lead as high", () => expect(scoreLead(lead, w)).toMatchObject({ score: 92, priority: "high", completeness: 100 }));
  it("never treats missing data as zero", () => expect(scoreLead({ ...lead, investment: undefined }, w)).toMatchObject({ priority: "partial", missing: ["investment"], completeness: 70, score: 89 }));
  it("ranks a weak lead as low", () => expect(scoreLead({ ...lead, problem: "other", role: "specialist", urgency: "later", investment: "lt15k" }, w).priority).toBe("low"));
});

describe("booking slots", () => {
  const cfg = { ...DEFAULT_SETTINGS.booking, enabled: true, horizonDays: 7 };
  const now = new Date("2027-03-01T12:00:00Z"); // Monday, 09:00 in São Paulo
  it("respects working hours in the configured zone", () => {
    const s = computeSlots(cfg, [], now);
    expect(s[0].toISOString()).toBe("2027-03-02T17:00:00.000Z"); // Tuesday 14:00
    expect(s).toHaveLength(8);
  });
  it("respects buffer, daily cap and blocked days", () => {
    const at = new Date("2027-03-02T17:00:00Z");
    const busy = [{ startsAt: at, endsAt: new Date(at.getTime() + 30 * 60_000) }];
    expect(computeSlots(cfg, busy, now)[0].toISOString()).toBe("2027-03-02T17:45:00.000Z");
    expect(computeSlots({ ...cfg, maxPerDay: 1 }, busy, now)[0].toISOString()).toMatch(/^2027-03-04/);
    expect(computeSlots({ ...cfg, blockedDates: ["2027-03-02"] }, [], now)[0].toISOString()).toMatch(/^2027-03-04/);
  });
  it("handles daylight saving", () => {
    expect(zonedToUtc("2027-03-13", "09:00", "America/New_York").toISOString()).toBe("2027-03-13T14:00:00.000Z");
    expect(zonedToUtc("2027-03-15", "09:00", "America/New_York").toISOString()).toBe("2027-03-15T13:00:00.000Z");
  });
});

describe("security helpers", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("matches the RFC 6238 vector and refuses replays", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(totp(secret, 1)).toBe("287082");
    const now = 59_000;
    expect(verifyTotp(secret, "287082", null, now)).toBe(1);
    expect(verifyTotp(secret, "287082", 1, now)).toBeNull();
    expect(verifyTotp(secret, "000000", null, now)).toBeNull();
  });
  it("encrypts and detects tampering", () => {
    const c = encrypt("secret");
    expect(decrypt(c)).toBe("secret");
    expect(() => decrypt(c.slice(0, -3) + (c.endsWith("AAA") ? "BBB" : "AAA"))).toThrow();
  });
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", null])("refuses open redirect %s", (t) => expect(safeRedirect(t, "/ok")).toBe("/ok"));
  it("derives the maintenance key from APP_SECRET unless one is given", () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("APP_SECRET", "a".repeat(32));
    const derived = cronSecret();
    expect(derived).toMatch(/^[\w-]{43}$/);
    vi.stubEnv("APP_SECRET", "b".repeat(32));
    expect(cronSecret()).not.toBe(derived);
    vi.stubEnv("CRON_SECRET", "external");
    expect(cronSecret()).toBe("external");
  });
  it("opens forms and sales in production only when e-mail works", () => {
    for (const [k, v] of Object.entries({ APP_ENV: "production", STRIPE_SECRET_KEY: "sk_live_x", STRIPE_API_HOST: "", RESEND_API_KEY: "", EMAIL_FROM: "" })) vi.stubEnv(k, v);
    expect([emailReady(), paymentsEnabled()]).toEqual([false, false]);
    vi.stubEnv("RESEND_API_KEY", "re_x");
    expect([emailReady(), paymentsEnabled(), emailConfig()?.from]).toEqual([true, true, "Cavalcanti Consulting <contato@cavalcanticonsulting.com>"]);
  });
  it("sanitizes article HTML", () => expect(renderMarkdown("<script>alert(1)</script><img src=x onerror=alert(1)>\n\n[x](javascript:alert(1))", (h) => h).html).not.toMatch(/script|onerror|javascript:/));
  it("keeps only known attribution keys", () => expect(parseAttribution('{"utm_source":"linkedin","x":"y","gclid":5}')).toEqual({ utm_source: "linkedin" }));
  it("names channels", () => expect([channelOf({ gclid: "1" }), channelOf({ referrer: "www.google.com" }), channelOf({ referrer: "chatgpt.com" }), channelOf({})]).toEqual(["pago: google", "busca orgânica", "assistentes de IA", "direto"]));
});

describe("routes and content", () => {
  it("round-trips localized paths", () => {
    expect(toPublic("pt", "/solutions/abc")).toBe("/solucoes/abc");
    expect(toPublic("en", "/solutions/abc")).toBe("/en/solutions/abc");
    expect(ptToInternal("/solucoes/abc")).toBe("/solutions/abc");
    expect(toPublic("pt", "/checkout/confirmation?session=1")).toBe("/checkout/confirmacao?session=1");
  });
  it("has the same keys in both dictionaries", () => {
    const keys = (o: unknown, p = ""): string[] => (o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`)) : [p]);
    expect(keys(t("en")).sort()).toEqual(keys(t("pt")).sort());
  });
  it("survives an edit in the admin form unchanged", () => {
    for (const s of SERVICES) for (const l of ["pt", "en"] as const) {
      const f = new Map(toFields(s.content[l]).map((x) => [x.key, x.value]));
      expect(fromFields(s.content[l], (k) => f.get(k)!)).toEqual({ content: s.content[l] });
    }
  });
});
