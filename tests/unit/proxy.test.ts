import { readdirSync } from "node:fs";
import { join } from "node:path";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { expect, test } from "vitest";
import { config, proxy } from "@/proxy";

const runs = (path: string) => unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: `https://site.test${path}` });
const answer = (path: string) => proxy(new NextRequest(`https://site.test${path}`));

test("real files, routes and webhooks never pass through the proxy", () => {
  const files = readdirSync("public", { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join("/", f.parentPath.replace(/^public/, ""), f.name));
  expect(files.length).toBeGreaterThan(5);
  const served = [...files, "/favicon.ico", "/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/_next/static/chunks/a.js", "/og/article/a/pt", "/api/stripe/webhook", "/.netlify/images"];
  expect(served.filter(runs)).toEqual([]);
});

test("requests for files that do not exist are answered without starting the server", () => {
  for (const path of ["/.env", "/app/.env", "/.git/config", "/wp-login.php", "/wp-admin/", "/wp-json/batch/v1", "//blog/wp-includes/wlwmanifest.xml", "/ads.txt", "/favicon.png", "/robots.txt.bak"]) {
    expect(runs(path), path).toBe(true);
    const res = answer(path);
    expect([path, res.status, res.headers.get("x-middleware-rewrite")]).toEqual([path, 404, null]);
  }
});

test("public addresses lead to their pages", () => {
  const page = (path: string) => new URL(answer(path).headers.get("x-middleware-rewrite")!).pathname;
  expect([page("/"), page("/sobre"), page("/solucoes/implantacao-de-pmo")]).toEqual(["/pt", "/pt/about", "/pt/solutions/implantacao-de-pmo"]);
  expect(answer("/en/about").headers.get("x-middleware-next")).toBe("1");
  expect(answer("/admin").headers.get("x-middleware-next")).toBe("1");
});
