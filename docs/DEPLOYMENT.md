# Publicação e ambientes

| Ambiente | Banco | Pagamento | Indexação |
| --- | --- | --- | --- |
| Desenvolvimento | Local | Chave de teste ou desligado | Não |
| Teste | Nome precisa conter `test`. É recriado a cada execução | Provedor simulado local | Não se aplica |
| Preview na Vercel | Banco separado da produção | Chave de teste | Bloqueada |
| Produção | Gerenciado, com backup | Somente chave de produção | Permitida |

Nunca use o banco de produção em previews: o build aplica migrations.

## Primeira publicação na Vercel

1. Crie um projeto PostgreSQL. Recomendação: Neon na região de São Paulo, se disponível, para ficar perto da função `gru1`.
2. Importe este repositório na Vercel. O plano Hobby [proíbe uso comercial](https://vercel.com/legal/terms) e [só aceita rotinas diárias](https://vercel.com/docs/cron-jobs/usage-and-pricing), portanto é necessário o Pro.
3. Preencha as variáveis de `.env.example`, separando produção e preview.
   - `APP_SECRET`: gere com `openssl rand -base64 48` e guarde em um cofre de senhas. Trocar esse valor encerra os links temporários e exige refazer o segundo fator.
   - `DATABASE_URL`: endereço com pool. `DATABASE_URL_UNPOOLED`: endereço direto, usado nas migrations.
   - `CRON_SECRET`: outro valor aleatório.
4. Publique. O build migra o banco, carrega o conteúdo inicial e compila.
5. Adicione os quatro domínios na Vercel e aponte o DNS como ela indicar: `www.cavalcanticonsulting.com` (principal), `cavalcanticonsulting.com`, `www.cavalcanticonsulting.com.br` e `cavalcanticonsulting.com.br`. Deixe todos ligados ao projeto. O site redireciona com 301 para o principal.
6. Ligue as [integrações](INTEGRATIONS.md) e siga a [lista de prontidão](LAUNCH_CHECKLIST.md).

## Atualizações

- Abra um pull request, espere o CI passar e confira o preview antes de juntar.
- Migrations devem ser compatíveis com a versão anterior do código: primeiro adicione, depois remova em outra publicação.
- Para voltar atrás, use a função de rollback da Vercel. Ela não desfaz migrations.

## Outra hospedagem

Qualquer servidor com Node 22 funciona: `npm ci`, `npm run vercel-build` e `npm start` atrás de HTTPS. Agende uma chamada a cada 10 minutos:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://www.cavalcanticonsulting.com/api/cron
```

## Observação sobre a rotina agendada

A Vercel classifica Cron Jobs como recurso legado e planeja migrá-lo para Schedules. O formato atual segue aceito. Quando houver prazo, a mudança fica restrita ao `vercel.json`.
