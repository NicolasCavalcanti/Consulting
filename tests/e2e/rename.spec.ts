import { ADMIN_STATE, expect, sql, test } from "./helpers";

test("changing an address keeps the old one working", async ({ browser, request }) => {
  const admin = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  const [s] = await sql<{ id: string; slug_pt: string }>("select id, slug_pt from services where key='executive-decision-session'");
  const save = async (slug: string) => { await admin.goto(`/admin/catalog/service/${s.id}`); await admin.getByLabel("Endereço em português").fill(slug); await admin.getByRole("button", { name: "Salvar" }).click(); await expect(admin.getByText("Salvo.")).toBeVisible(); };
  await save("sessao-nova");
  expect((await request.get("/solucoes/sessao-nova")).status()).toBe(200);
  const old = await request.get(`/solucoes/${s.slug_pt}`, { maxRedirects: 0 });
  expect([old.status(), old.headers().location]).toEqual([308, "/solucoes/sessao-nova"]);
  await save(s.slug_pt);
  expect((await request.get(`/solucoes/${s.slug_pt}`, { maxRedirects: 0 })).status()).toBe(200);
});
