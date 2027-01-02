# Custos recorrentes estimados

Preços consultados entre 23/12/2026 e 02/01/2027 nas páginas oficiais. Valores em dólar, sem impostos nem variação cambial.

| Item | Início | Observação |
| --- | --- | --- |
| Hospedagem | US$ 0 ou US$ 9 | [Netlify](https://www.netlify.com/pricing/personal-vs-free). O Free dá 300 créditos por mês e mantém o selo. O Personal custa US$ 9, dá 1.000 créditos e deixa retirar o selo |
| PostgreSQL | US$ 0 | [Neon Free](https://neon.com/pricing), 100 CU-horas e 1 GB. No Launch, US$ 0,106 por CU-hora e US$ 0,35 por GB, sem mínimo |
| E-mail transacional | US$ 0 | [Resend](https://resend.com/pricing): 3.000 por mês e 100 por dia. O plano seguinte custa US$ 20 |
| Pagamento com cartão | 3,99% + R$ 0,39 por venda | [Stripe Brasil](https://stripe.com/en-br/pricing/local-payment-methods). Mais 2% em cartão internacional |
| Pagamento com Pix | 1,19% por venda | Mesma página |
| Domínios e caixa de e-mail | Conforme contrato atual | Já contratados |
| IA generativa | Zero | Não é usada nesta versão |

**Custo fixo inicial: de zero a US$ 9 por mês**, conforme o plano da Netlify. O plano vale para a conta inteira, com todos os projetos. Os [limites](DEPLOYMENT.md#limites-do-plano-gratuito) podem interromper o serviço. Se o banco for o gargalo, o Launch cobra só o uso.

## Outras hospedagens

Opções sem mensalidade avaliadas em 30/12/2026. O site precisa de servidor para login, painel, loja, formulários e PDF.

| Opção | Resultado |
| --- | --- |
| [AWS Amplify Basic](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) | Serve. Não cobra excedente e pausa ao atingir o limite. O site de exemplo que conferimos não tem selo. Foi lançado em 30/11/2026. Os testes de navegador passaram no emulador local, com dois ajustes no código |
| [Google Cloud Run](https://docs.cloud.google.com/free/docs/free-cloud-features) | Serve, mas exige cartão e cobra o que passar do limite |
| [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | Não serve. Só publica arquivos fixos e não aceita sites de negócio |
| [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/) | Não serve. O limite de 10 ms de CPU é pouco para gerar PDF |
| [Render](https://render.com/docs/free) | Não serve. Hiberna após 15 minutos sem visitas |
| [Vercel Hobby](https://vercel.com/docs/limits/fair-use-guidelines) | Não serve. Proíbe uso comercial |

## Taxa por venda

| Produto | Preço | Taxa no cartão | Taxa no Pix |
| --- | ---: | ---: | ---: |
| Project Intelligence Report | R$ 697,00 | R$ 28,20 | R$ 8,29 |
| Value Governance Kit | R$ 1.497,00 | R$ 60,12 | R$ 17,81 |

Mídia paga e nota fiscal não estão incluídas.
