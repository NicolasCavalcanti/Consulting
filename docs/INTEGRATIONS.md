# Integrações

Toda integração fica desligada até receber as credenciais. O site nunca simula sucesso: sem pagamento configurado, a loja informa "disponível em breve".

| Integração | Variáveis | Sem ela |
| --- | --- | --- |
| Resend (e-mail) | `RESEND_API_KEY` | Ninguém recebe link de acesso, nem o administrador. Os formulários mostram o e-mail de contato no lugar dos campos, e a venda fica desligada |
| Stripe (pagamento) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Botão de compra indisponível |
| Google Tag Manager | `NEXT_PUBLIC_GTM_ID` | Só a medição própria funciona, sem aviso de cookies |
| Search Console | `GOOGLE_SITE_VERIFICATION` | Prefira a verificação por DNS |

## Resend

1. Crie a conta e adicione o domínio `cavalcanticonsulting.com`.
2. No DNS, adicione todos os registros que o Resend mostrar. Eles ficam em subdomínios e convivem com a caixa de e-mail atual: não edite nem remova os registros existentes.
3. Crie uma chave com permissão de envio, preencha a variável e publique de novo. O remetente é `Cavalcanti Consulting <contato@cavalcanticonsulting.com>`; para mudar, use `EMAIL_FROM`.
4. Peça um link em `/entrar` e confirme o recebimento fora da caixa de spam.

## Stripe

1. Crie a conta com o CNPJ e ative **cartão** e **Pix** nas formas de pagamento.
2. Crie uma chave secreta de produção. Chaves de teste são recusadas em produção.
3. Cadastre o webhook `https://www.cavalcanticonsulting.com/api/stripe/webhook` com os eventos:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `charge.refunded`
   - `charge.dispute.created`
   - `charge.dispute.closed`
4. Copie o segredo do webhook para `STRIPE_WEBHOOK_SECRET` e publique novamente.
5. Faça uma compra real de baixo valor, confira a entrega e reembolse pela Stripe.

O reembolso é feito na Stripe. O site atualiza o pedido e, se for total, retira o acesso. O [Pix aceita reembolso em até 90 dias](https://docs.stripe.com/payments/pix), contestações de Pix não podem ser respondidas e o limite padrão por pagamento é o equivalente a US$ 3.000.

A Stripe não emite nota fiscal de serviço. Isso deve ser feito no emissor do município ou por um serviço à parte.

## Google Ads, Analytics e LinkedIn

Configure as etiquetas dentro do Tag Manager. O site envia `page_view`, `solution_viewed`, `product_viewed`, `assessment_started` e `assessment_result_viewed` para o `dataLayer` somente após o aceite. Leads, qualificação e pagamentos ficam registrados no banco, com UTM e `gclid`.

## Agendamento

Em **Configurações**, preencha o link da reunião, os horários e ligue a agenda. Por padrão, só leads qualificados recebem o convite.
