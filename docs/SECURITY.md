# Segurança e privacidade

## Controles implementados

- [x] Acesso por link de uso único, válido por 20 minutos. O token é guardado só como hash
- [x] Sessão em cookie `HttpOnly`, `SameSite=Lax` e `Secure` em HTTPS: 30 dias para clientes, 12 horas para o administrador
- [x] Segundo fator TOTP opcional no painel, por decisão do fundador em 28/12/2026. Segredo cifrado e bloqueio de código repetido
- [x] Permissão validada no servidor em cada página, ação e arquivo
- [x] Arquivo privado só para o dono, com endereço assinado válido por 2 minutos que ainda exige a sessão
- [x] Webhook com assinatura verificada, idempotente e com conferência de valor e moeda
- [x] Preço definido no servidor. Dados de cartão nunca passam pelo site
- [x] Entradas validadas com esquema, consultas parametrizadas e HTML de artigos sanitizado
- [x] Limite de tentativas em formulários, acesso, segundo fator, checkout e eventos
- [x] CSP, HSTS, `nosniff`, bloqueio de iframe e política de permissões
- [x] Auditoria das ações do painel
- [x] Chaves de teste recusadas em produção. Provedor simulado aceito somente com `APP_ENV=test`
- [x] `.env` e arquivos pagos fora do repositório

## Privacidade

- [x] Diagnóstico sem cadastro e sem upload de documentos
- [x] Consentimento de marketing separado, registrado com data e origem, e descadastro em um clique
- [x] Exportação dos dados e pedido de anonimização pela área do cliente. Registros de compra são preservados
- [x] Etiquetas de terceiros somente após aceite
- [x] Nenhum dado enviado a provedor de IA
- [x] Limpeza automática de diagnósticos anônimos e visitas após 24 meses
- [ ] Contatos e propostas após 24 meses: a revisão é **manual** no painel, porque pode haver obrigação de guarda
- [ ] Revisão jurídica da política de privacidade, termos e reembolso

## Antes de publicar

- [x] Repositório público por decisão do fundador. Nunca versionar `.env`, dados de clientes ou os arquivos pagos
- [ ] Ativar segundo fator na caixa de e-mail de `ADMIN_EMAIL`, que recebe o acesso ao painel, e em GitHub, hospedagem, banco, Resend, Stripe e registro do domínio
- [ ] Guardar `APP_SECRET` e códigos de recuperação em cofre de senhas
- [ ] Ativar alertas de dependências no GitHub
- [ ] Aceitar os contratos de tratamento de dados dos operadores: hospedagem, banco, e-mail e pagamento

## Riscos conhecidos

| Risco | Situação |
| --- | --- |
| CSP permite script embutido | Aceito na ADR-08. O conteúdo é escrito só pelo administrador e é sanitizado |
| `npm audit` aponta itens em ferramentas de desenvolvimento | Não vão para o site em produção. Reavaliar a cada atualização |
| Não houve teste de invasão externo | Recomendado antes de vender para empresas grandes |

## Incidente

1. Conter: trocar a chave afetada, encerrar sessões (`delete from sessions`) e, se necessário, desligar a venda.
2. Preservar: copiar os logs e o banco antes de corrigir.
3. Avaliar quais titulares e dados foram atingidos.
4. Consultar assessoria jurídica sobre a comunicação à ANPD e aos titulares.
5. Registrar causa, impacto e correção.

## O que fica visível no repositório público

- As regras e os textos que geram o Project Intelligence Report. Quem souber programar pode gerar um relatório semelhante sem comprar.
- Os artigos ainda em rascunho e a documentação, inclusive esta lista de riscos.
- Três páginas de amostra do Value Governance Kit e três do relatório, as mesmas exibidas na loja.

Os arquivos editáveis do kit e o código que os produz não estão no repositório nem no histórico.
