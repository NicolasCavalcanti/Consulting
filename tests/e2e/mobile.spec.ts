import { expect, finishQuiz, test } from "./helpers";

test("no page scrolls sideways at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const p of ["/", "/solucoes", "/solucoes/recuperacao-de-projetos-criticos", "/loja/relatorio-de-saude-do-projeto", "/insights/como-fazer-um-business-case", "/contato", "/sobre", "/privacidade", "/en/store"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0);
  }
});
test("menu and assessment work on a phone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Diagnóstico gratuito" }).first().click();
  await expect(page).toHaveURL(/\/lab/);
  await page.goto("/lab/diagnostico-de-projetos");
  await finishQuiz(page, 4);
  await expect(page.getByTestId("score")).toHaveText("100");
});
