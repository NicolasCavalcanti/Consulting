# Cavalcanti Consulting

Plataforma da consultoria: site bilíngue, diagnóstico de projetos, loja, relatório personalizado em PDF, área do cliente, CRM e painel administrativo. Endereço canônico: `https://www.cavalcanticonsulting.com`.

## Rodar localmente

Requisitos: Node 22 e PostgreSQL 16.

```bash
npm ci
cp .env.example .env          # preencha DATABASE_URL e use NEXT_PUBLIC_SITE_URL=http://localhost:3000
npm run db:migrate            # cria as tabelas
npm run db:seed               # serviços, produtos, diagnósticos e artigos (como rascunho)
npm run dev                   # http://localhost:3000
```

Em desenvolvimento, sem provedor de e-mail, o link de acesso aparece no terminal. Peça acesso em `/entrar` com o endereço de `ADMIN_EMAIL` para abrir o painel em `/admin`. O segundo fator é opcional e é ativado no próprio painel.

`npm run db:seed -- --publish-articles` publica os artigos de uma vez. Use somente depois da revisão editorial.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run lint` e `npm run typecheck` | Análise estática |
| `npm test` | Testes unitários e de integração. Exige um banco com `test` no nome, em `TEST_DATABASE_URL` |
| `npm run test:e2e` | Recria o banco de teste, compila e percorre o site no navegador com um provedor de pagamento simulado |
| `npm run db:generate` | Gera a migration depois de alterar `src/db/schema.ts` |
| `npm run deploy-build` | Migra, semeia e compila. É o comando de deploy |

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| `src/app/[locale]` | Páginas públicas e área do cliente, em português e inglês |
| `src/app/admin` | Painel administrativo |
| `src/app/api` | Webhook, arquivos, eventos, rotina agendada e exportações |
| `src/lib` | Regras de negócio: pedidos, leads, pontuação, relatório, agenda, segurança |
| `src/content` | Conteúdo inicial: serviços, produtos, questionários, artigos e textos legais |
| `src/db` e `drizzle` | Modelo de dados e migrations |
| `tests` | Unitários, integração e navegador |

## Documentação

- [Arquitetura, modelo de dados, design system e decisões](docs/ARCHITECTURE.md)
- [Integrações](docs/INTEGRATIONS.md)
- [Publicação e ambientes](docs/DEPLOYMENT.md)
- [Lista de prontidão para produção](docs/LAUNCH_CHECKLIST.md)
- [Backup e recuperação](docs/BACKUP.md)
- [Segurança e privacidade](docs/SECURITY.md)
- [Rastreabilidade dos requisitos](docs/TRACEABILITY.md)
- [Concluído e pendente](docs/STATUS.md)
- [Custos recorrentes](docs/COSTS.md)

Os arquivos pagos do Value Governance Kit não ficam neste repositório. Eles são enviados pelo painel e guardados no banco.

## Direitos

© Cavalcanti Consulting. Todos os direitos reservados. O código está visível para consulta, sem licença de uso, cópia ou distribuição. As bibliotecas e a fonte Lato seguem as próprias licenças.
