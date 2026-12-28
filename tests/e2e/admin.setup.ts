import { ADMIN_STATE, expect, login, sql, test } from "./helpers";
import { totp } from "../../src/lib/crypto";

test("founder turns on the second factor, uploads the kit and publishes it", async ({ page, browser }) => {
  await login(page, "admin@example.com", "/entrar?next=/admin");
  await expect(page.getByRole("heading", { name: "Cockpit" })).toBeVisible(); // the second factor is a suggestion
  const suggestion = page.getByRole("link", { name: "Ativar a verificação em duas etapas" });
  await suggestion.click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  await page.getByLabel("Código de 6 dígitos").fill("000000");
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText("Código inválido")).toBeVisible();
  await page.getByLabel("Código de 6 dígitos").fill(totp(secret, Math.floor(Date.now() / 30_000)));
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByRole("heading", { name: "Cockpit" })).toBeVisible();
  await expect(suggestion).toHaveCount(0);

  // Once it is on, a new access opens no page before the code.
  const other = await (await browser.newContext()).newPage();
  await login(other, "admin@example.com", "/entrar?next=/admin");
  await other.waitForURL("**/admin/mfa");
  await other.goto("/admin/orders");
  await expect(other).toHaveURL(/admin\/mfa/);
  expect((await other.request.get("/api/admin/export?t=contacts")).status()).toBe(404);

  await page.goto("/admin/catalog");
  await page.getByRole("link", { name: "Value Governance Kit" }).click();
  await page.getByLabel("Situação").selectOption("published");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Envie ao menos um arquivo")).toBeVisible();
  const file = (name: string, body: string) => ({ name, mimeType: "application/octet-stream", buffer: Buffer.from(body) });
  await page.getByLabel("Nome do entregável").fill("Kit de teste");
  await page.getByLabel("Arquivo", { exact: true }).setInputFiles(file("kit.zip", "not a zip"));
  await page.getByRole("button", { name: "Enviar arquivo" }).click();
  await expect(page.getByText("não corresponde ao formato")).toBeVisible();
  await page.getByLabel("Nome do entregável").fill("Kit de teste");
  await page.getByLabel("Arquivo", { exact: true }).setInputFiles(file("kit.zip", "PK\u0003\u0004conteudo"));
  await page.getByRole("button", { name: "Enviar arquivo" }).click();
  await expect(page.getByRole("link", { name: "kit.zip" })).toBeVisible();
  await page.getByLabel("Situação").selectOption("published");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Salvo.")).toBeVisible();
  await page.goto("/loja");
  await expect(page.getByRole("link", { name: /Value Governance Kit/ }).first()).toBeVisible();

  await page.goto("/admin/settings");
  await page.getByText("Agenda", { exact: true }).last().click();
  await page.getByLabel("Agenda ligada").check();
  for (const d of ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"]) await page.getByLabel(d).fill("09:00-18:00");
  await page.locator("#booking").getByLabel("Máximo por dia").fill("12");
  await page.locator("#booking").getByRole("button", { name: "Salvar" }).click();
  await expect(page.locator("#booking").getByText("Salvo.")).toBeVisible();
  expect((await sql("select 1 from audit_logs where action='upload'")).length).toBe(1);
  await page.context().storageState({ path: ADMIN_STATE });
});
