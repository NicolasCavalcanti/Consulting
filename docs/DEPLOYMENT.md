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
3. Cadastre as variáveis em **Manage > Keys and secrets**, marcadas como **Contains secret values**. Para produção vale o campo **Live app**:

| Variável | Valor |
| --- | --- |
| `DATABASE_URL` | Endereço do Neon com pooling. O endereço direto, usado nas migrations, é deduzido dele |
| `APP_SECRET` | Pelo menos 32 caracteres aleatórios. Guarde em um cofre de senhas: trocar esse valor exige refazer o segundo fator |

`NEXT_PUBLIC_SITE_URL` e `REDIRECT_HOSTS` já estão no `netlify.toml`. A rotina agendada usa uma chave derivada de `APP_SECRET`. `ADMIN_EMAIL` é `contato@cavalcanticonsulting.com` se não for informado. As demais estão em [Integrações](INTEGRATIONS.md).

4. Publique. O build confere as variáveis, migra o banco, carrega o conteúdo inicial e compila.
5. No DNS do domínio, crie [os registros](https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/) abaixo e preserve MX e TXT:

| Tipo | Nome | Valor |
| --- | --- | --- |
| A | `@` | `75.2.60.5` |
| CNAME | `www` | `NOME-DO-PROJETO.netlify.app` |

6. Em **Name and address**, adicione `www.cavalcanticonsulting.com`. Confira se ele aparece em **Primary domain**. Se o principal for o endereço sem www, abra o menu do www e escolha **Set as primary domain**. A Netlify só permite essa troca depois de emitir o certificado, alguns minutos após o DNS ficar certo.
7. Só então deixe o projeto público, em **Visitor access**. Com o endereço sem www como principal, a Netlify e o site redirecionam um para o outro sem parar.
8. Adicione os dois endereços `.com.br` como endereços extras, com os mesmos registros no DNS deles. O site leva os quatro domínios e o endereço `netlify.app` para o www com 301. Se o nome do projeto mudar, atualize `REDIRECT_HOSTS` no `netlify.toml`.
9. Desligue os Deploy Previews em **Project configuration > Build & deploy**. O repositório é público e ninguém de fora deve conseguir acionar um build.

## Limites do plano gratuito

| Serviço | Limite por mês | Ao atingir |
| --- | --- | --- |
| Netlify | [300 créditos](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/). Cada publicação usa 15, cada GB trafegado usa 20. Todos os projetos da conta dividem os créditos | Todos os projetos da conta saem do ar até o ciclo seguinte, e não dá para publicar |
| Neon | [100 CU-horas](https://neon.com/faqs/free-plan-limits-and-quotas), cerca de 400 horas de banco ativo, e 1 GB | Formulários, login e loja param até o mês seguinte |

- O selo "Powered by Netlify" aparece no site e [não pode ser retirado](https://docs.netlify.com/manage/projects/powered-by-netlify-badge/) em contas gratuitas novas. No Personal, desligue em **Project configuration > General > Powered by Netlify badge**, sem publicar de novo.
- No Personal, o limite da Netlify passa a 1.000 créditos por mês. A [recarga automática](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/) vem desligada. Ligada, ela cobra US$ 5 a cada 500 créditos extras.
- As funções rodam nos Estados Unidos. Páginas em cache são servidas pela CDN. Depois de cada publicação, `netlify/functions/warm-cache.mts` abre as páginas do sitemap para o cache não começar vazio.
- A rotina de manutenção roda a cada 3 horas, porque cada execução acorda o servidor e o banco. O que não pode esperar tenta de novo na hora: e-mails logo após a falha, relatórios quando o comprador abre a biblioteca.
- O histórico do banco é de 6 horas. Faça a [cópia externa](BACKUP.md).
- Cada `push` na `main` gasta 15 créditos. Agrupe alterações.
- Com o tráfego de dezembro de 2026, o site deve usar de 60 a 75 créditos por mês, além das publicações. É uma estimativa feita com as medições de um dia.
- O ciclo começa no dia do mês em que a conta foi criada. Se os créditos estiverem acabando, pare de publicar até ele virar.

Confira o consumo toda semana nos dois painéis, principalmente antes de iniciar anúncios.

## Atualizações

- Abra um pull request e espere o CI passar antes de juntar.
- Migrations devem ser compatíveis com a versão anterior do código: primeiro adicione, depois remova em outra publicação.
- Para voltar atrás, republique um deploy anterior na Netlify. Isso não desfaz migrations.

## Outra hospedagem

Qualquer servidor com Node 22 funciona: `npm ci`, `npm run deploy-build` e `npm start` atrás de HTTPS, com `NEXT_PUBLIC_SITE_URL` e `REDIRECT_HOSTS` definidos no build. O proxy na frente precisa definir `x-real-ip`. Defina `CRON_SECRET` e agende uma chamada a cada 3 horas:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://www.cavalcanticonsulting.com/api/cron
```
