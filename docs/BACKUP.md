# Backup e recuperação

O PostgreSQL guarda tudo o que não está no Git: clientes, pedidos, arquivos pagos, relatórios e configurações. Um backup do banco é um backup completo.

| Item | Meta | Como |
| --- | --- | --- |
| Perda máxima de dados | 24 horas, ou menos com restauração pontual | Backup diário e histórico do provedor |
| Tempo para voltar | 4 horas | Procedimento abaixo |

São metas propostas. Confirme-as no primeiro ensaio de restauração.

## Rotina

1. Ligue a restauração pontual do provedor. No Neon, o plano gratuito guarda apenas 6 horas e não inclui restauração instantânea.
2. Faça uma cópia diária fora do provedor e mantenha 30 diárias e 12 mensais, criptografadas. Use em `DATABASE_URL_UNPOOLED` o endereço do Neon sem o trecho `-pooler`:

```bash
pg_dump "$DATABASE_URL_UNPOOLED" --format=custom --no-owner --file="cavalcanti-$(date +%F).dump"
```

3. Guarde `APP_SECRET` e as demais variáveis em um cofre de senhas. Sem `APP_SECRET`, o segundo fator precisa ser refeito.

A cópia externa ainda não está automatizada, porque depende do provedor escolhido.

## Restaurar

1. Desligue a compra: remova `STRIPE_SECRET_KEY` e publique.
2. Restaure em um banco **novo**, nunca sobre o atual:

```bash
pg_restore --no-owner --dbname="$NOVO_BANCO" cavalcanti-AAAA-MM-DD.dump
```

3. Confira quantidades de pedidos, pagamentos, direitos de acesso e arquivos.
4. Aponte `DATABASE_URL` para o novo banco e publique.
5. Na Stripe, reenvie os eventos ocorridos depois do backup. O processamento é idempotente.
6. Religue a compra e registre o incidente.

Ensaie a restauração antes do lançamento e a cada três meses.

## Perda do segundo fator do administrador

Com acesso ao banco, execute o comando abaixo. O painel volta a abrir só com o link do e-mail, e você pode cadastrar outro aplicativo:

```sql
update users set totp_secret = null, totp_enabled_at = null, totp_last_step = null where email = 'contato@cavalcanticonsulting.com';
```
