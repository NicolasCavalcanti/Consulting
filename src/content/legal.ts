import type { Localized } from "./types";

/** Drafts written for the founder's (and counsel's) review before launch. See docs/LAUNCH_CHECKLIST.md. */
export const LEGAL_UPDATED = "2026-12-23";
type Doc = { title: string; metaDescription: string; body: string };

export const PRIVACY: Localized<Doc> = {
  pt: {
    title: "Política de privacidade", metaDescription: "Quais dados a Cavalcanti Consulting coleta, por que, por quanto tempo e como exercer seus direitos previstos na LGPD.",
    body: `Esta política explica como a Cavalcanti Consulting ({company}) trata dados pessoais neste site. O contato para qualquer assunto de privacidade é {email}.

## Dados que coletamos e por quê

| Situação | Dados | Finalidade | Base legal (LGPD) |
|---|---|---|---|
| Diagnóstico | Respostas sobre o projeto, sem identificação | Calcular e mostrar o resultado | Execução de procedimento a seu pedido |
| Cópia do resultado | E-mail | Enviar o resultado | Execução de procedimento a seu pedido |
| Briefing | Nome, e-mail, empresa, cargo e descrição | Responder e preparar uma proposta | Procedimentos preliminares a contrato |
| Compra | Nome, e-mail, empresa e pedido | Entregar o produto e cumprir obrigações fiscais | Contrato e obrigação legal |
| Oportunidade profissional | Dados do recrutador e da vaga | Avaliar e responder | Legítimo interesse |
| Novidades por e-mail | E-mail | Enviar conteúdo | Consentimento |
| Navegação | Páginas visitadas, origem da visita e um identificador que dura só a sessão do navegador | Medir o uso do site | Legítimo interesse |

Não pedimos documentos confidenciais nem dados sensíveis. Pedimos que você também não os inclua nos campos de texto.

## Cookies e armazenamento

Usamos um cookie essencial para manter você conectado à sua conta. No seu navegador ficam guardados o andamento do diagnóstico e a origem da visita. Cookies de medição ou publicidade de terceiros só são usados se você aceitar.

## Com quem compartilhamos

Apenas com fornecedores necessários ao funcionamento: hospedagem e banco de dados, envio de e-mails e processamento de pagamentos (Stripe). Alguns ficam fora do Brasil e seguem as garantias exigidas pela LGPD. Não vendemos dados e não os usamos para treinar modelos de inteligência artificial.

## Por quanto tempo guardamos

- Diagnósticos sem identificação: até 24 meses.
- Contatos e propostas: até 24 meses após a última interação.
- Pedidos e pagamentos: pelo prazo da legislação fiscal.
- Registros de acesso: até 6 meses.

## Seus direitos

Você pode pedir confirmação, acesso, correção, portabilidade, exclusão e a revogação do consentimento. Use a página de [suporte](/suporte) ou escreva para {email}. Respondemos em até 15 dias. Você também pode recorrer à Autoridade Nacional de Proteção de Dados (ANPD).

## Segurança

Usamos conexão criptografada, armazenamento privado, controle de acesso e registro das ações administrativas. Se houver um incidente com risco relevante, avisaremos você e a ANPD.`,
  },
  en: {
    title: "Privacy policy", metaDescription: "What data Cavalcanti Consulting collects, why, for how long and how to exercise your rights.",
    body: `This policy explains how Cavalcanti Consulting ({company}) handles personal data on this site. The contact for any privacy matter is {email}.

## What we collect and why

| Situation | Data | Purpose | Legal basis |
|---|---|---|---|
| Assessment | Answers about the project, not identified | Calculate and show the result | Steps taken at your request |
| Copy of the result | E-mail | Send the result | Steps taken at your request |
| Briefing | Name, e-mail, company, role and description | Reply and prepare a proposal | Steps prior to a contract |
| Purchase | Name, e-mail, company and order | Deliver the product and meet tax duties | Contract and legal obligation |
| Professional opportunity | Recruiter and position data | Evaluate and reply | Legitimate interest |
| News by e-mail | E-mail | Send content | Consent |
| Browsing | Pages visited, source of visit and an identifier that lasts only for the browser session | Measure site usage | Legitimate interest |

We do not ask for confidential documents or sensitive data. Please do not include them in text fields.

## Cookies and storage

We use one essential cookie to keep you signed in. Your browser stores your assessment progress and the source of your visit. Third-party measurement or advertising cookies are used only if you accept them.

## Who we share it with

Only with suppliers needed to run the service: hosting and database, e-mail delivery and payment processing (Stripe). Some are outside Brazil and follow the safeguards required by law. We do not sell data and do not use it to train artificial intelligence models.

## How long we keep it

- Unidentified assessments: up to 24 months.
- Contacts and proposals: up to 24 months after the last interaction.
- Orders and payments: for the period required by tax law.
- Access records: up to 6 months.

## Your rights

You can request confirmation, access, correction, portability, deletion and withdrawal of consent. Use the [support](/en/support) page or write to {email}. We reply within 15 days. You may also contact the Brazilian data protection authority (ANPD) or your local authority.

## Security

We use encrypted connections, private storage, access control and a record of administrative actions. If an incident creates a relevant risk, we will notify you and the authority.`,
  },
};

export const TERMS: Localized<Doc> = {
  pt: {
    title: "Termos de uso", metaDescription: "Condições de uso do site, dos diagnósticos gratuitos e dos produtos digitais da Cavalcanti Consulting.",
    body: `Ao usar este site ou comprar um produto, você concorda com estes termos. O site é operado por {company}. Contato: {email}.

## Diagnósticos gratuitos

Os diagnósticos são instrumentos de autoavaliação. O resultado depende das respostas dadas e não constitui auditoria, parecer técnico ou comparação com o mercado.

## Produtos digitais

- A descrição de cada produto informa entregáveis, formato, requisitos, prazo de entrega e licença.
- O acesso é liberado depois da confirmação do pagamento.
- A licença é de uso, limitada ao que está descrito no produto. Não é permitido revender, publicar ou distribuir os arquivos.
- Relatórios automatizados são gerados com os dados que você informa. A conferência desses dados é sua responsabilidade.

## Consultoria

Os valores publicados são iniciais. Escopo, prazo, preço e condições valem a partir da proposta aceita por escrito pelas duas partes. O envio de um briefing não cria obrigação de contratação.

## Resultados

Não há garantia de retorno financeiro. As recomendações apoiam decisões, que continuam sendo suas.

## Propriedade intelectual

Textos, métodos, modelos e a marca Cavalcanti Consulting são protegidos. Você pode citar trechos dos artigos com indicação da fonte e link.

## Sua conta

O acesso é feito por link enviado ao seu e-mail. Mantenha a caixa de e-mail protegida e avise se notar uso indevido.

## Responsabilidade

Respondemos por defeitos dos produtos e serviços na forma da lei. Não respondemos por decisões tomadas com base em dados incorretos fornecidos pelo usuário.

## Lei aplicável

Aplica-se a lei brasileira. Consumidores podem acionar o foro do seu domicílio.

## Mudanças

Podemos atualizar estes termos. Para compras já feitas, vale a versão aceita na data do pedido.`,
  },
  en: {
    title: "Terms of use", metaDescription: "Conditions for using the site, free assessments and digital products of Cavalcanti Consulting.",
    body: `By using this site or buying a product, you agree to these terms. The site is operated by {company}. Contact: {email}.

## Free assessments

Assessments are self-assessment tools. The result depends on the answers given and is not an audit, technical opinion or market comparison.

## Digital products

- Each product description states deliverables, format, requirements, delivery time and license.
- Access opens after payment is confirmed.
- You receive a license to use, limited to what the product describes. You may not resell, publish or distribute the files.
- Automated reports are generated from the data you provide. Checking that data is your responsibility.

## Consulting

Published fees are starting points. Scope, timeline, price and conditions apply once a proposal is accepted in writing by both parties. Sending a briefing creates no obligation to hire.

## Results

Financial return is not guaranteed. Recommendations support decisions, which remain yours.

## Intellectual property

Texts, methods, templates and the Cavalcanti Consulting brand are protected. You may quote excerpts from articles with attribution and a link.

## Your account

Access is through a link sent to your e-mail. Keep your mailbox secure and tell us if you notice misuse.

## Liability

We are liable for defects in products and services as provided by law. We are not liable for decisions based on incorrect data supplied by the user.

## Governing law

Brazilian law applies. Consumers may bring claims in the courts of their place of residence.

## Changes

We may update these terms. For purchases already made, the version accepted on the order date applies.`,
  },
};

export const REFUND: Localized<Doc> = {
  pt: {
    title: "Política comercial e de reembolso", metaDescription: "Condições de compra, entrega, direito de arrependimento em 7 dias e reembolso dos produtos digitais da Cavalcanti Consulting.",
    body: `## Direito de arrependimento

Você pode desistir da compra de um produto digital em até 7 dias corridos após a confirmação do pagamento, sem precisar explicar o motivo, conforme o artigo 49 do Código de Defesa do Consumidor. O valor é devolvido integralmente pelo mesmo meio de pagamento.

## Depois de 7 dias

Há reembolso ou correção quando o arquivo está com defeito, o produto não corresponde à descrição ou o relatório não pôde ser gerado.

## Como pedir

Use a página de [suporte](/suporte), escolha "Reembolso" e informe o número do pedido. Respondemos em até dois dias úteis. O prazo para o valor aparecer depende do banco ou da operadora do cartão.

## O que acontece com o acesso

Após o reembolso total, o acesso ao produto é encerrado e a licença de uso deixa de valer.

## Consultoria

Serviços de consultoria seguem as condições de cancelamento da proposta aceita.

## Preços

Os preços são exibidos antes do pagamento, na moeda da compra. Mudanças de preço não afetam pedidos já pagos.`,
  },
  en: {
    title: "Sales and refund policy", metaDescription: "Purchase conditions, delivery, the 7-day right of withdrawal and refunds for Cavalcanti Consulting digital products.",
    body: `## Right of withdrawal

You may cancel the purchase of a digital product within 7 calendar days of payment confirmation, with no need to give a reason. The full amount is returned through the same payment method.

## After 7 days

A refund or correction is available when a file is defective, the product does not match its description or the report could not be generated.

## How to request it

Use the [support](/en/support) page, choose "Refund" and enter your order number. We reply within two business days. When the amount appears depends on your bank or card issuer.

## What happens to access

After a full refund, access to the product ends and the license is no longer valid.

## Consulting

Consulting services follow the cancellation terms of the accepted proposal.

## Prices

Prices are shown before payment, in the currency of purchase. Price changes do not affect orders already paid.`,
  },
};
