import AxeBuilder from "@axe-core/playwright";
import { ADMIN_STATE, expect, sql, test } from "./helpers";

const locs = async (request: import("@playwright/test").APIRequestContext) => [...(await (await request.get("/sitemap.xml")).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

test("every page in the sitemap is indexable, unique and linked to its translation", async ({ request }) => {
  const urls = await locs(request);
  expect(urls.length).toBeGreaterThan(40);
  const titles = new Map<string, string>();
  const descriptions = new Map<string, string>();
  const links = new Set<string>();
  for (const url of urls) {
    const res = await request.get(url, { maxRedirects: 0 });
    expect(res.status(), url).toBe(200);
    expect(res.headers()["x-robots-tag"], url).toBeUndefined();
    // Stored pages come from the CDN. One built at each visit is slower and uses the hosting quota.
    expect(res.headers()["x-nextjs-prerender"], `not stored: ${url}`).toBe("1");
    const html = await res.text();
    const title = html.match(/<title>([^<]+)/)?.[1] ?? "";
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? "";
    expect(title.length, `${url}: ${title}`).toBeGreaterThan(10);
    expect(description.length, url).toBeGreaterThan(50);
    expect(titles.get(title), `duplicate title on ${url}`).toBeUndefined();
    expect(descriptions.get(description), `duplicate description on ${url}`).toBeUndefined();
    titles.set(title, url); descriptions.set(description, url);
    expect(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]?.replace(/\/$/, ""), url).toBe(url.replace(/\/$/, ""));
    expect(html.match(/<h1/g), url).toHaveLength(1);
    expect(html, url).not.toMatch(/name="robots" content="[^"]*noindex/);
    expect(html, url).toMatch(url.includes("/en") ? /<html lang="en/ : /<html lang="pt-BR/);
    for (const m of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) JSON.parse(m[1]);
    for (const m of html.matchAll(/href="(\/[^"#?]*)/g)) if (!/^\/(_next|api|brand)/.test(m[1])) links.add(m[1]);
    for (const m of html.matchAll(/hrefLang="[^"]+" href="([^"]+)"/gi)) links.add(new URL(m[1]).pathname);
  }
  for (const l of links) expect([200, 307], `broken link ${l}`).toContain((await request.get(l, { maxRedirects: 0 })).status());
});

test("redirects, language switch and missing pages", async ({ page, request }) => {
  const to = async (p: string) => (await request.get(p, { maxRedirects: 0 })).headers().location?.replace("http://localhost:3100", "");
  expect(await to("/pt/solucoes")).toBe("/solucoes");
  expect(await to("/solutions")).toBe("/solucoes");
  expect((await request.get("/nao-existe")).status()).toBe(404);
  expect((await request.get("/en/solutions/nope")).status()).toBe(404);
  for (const p of ["/.env", "/wp-login.php", "/ads.txt"]) expect((await request.get(p)).status(), p).toBe(404);
  await page.goto("/solucoes/recuperacao-de-projetos-criticos");
  await page.getByRole("link", { name: "English" }).first().click();
  await expect(page).toHaveURL(/\/en\/solutions\/[a-z-]+$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

for (const p of ["/", "/solucoes", "/solucoes/recuperacao-de-projetos-criticos", "/lab/diagnostico-de-projetos", "/loja/relatorio-de-saude-do-projeto", "/checkout?p=project-intelligence-report", "/contato", "/insights/como-medir-roi-de-transformacao-digital", "/sobre", "/suporte", "/entrar", "/en"]) {
  test(`accessibility: ${p}`, async ({ page }) => {
    await page.goto(p);
    const r = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
}
test("admin panel pages open and are accessible", async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  const [a] = await sql<{ id: string }>("select id from articles limit 1");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const p of ["", "/exceptions", "/opportunities", "/contacts", "/bookings", "/inquiries", "/orders", "/catalog", "/articles", `/articles/${a.id}`, "/articles/new", "/ledger", "/settings", "/audit"]) {
    expect((await page.goto(`/admin${p}`))!.status(), p).toBe(200);
    const r = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(r.violations.map((v) => `${p} ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  }
  expect(errors).toEqual([]);
});
