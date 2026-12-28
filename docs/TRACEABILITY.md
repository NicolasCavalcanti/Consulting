# Rastreabilidade dos requisitos

**Feito**: implementado na Release 1. **Parcial**: funciona com o limite indicado. **Posterior**: previsto no PRD para outra versão.

## Requisitos funcionais

| ID | Requisito | Situação | Onde | Verificação |
| --- | --- | --- | --- | --- |
| RF-001 | Homepage | Feito | `[locale]/page.tsx` | `site.spec`, `mobile.spec` |
| RF-002 | Navegação por problemas | Feito | Página inicial | `site.spec` verifica os links |
| RF-003 | Apresentação profissional | Parcial: faltam os dados do fundador | `about`, `experience`, `api/cv` | `site.spec` |
| RF-004 | Portfólio e cases | Posterior (P1) | | |
| RF-005 | Oportunidades profissionais | Feito | `professional-inquiries`, `admin/inquiries` | `flows.spec`, fluxo 6 |
| RF-006 | Catálogo de serviços | Feito | `solutions` | `site.spec` |
| RF-007 | Detalhe do serviço | Feito | `solutions/[slug]` | `site.spec` |
| RF-008 | Solicitação de consultoria | Feito | `contact`, `lib/crm.ts` | Fluxo 2, `commerce.test` |
| RF-009 | Geração de propostas | Posterior (P1). O estágio Proposta existe no pipeline | | |
| RF-010 | Catálogo de ferramentas | Feito | `lab` | `site.spec` |
| RF-011 | Motor de questionários | Feito | `components/quiz.tsx`, `lib/assessment` | `engine.test`, fluxo 1 |
| RF-012 | Project Health Check | Feito | `content/assessments.ts` | Fluxo 1 |
| RF-013 | Scoring Engine | Feito | `lib/assessment/engine.ts` | `engine.test` |
| RF-014 | Diagnóstico em lead | Feito | `lib/leads.ts` | Fluxo 2 |
| RF-015 | Catálogo digital | Feito, com os dois produtos do MVP | `store` | `site.spec` |
| RF-016 | Cadastro de produtos | Parcial: edita os existentes, não cria novos | `admin/catalog` | `admin.setup` |
| RF-017 | Produtos do MVP | Feito. O kit fica em rascunho até o envio dos arquivos | `lib/report` | Fluxos 3 e 4 |
| RF-018 | Detalhe do produto | Feito | `store/[slug]` | `site.spec` |
| RF-019 | Checkout | Feito | `checkout` | Fluxo 3 |
| RF-020 | Pagamentos | Feito, testado com provedor simulado | `lib/orders.ts`, `payments.ts` | `commerce.test` |
| RF-021 | Status de pedidos | Feito | `workspace/orders` | Fluxos 3 e 4 |
| RF-022 | Motor de processamento | Feito | `lib/orders.ts`, `lib/report` | Fluxos 4 e 7 |
| RF-023 | Inteligência artificial | Posterior, por decisão (ADR-09) | | |
| RF-024 | Validação automatizada | Feito | `lib/report/generate.ts` | `commerce.test`, fluxo 7 |
| RF-025 | Product Builder | Posterior (P2) | | |
| RF-026 | Registro de leads | Feito, exceto parcerias (P1) | `lib/leads.ts` | `commerce.test` |
| RF-027 | Lead Scoring | Feito, pesos configuráveis | `lib/leads.ts` | `rules.test` |
| RF-028 | Pipeline comercial | Feito | `admin/opportunities` | Fluxo 2 |
| RF-029 | Briefing comercial | Feito | `lib/crm.ts` | Fluxo 2 |
| RF-030 | Agendamento | Feito com agenda própria, sem ler o calendário pessoal | `lib/booking.ts` | `rules.test`, fluxo 2 |
| RF-031 | Automações por evento | Parcial: sem coleta de feedback do produto | `lib/orders.ts`, `crm.ts` | Fluxos 1 a 7 |
| RF-032 | Nutrição de leads | Posterior (P1). Consentimento e descadastro prontos | `lib/email.ts` | `commerce.test` |
| RF-033 | Upsell e cross-sell | Parcial: recomendação configurável, sem sequência (P1) | `lib/settings.ts` | |
| RF-034 | Autenticação | Feito | `lib/auth.ts`, `mfa.ts` | Fluxos 5 e 8, `rules.test` |
| RF-035 | Painel do cliente | Feito | `workspace` | Fluxo 5 |
| RF-036 | Biblioteca | Feito | `workspace/products` | Fluxo 5 |
| RF-037 | Histórico de diagnósticos | Feito | `workspace/assessments` | Fluxo 4 |
| RF-038 | Suporte | Feito | `support` | `site.spec` abre a página |
| RF-039 | Gestão de conteúdo | Feito | `admin/articles` | `admin.setup`, `site.spec` |
| RF-040 | Conteúdo ligado a produtos | Feito | `insights/[slug]` | `site.spec` |
| RF-041 | SEO técnico | Feito | `lib/seo.ts`, `sitemap.ts` | `site.spec`, `rename.spec` |
| RF-042 | Conteúdo assistido por IA | Feito como processo: nasce rascunho e exige publicação humana | `admin/articles` | |
| RF-043 | Business Cockpit | Feito. Margem depende dos lançamentos | `lib/cockpit.ts` | `site.spec` abre a página |
| RF-044 | Gestão de exceções | Feito | `lib/ops.ts`, `admin/exceptions` | Fluxo 7 |

## Critérios de aceite

| ID | Critério | Verificação automatizada |
| --- | --- | --- |
| CA-001 | Diagnóstico anônimo | `flows.spec`, fluxo 1 |
| CA-002 | Mesma resposta, mesmo resultado | `engine.test` |
| CA-003 | Conversão em lead | `flows.spec`, fluxo 2 |
| CA-004 | Compra automatizada | `flows.spec`, fluxo 3 |
| CA-005 | Sem confirmação, sem entrega | `flows.spec` cancelamento, `commerce.test` Pix pendente |
| CA-006 | Webhook duplicado | `commerce.test` |
| CA-007 | Proteção de documentos | `flows.spec`, fluxo 8 |
| CA-008 | Relatório em PDF | `flows.spec`, fluxo 4 |
| CA-009 | Falha e reprocessamento | `flows.spec`, fluxo 7, e `commerce.test` |
| CA-010 | Recrutador | `flows.spec`, fluxo 6 |
| CA-011 | Preferência de comunicação | `commerce.test` |
| CA-012 | Produto desativado | `commerce.test` |
| CA-013 | Inglês | `site.spec` |
| CA-014 | Administração protegida. Segundo fator opcional por decisão do fundador | `flows.spec`, fluxo 8, e `admin.setup` |
| CA-015 | SEO | `site.spec` |

## Regras de negócio

| ID | Como é garantida |
| --- | --- |
| RN-001, RN-002, RN-009 | Webhook, preço do banco e idempotência em `lib/orders.ts` |
| RN-003 | Dono validado no servidor em cada consulta e arquivo |
| RN-004, RN-005 | Versão gravada em pedido, diagnóstico e relatório |
| RN-006 | Nenhum cálculo usa IA |
| RN-007 | Produto sem arquivo ou preço não pode ser vendido |
| RN-008 | O sistema não envia propostas |
| RN-010 | `exceptions` e logs estruturados |
| RN-011 | `product_prices`, por produto e moeda |
| RN-012 | `consent_records`, verificado antes de cada envio promocional |
| RN-013, RN-014 | Nenhum material ou case de terceiros publicado |
| RN-015 | Tabela própria, `professional_inquiries` |
| RN-016 | Metodologia e limites no resultado e no PDF |
| RN-017 | Entregáveis, formato e condições na página do produto |
| RN-018 | Desativação não apaga pedidos. Coberto por `commerce.test` |
| RN-019 | Nenhum envio a terceiros para treinamento |
| RN-020 | `audit_logs` |

## Requisitos não funcionais

| ID | Situação |
| --- | --- |
| RNF-001 | LCP de 0,8 s e desempenho entre 93 e 98 no Lighthouse, em servidor local e cinco páginas. Medir de novo em produção |
| RNF-002 | Testado em 320 px, celular e desktop |
| RNF-003 | Sem violações no axe nas páginas testadas. Falta avaliação manual com leitor de tela |
| RNF-004 a RNF-008 | Veja [SECURITY.md](SECURITY.md) |
| RNF-009 | Procedimento em [BACKUP.md](BACKUP.md). Falta ensaiar com o provedor real |
| RNF-010 a RNF-014 | Veja [ARCHITECTURE.md](ARCHITECTURE.md) |
| RNF-015 | Exportação CSV no painel e dos próprios dados pelo cliente |
| RNF-016 | Versões em produtos, metodologia e documentos |
| RNF-017 | Lançamento manual de custos. Sem consumo de IA |
| RNF-018 | Testes unitários, de integração e de navegador, com CI |
| RNF-019 | Fila com retomada e reprocessamento sem cobrança |
| RNF-020 | Testado em Chromium. Safari e Firefox ainda não foram verificados |
