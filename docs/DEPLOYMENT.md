# Publicação e ambientes

| Ambiente | Banco | Pagamento | Indexação |
| --- | --- | --- | --- |
| Desenvolvimento | Local | Chave de teste ou desligado | Não |
| Teste | Nome precisa conter `test`. É recriado a cada execução | Provedor simulado local | Não se aplica |
| Produção | Gerenciado, com backup | Somente chave de produção | Permitida |

Previews ficam desligados, porque o build aplica migrations no banco de produção.

## Hospedagem: Netlify e Neon, planos gratuitos

A Netlify declara que o plano gratuito [aceita projetos comerciais](https://www.netlify.com/guides/netlify-vs-vercel/). A configuração está em `netlify.toml`.

1. No [Neon](https://console.neon.tech), crie um projeto na região **AWS US East 2 (Ohio)**, a mesma das funções da Netlify. Copie o endereço em **Connect**, com **Connection pooling** ligado.
2. Na [Netlify](https://app.netlify.com), importe o repositório do GitHub, branch `main`. Mantenha os campos de build preenchidos pelo `netlify.toml`.
3. Cadastre as variáveis:

| Variável | Valor |
| --- | --- |
| `DATABASE_URL` | Endereço do Neon com pooling. O endereço direto, usado nas migrations, é deduzido dele |
| `APP_SECRET` | Pelo menos 32 caracteres aleatórios. Guarde em um cofre de senhas: trocar esse valor exige refazer o segundo fator |

`NEXT_PUBLIC_SITE_URL` e `REDIRECT_HOSTS` já estão no `netlify.toml`. A rotina agendada usa uma chave derivada de `APP_SECRET`. `ADMIN_EMAIL` é `contato@cavalcanticonsulting.com` se não for informado. As demais estão em [Integrações](INTEGRATIONS.md).

4. Publique. O build confere as variáveis, migra o banco, carrega o conteúdo inicial e compila.
5. Use **Make public** no projeto. Um projeto privado não recebe o webhook da Stripe.
6. Desligue os Deploy Previews em **Project configuration > Build & deploy**. O repositório é público e ninguém de fora deve conseguir acionar um build.
7. Em **Domain management**, adicione `www.cavalcanticonsulting.com` como principal. A Netlify inclui o domínio sem www. Adicione os dois endereços `.com.br` como aliases. O site redireciona todos com 301.
8. No DNS, crie [os registros](https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/) e preserve MX e TXT:

| Tipo | Nome | Valor |
| --- | --- | --- |
| A | `@` | `75.2.60.5` |
| CNAME | `www` | `NOME-DO-PROJETO.netlify.app` |

## Limites do plano gratuito

| Serviço | Limite por mês | Ao atingir |
| --- | --- | --- |
| Netlify | [300 créditos](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/). Cada publicação usa 15, cada GB trafegado usa 20 | O site inteiro sai do ar até o mês seguinte |
| Neon | [100 CU-horas](https://neon.com/faqs/free-plan-limits-and-quotas), cerca de 400 horas de banco ativo, e 1 GB | Formulários, login e loja param até o mês seguinte |

- O selo "Powered by Netlify" aparece no site e [não pode ser retirado](https://docs.netlify.com/manage/projects/powered-by-netlify-badge/) em contas gratuitas novas.
- As funções rodam nos Estados Unidos. Páginas em cache são servidas pela CDN.
- A rotina de manutenção roda a cada 30 minutos. Com 10 minutos, o banco quase não descansaria e o limite poderia acabar antes do fim do mês.
- O histórico do banco é de 6 horas. Faça a [cópia externa](BACKUP.md).
- Cada `push` na `main` gasta 15 créditos. Agrupe alterações.

Confira o consumo toda semana nos dois painéis, principalmente antes de iniciar anúncios.

## Atualizações

- Abra um pull request e espere o CI passar antes de juntar.
- Migrations devem ser compatíveis com a versão anterior do código: primeiro adicione, depois remova em outra publicação.
- Para voltar atrás, republique um deploy anterior na Netlify. Isso não desfaz migrations.

## Outra hospedagem

Qualquer servidor com Node 22 funciona: `npm ci`, `npm run deploy-build` e `npm start` atrás de HTTPS, com `NEXT_PUBLIC_SITE_URL` e `REDIRECT_HOSTS` definidos no build. O proxy na frente precisa definir `x-real-ip`. Defina `CRON_SECRET` e agende uma chamada a cada 10 a 30 minutos:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://www.cavalcanticonsulting.com/api/cron
```
