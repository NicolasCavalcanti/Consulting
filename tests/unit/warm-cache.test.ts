import type { DeploySucceededEvent } from "@netlify/functions";
import { afterEach, expect, test, vi } from "vitest";
import warmCache from "../../netlify/functions/warm-cache.mjs";

const event = (context: string) => ({ deploy: { context } }) as DeploySucceededEvent;
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test("after a production deploy, every page of the sitemap is opened, even if one fails", async () => {
  vi.stubEnv("URL", "https://site.test");
  const pages = Array.from({ length: 20 }, (_, i) => `https://site.test/p${i}`);
  const opened: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    if (url === "https://site.test/sitemap.xml") return new Response(pages.map((p) => `<url><loc>${p}</loc></url>`).join(""));
    opened.push(url);
    if (url.endsWith("/p3")) throw new Error("offline");
    return new Response("ok");
  });
  await warmCache.deploySucceeded(event("production"));
  expect(opened).toEqual(pages);
});

test("a preview opens nothing", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await warmCache.deploySucceeded(event("deploy-preview"));
  expect(fetch).not.toHaveBeenCalled();
});
