import { randomInt } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
export const sql = async <T extends object = Record<string, unknown>>(q: string, v: unknown[] = []) => (await pool.query(q, v)).rows as T[];
export const uid = () => `${Date.now().toString(36)}${randomInt(1e6)}`;
export const ADMIN_STATE = ".auth/admin.json";

/** Each test acts as a different visitor, so rate limits of one never affect another. */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.setExtraHTTPHeaders({ "x-real-ip": `10.${randomInt(255)}.${randomInt(255)}.${randomInt(255)}` });
    await provide(context);
  },
});
export { expect };

export async function finishQuiz(page: Page, option = 2) {
  for (let i = 0; i < 12; i++) {
    await expect(page.getByText(`Pergunta ${i + 1} de 12`)).toBeVisible();
    await page.getByRole("radio").nth(option).check({ force: true });
    await page.getByRole("button", { name: i === 11 ? "Ver resultado" : "Continuar" }).click();
  }
  await page.waitForURL(/resultado\?id=/);
}
/** E-mail is off in tests: the message stays in the outbox, where its link is read. */
export async function linkFrom(email: string, template: string) {
  await expect.poll(async () => (await sql("select 1 from email_events where to_email=$1 and template=$2", [email, template])).length).toBeGreaterThan(0);
  const [{ html }] = await sql<{ html: string }>("select html from email_events where to_email=$1 and template=$2 order by created_at desc limit 1", [email, template]);
  return html.match(/href="(http[^"]+\/api\/auth\/verify[^"]+)"/)![1].replaceAll("&amp;", "&");
}
export async function login(page: Page, email: string, path = "/entrar") {
  await page.goto(path);
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Enviar link de acesso" }).click();
  await expect(page.getByText("Se o endereço estiver correto")).toBeVisible();
  await page.goto(await linkFrom(email, "login"));
  await page.getByRole("button").click();
}
export async function buy(page: Page, product: string, email: string, assessment?: string) {
  await page.goto(`/checkout?p=${product}${assessment ? `&a=${assessment}` : ""}`);
  await page.getByLabel("Nome completo").fill("Comprador Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await page.waitForURL(/3199\/pay/);
}
