import { ADMIN_STATE, buy, expect, finishQuiz, linkFrom, login, sql, test, uid } from "./helpers";

const REPORT = "project-intelligence-report";
const email = () => `cliente-${uid()}@example.com`;

test("flows 1 and 2: assessment, result, lead in the CRM and booking", async ({ page, browser }) => {
  await page.goto("/lab/diagnostico-de-projetos?utm_source=linkedin&utm_medium=social");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Escolha ou preencha")).toBeVisible();
  await page.getByRole("radio").nth(2).check({ force: true });
  await page.reload();
  await expect(page.getByText("Recuperamos as respostas")).toBeVisible();
  await page.getByRole("button", { name: "Recomeçar" }).click();
  await finishQuiz(page);
  await expect(page.getByTestId("score")).toHaveText("50");

  await page.getByRole("link", { name: "Solicitar avaliação" }).click();
  await page.getByRole("button", { name: "Enviar briefing" }).click();
  await expect(page.getByText("Confira os campos indicados.")).toBeVisible();
  const mail = email();
  const company = `Empresa ${uid()}`;
  await page.getByLabel("Qual é a necessidade principal?").selectOption("project_risk");
  await page.getByLabel("O que está acontecendo?").fill("O projeto de ERP está seis meses atrasado e a diretoria quer uma leitura independente.");
  await page.getByLabel("Que resultado você espera?").fill("Decidir se continua");
  await page.getByLabel("Quando precisa começar?").selectOption("now");
  await page.getByLabel(/Faixa de investimento/).selectOption("gt150k");
  await page.getByLabel("Nome", { exact: true }).fill("Diretora Teste");
  await page.getByLabel("E-mail profissional").fill(mail);
  await page.getByLabel("Empresa", { exact: true }).fill(company);
  await page.getByLabel("Seu cargo").selectOption("c-level");
  await page.getByRole("button", { name: "Enviar briefing" }).click();
  await expect(page.getByRole("heading", { name: "Briefing recebido" })).toBeVisible();

  await page.getByRole("link", { name: "Escolher um horário" }).click();
  await page.locator("label:has(input[name=slot])").nth(5).click();
  await page.getByRole("button", { name: "Confirmar horário" }).click();
  await expect(page.getByRole("heading", { name: "Reunião confirmada" })).toBeVisible();
  const [mailRow] = await sql<{ attachments: { content: string }[] }>("select attachments from email_events where to_email=$1 and attachments is not null", [mail]);
  expect(Buffer.from(mailRow.attachments[0].content, "base64").toString()).toContain("BEGIN:VCALENDAR");

  const admin = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  await admin.goto("/admin/opportunities");
  await admin.getByRole("link", { name: new RegExp(company) }).click();
  await expect(admin.getByText(/PERFIL[\s\S]*SERVIÇO RECOMENDADO/)).toBeVisible();
  await expect(admin.getByText("Canal: linkedin")).toBeVisible();
  await admin.getByLabel("Etapa").selectOption("lost");
  await admin.getByRole("button", { name: "Salvar" }).click();
  await expect(admin.getByText("Informe o motivo da perda.")).toBeVisible();
  await admin.getByLabel("Etapa").selectOption("proposal");
  await admin.getByLabel("Nova nota").fill("Proposta enviada");
  await admin.getByRole("button", { name: "Salvar" }).click();
  await expect(admin.getByText("De Descoberta para Proposta.").or(admin.getByText("De Qualificado para Proposta."))).toBeVisible();
});

test("a solution's link opens the contact form with the need and the service chosen", async ({ page }) => {
  await page.goto("/solucoes/implantacao-de-pmo");
  await page.locator('main a[href^="/contato?s="]').first().click();
  await expect(page.getByLabel("Qual é a necessidade principal?")).toHaveValue("pmo");
  await expect(page.locator("select[name=service]")).toHaveValue("pmo-blueprint");
  await page.reload();
  await expect(page.locator("select[name=service]")).toHaveValue("pmo-blueprint");
  await page.goto("/contato?s=nao-existe");
  await expect(page.locator("select[name=service]")).toHaveValue("");
});

test("flow 3 and 5: product, payment, download and library", async ({ page, request }) => {
  const mail = email();
  await buy(page, "value-governance-kit", mail);
  await expect(page.locator("#amount")).toHaveText(/^\d+ brl$/);
  const [before] = await sql("select status from orders where email=$1", [mail]);
  expect(before.status).toBe("pending_payment");
  await page.getByRole("button", { name: "Pagar" }).click();
  await expect(page.getByTestId("order-status")).toContainText("Pagamento confirmado");
  await page.goto(await linkFrom(mail, "delivery"));
  await page.getByRole("button").click();
  await page.waitForURL("**/minha-conta/produtos");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Baixar/ }).first().click();
  expect((await download).suggestedFilename()).toBe("kit.zip");
  await page.goto("/minha-conta/pedidos");
  await expect(page.getByText("Entregue")).toBeVisible();
  // A used link does not work again.
  const again = await request.post("/api/auth/verify", { form: { token: new URL(await linkFrom(mail, "delivery")).searchParams.get("token")! }, maxRedirects: 0 });
  expect(again.headers().location).toContain("expired=1");
});

test("canceling the payment delivers nothing", async ({ page }) => {
  const mail = email();
  await buy(page, "value-governance-kit", mail);
  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page.getByText("nada foi cobrado")).toBeVisible();
  expect(await sql("select 1 from entitlements e join users u on u.id=e.user_id where u.email=$1", [mail])).toHaveLength(0);
});

async function intake(page: import("@playwright/test").Page) {
  await page.getByRole("link", { name: /Completar informações/ }).first().click();
  const next = () => page.getByRole("button", { name: /Continuar|Enviar e gerar/ }).first().click();
  await page.getByRole("textbox").fill("Projeto Alfa"); await next();
  for (let i = 0; i < 3; i++) { await page.getByRole("radio").nth(1).check({ force: true }); await next(); }
  for (const v of ["12", "9", "50", "80"]) { await page.getByRole("textbox").fill(v); await next(); }
  await page.getByRole("radio").nth(1).check({ force: true }); await next();
  for (let i = 0; i < 2; i++) { await page.getByRole("radio").nth(1).check({ force: true }); await next(); }
  await page.waitForURL("**/minha-conta/produtos");
}

test("flow 4: report purchase, processing and PDF", async ({ page }) => {
  await page.goto("/lab/diagnostico-de-projetos");
  await finishQuiz(page);
  const id = new URL(page.url()).searchParams.get("id")!;
  const mail = email();
  await buy(page, REPORT, mail, id);
  await page.getByRole("button", { name: "Pagar" }).click();
  await page.goto(await linkFrom(mail, "report_input"));
  await page.getByRole("button").click();
  await intake(page);
  await expect(async () => { await page.reload(); await expect(page.getByRole("link", { name: /Baixar/ })).toBeVisible({ timeout: 1000 }); }).toPass({ timeout: 30_000 });
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Baixar/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^Project-Intelligence-Report-CC-.*\.pdf$/);
  await linkFrom(mail, "report_ready");
});

test("flow 6: recruiter reaches the professional inbox and not the CRM", async ({ page, browser }) => {
  const mail = email();
  const role = `Diretor de PMO ${uid()}`;
  await page.goto("/oportunidades-profissionais");
  await page.getByLabel("Cargo da oportunidade").fill(role);
  await page.getByLabel("Descrição da posição").fill("Liderança do escritório de projetos da empresa.");
  await page.getByLabel("Modalidade").selectOption("remote");
  await page.getByLabel("Seu nome").fill("Recrutador Teste");
  await page.getByLabel("Empresa", { exact: true }).fill("RH Teste");
  await page.getByLabel("E-mail", { exact: true }).fill(mail);
  await page.getByRole("button", { name: "Enviar oportunidade" }).click();
  await expect(page.getByRole("heading", { name: "Oportunidade recebida" })).toBeVisible();
  expect(await sql("select 1 from contacts where email=$1", [mail])).toHaveLength(0);
  const admin = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  await admin.goto("/admin/inquiries");
  await expect(admin.getByRole("heading", { name: new RegExp(role) })).toBeVisible();
});

test("flow 7: failed processing is reprocessed without a new charge", async ({ page, browser, request }) => {
  const mail = email();
  await buy(page, REPORT, mail);
  await page.getByRole("button", { name: "Pagar" }).click();
  await page.goto(await linkFrom(mail, "report_input"));
  await page.getByRole("button").click();
  await page.waitForURL("**/minha-conta/produtos");
  await page.getByRole("link", { name: "Fazer o diagnóstico" }).first().click(); // bought before taking the assessment
  for (let i = 0; i < 12; i++) { await page.getByRole("radio").nth(1).check({ force: true }); await page.getByRole("button", { name: i === 11 ? "Ver resultado" : "Continuar" }).click(); await expect(page.getByText(`Pergunta ${i + 1} de 12`)).toBeHidden(); }
  await page.waitForURL(/relatorio|report/);
  const [ent] = await sql<{ id: string; s: string; result: object }>("select e.id, e.assessment_session_id s, a.result from entitlements e join users u on u.id=e.user_id join assessment_sessions a on a.id=e.assessment_session_id where u.email=$1", [mail]);
  await sql("update assessment_sessions set result=null where id=$1", [ent.s]);
  await page.goto("/minha-conta/produtos");
  await intake(page);
  const jobs = () => sql<{ id: string; status: string; attempts: number }>("select id,status,attempts from generation_jobs where entitlement_id=$1", [ent.id]);
  for (let n = 1; n <= 3; n++) {
    await expect.poll(async () => (await jobs())[0].attempts, { timeout: 15_000 }).toBe(n);
    await expect.poll(async () => (await jobs())[0].status).not.toBe("running");
    if (n < 3) { await sql("update generation_jobs set run_after=now() where entitlement_id=$1", [ent.id]); expect((await request.get("/api/cron", { headers: { authorization: "Bearer cron-test-secret" } })).status()).toBe(200); }
  }
  await page.goto("/minha-conta/produtos");
  await expect(page.getByText("sem nova cobrança")).toBeVisible();
  await sql("update assessment_sessions set result=$2 where id=$1", [ent.s, ent.result]);
  const admin = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  await admin.goto("/admin/exceptions");
  await admin.getByRole("button", { name: "Reprocessar agora" }).first().click();
  await expect.poll(async () => (await jobs())[0].status, { timeout: 20_000 }).toBe("succeeded");
  await page.reload();
  await expect(page.getByRole("link", { name: /Baixar/ })).toBeVisible();
  expect(await sql("select 1 from payments p join orders o on o.id=p.order_id where o.email=$1", [mail])).toHaveLength(1);
});

test("flow 8: unauthorized access is blocked", async ({ page, browser, request }) => {
  const mail = email();
  await buy(page, "value-governance-kit", mail);
  await page.getByRole("button", { name: "Pagar" }).click();
  await page.goto(await linkFrom(mail, "delivery"));
  await page.getByRole("button").click();
  await page.waitForURL("**/minha-conta/produtos");
  const href = (await page.getByRole("link", { name: /Baixar/ }).first().getAttribute("href"))!;
  const signed = (await page.request.get(href, { maxRedirects: 0 })).headers().location;
  expect((await page.request.get(signed)).status()).toBe(200);
  // Anonymous visitor, with both addresses.
  expect((await request.get(href)).status()).toBe(401);
  expect((await request.get(signed)).status()).toBe(401);
  // Another customer.
  const other = await (await browser.newContext({ extraHTTPHeaders: { "x-real-ip": "10.9.9.9" } })).newPage();
  await login(other, email());
  await other.waitForURL("**/minha-conta");
  expect((await other.request.get(href)).status()).toBe(404);
  expect((await other.request.get(signed)).status()).toBe(403);
  expect((await other.request.get(href.split("?")[0] + "?admin=1")).status()).toBe(404);
  expect((await other.request.get("/api/admin/export?t=contacts")).status()).toBe(404);
  expect((await other.goto("/admin"))!.status()).toBe(404);
  // Private areas and machine endpoints.
  await page.context().clearCookies();
  for (const p of ["/minha-conta", "/minha-conta/pedidos", "/admin/orders"]) { await page.goto(p); await expect(page).toHaveURL(/entrar/); }
  expect((await request.get("/api/cron")).status()).toBe(401);
  expect((await request.post("/api/stripe/webhook", { data: "{}", headers: { "stripe-signature": "t=1,v1=bad" } })).status()).toBe(400);
});

test("privacy: data export, consent and anonymization", async ({ page, browser }) => {
  const mail = email();
  await login(page, mail);
  await page.goto("/minha-conta/configuracoes");
  await page.getByRole("button", { name: "Quero receber" }).click();
  await expect(page.getByText("Você está inscrito.")).toBeVisible();
  const data = await (await page.request.get("/api/me/export")).json();
  expect(JSON.stringify(data)).toContain(mail);
  await sql("insert into contacts(email,name,source) values($1,'Remover','briefing')", [mail]);
  const admin = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  await admin.goto(`/admin/contacts?q=${encodeURIComponent(mail)}`);
  await admin.getByText("Remover dados").click();
  await admin.getByRole("checkbox").check();
  await admin.getByRole("button", { name: "Anonimizar" }).click();
  await expect.poll(async () => (await sql("select 1 from contacts where email=$1", [mail])).length).toBe(0);
});
