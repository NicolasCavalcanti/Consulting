# Arquitetura

Monólito modular em Next.js com PostgreSQL. Uma aplicação e um banco atendem site, loja, relatório, CRM e painel.

```mermaid
flowchart LR
  V[Visitante ou cliente] --> N[Next.js]
  A[Administrador] --> N
  N --> P[(PostgreSQL: dados, arquivos, filas, e-mails)]
  N -- cria sessão de pagamento --> S[Stripe Checkout]
  S -- webhook assinado --> N
  N --> R[Resend]
  C[Rotina a cada 3 horas] --> N
```

## Caminho de uma compra

1. O navegador envia apenas o produto e a moeda. O preço vem do banco (RN-002).
2. A Stripe hospeda o pagamento. A página de confirmação só consulta o estado, nunca libera nada (CA-005).
3. O webhook assinado é gravado pelo id do evento na mesma transação que confirma o pagamento. Repetições não têm efeito (CA-006).
4. Valor ou moeda diferente do pedido bloqueia a entrega e abre uma exceção.
5. Download: cria o direito de acesso. Relatório: pede os dados do projeto, cria um job, gera e valida o PDF.
6. Job com falha tenta de novo até três vezes. Depois abre exceção, e o painel permite reprocessar sem nova cobrança.

## Módulos

| Módulo | Arquivos principais |
| --- | --- |
| Pedidos e pagamentos | `src/lib/orders.ts`, `payments.ts` |
| Pontuação dos diagnósticos | `src/lib/assessment/engine.ts` |
| Relatório | `src/lib/report/analyze.ts`, `content.ts`, `pdf.tsx`, `generate.ts` |
| Leads e CRM | `src/lib/leads.ts`, `crm.ts` |
| Acesso | `src/lib/auth.ts`, `mfa.ts`, `admin-page.ts` |
| Agenda | `src/lib/booking.ts` |
| E-mail | `src/lib/email.ts` |
| Operação | `src/lib/ops.ts` (eventos, exceções, auditoria), `cockpit.ts` |
| SEO e endereços | `src/lib/seo.ts`, `routes.ts`, `moved.ts`, `src/proxy.ts` |

## Modelo de dados

A definição completa está em `src/db/schema.ts`.

| Grupo | Tabelas |
| --- | --- |
| Pessoas e acesso | `users`, `sessions`, `login_tokens`, `contacts`, `organizations`, `consent_records` |
| Diagnóstico | `assessments`, `assessment_versions`, `assessment_sessions` |
| Loja | `products`, `product_prices`, `product_assets`, `orders`, `order_items`, `payments`, `entitlements`, `webhook_events` |
| Entrega | `files`, `generation_jobs`, `generated_documents` |
| Comercial | `services`, `opportunities`, `interactions`, `bookings`, `tickets` |
| Carreira, separada do CRM | `professional_inquiries` |
| Conteúdo | `articles`, `redirects`, `settings` |
| Operação | `exceptions`, `audit_logs`, `analytics_events`, `email_events`, `ledger_entries`, `time_entries`, `rate_limits` |

Regras que o modelo garante:

- Valores em centavos inteiros, com moeda.
- Pedido guarda cópia do nome, da versão e do preço vendidos. Mudar o produto não altera o histórico.
- Cada resultado aponta para a versão da metodologia usada (RN-005).
- Desativar um produto não remove direitos já comprados (CA-012).

## Design system

Os tokens ficam em `src/app/globals.css` e os componentes em `src/components/ui.tsx`. O painel usa `src/components/admin/ui.tsx`.

| Token | Valor | Uso |
| --- | --- | --- |
| `navy` | `#02294F` | Títulos, ação principal, fundo escuro |
| `red` | `#A21019` | Detalhe da marca e foco. Não é cor de botão comum |
| `ink` | `#23292C` | Texto |
| `slate` | `#526777` | Texto de apoio |
| `cream` | `#FBF7F2` | Fundo |
| `line`, `soft` | `#DCD4CB`, `#E8EEF3` | Bordas e áreas suaves |
| `green`, `amber` | `#21624D`, `#875412` | Estados de sucesso e atenção, sempre com texto |

Fonte Lato hospedada no próprio site, com Arial como reserva. Largura máxima de 1248 px, foco visível em todos os controles e nenhuma informação transmitida só por cor.

## Decisões (ADRs)

| Nº | Decisão | Motivo | Consequência |
| --- | --- | --- | --- |
| 01 | Monólito modular em Next.js com PostgreSQL | Uma pessoa opera a plataforma | Fila, arquivos e e-mails usam o mesmo banco |
| 02 | Português na raiz, inglês em `/en`, endereços traduzidos | Brasil é o mercado principal e o endereço ajuda na busca | `routes.ts` traduz os caminhos. Endereços antigos redirecionam |
| 03 | Acesso por link no e-mail, sem senha | Não há senha para vazar e o comprador não precisa criar conta | Sem e-mail configurado ninguém entra. O PRD sugeria um serviço gerenciado, que adicionaria custo e dependência |
| 04 | Administrador é apenas `ADMIN_EMAIL`, com TOTP opcional | Reduz a superfície de ataque sem travar o primeiro acesso | Um único administrador nesta versão. Sem TOTP, a caixa de e-mail protege o painel |
| 05 | Arquivos privados no PostgreSQL | Um backup cobre tudo e o acesso é validado no servidor | Limite de 4 MB por arquivo. Migrar para object storage se o volume passar de alguns GB |
| 06 | Stripe Checkout hospedado | O site nunca recebe dados de cartão | Pix e cartão são ligados na Stripe |
| 07 | Fila no PostgreSQL com `for update skip locked` | Volume baixo e nenhum serviço extra | Processa logo após a requisição. Se falhar, tenta de novo quando o comprador abre a biblioteca, e a rotina de 3 horas recupera o resto |
| 08 | CSP com `'unsafe-inline'` em scripts | Páginas públicas são estáticas em cache, e um nonce por requisição as tornaria dinâmicas e mais lentas | HTML de artigos é sanitizado, e a CSP limita as origens. Rever se houver conteúdo escrito por terceiros |
| 09 | Sem IA generativa na versão 1 | Relatório pago precisa ser reproduzível (RN-006) e sem envio de dados a terceiros | O texto vem de regras versionadas. A RF-023 fica para versão posterior |
| 10 | Agenda própria com convite ICS | Atende limites, fuso e restrição a leads qualificados sem mensalidade | Não lê o calendário pessoal. Bloqueios são cadastrados no painel |
| 11 | Medição própria sem cookies, Tag Manager opcional com consentimento | Funil completo sem depender de terceiros | O funil é por eventos, sem perfil individual |
| 12 | Conteúdo inicial no código, edição no painel | Site nasce completo e o fundador edita sem programar | A carga inicial não sobrescreve o que foi editado no painel |
| 13 | Sem dados estruturados de FAQ e sem `llms.txt` | Retorno incerto para este tipo de site | Rever se as plataformas de busca mudarem |
| 14 | Netlify e Neon nos planos gratuitos | O fundador não quer mensalidade, e a Vercel gratuita proíbe uso comercial. Cloudflare Workers gratuito limita a 10 ms de CPU, pouco para gerar PDF. Render gratuito hiberna após 15 minutos | Limites mensais que podem tirar o site do ar, funções nos EUA e selo da Netlify. As outras opções estão em [Custos](COSTS.md#outras-hospedagens) |
| 15 | Páginas públicas guardadas por um dia na CDN, varreduras respondidas no proxy e compressão feita só pela CDN | Cada página montada no servidor gasta a cota mensal da hospedagem | Salvar no painel renova as páginas na hora. Um arquivo novo em `public/` precisa entrar na lista de `src/proxy.ts`, e um teste avisa se faltar |
