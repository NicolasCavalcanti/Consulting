import type { Faq, Localized, ProductContent } from "./types";

type Seed = {
  key: string; slugPt: string; slugEn: string; category: "report" | "kit"; deliveryType: "static_download" | "personalized_report";
  version: string; languages: string[]; sort: number; relatedServiceKey: string; relatedProductKey: string; prices: { currency: string; amountCents: number }[]; content: Localized<ProductContent>;
};
const f = (q: string, a: string): Faq => ({ q, a });

export const PRODUCTS: Seed[] = [
  {
    key: "project-intelligence-report", slugPt: "relatorio-de-saude-do-projeto", slugEn: "project-intelligence-report", category: "report", deliveryType: "personalized_report",
    version: "1.0", languages: ["pt", "en"], sort: 1, relatedServiceKey: "project-x-ray", relatedProductKey: "value-governance-kit", prices: [{ currency: "BRL", amountCents: 69_700 }],
    content: {
      pt: {
        name: "Project Intelligence Report", headline: "Relatório executivo de saúde do projeto",
        summary: "Um PDF executivo sobre o seu projeto, com pontuação por dimensão, indicadores de prazo e custo, prioridades e plano de 30, 60 e 90 dias.",
        metaTitle: "Relatório de saúde do projeto em PDF", metaDescription: "Relatório executivo em PDF sobre o seu projeto: pontuação, índices de prazo e custo, riscos, prioridades e plano de ação de 30, 60 e 90 dias.",
        problem: "Você sabe que o projeto não vai bem, mas precisa de um documento organizado para mostrar onde agir primeiro.",
        audience: ["Gerentes de projeto e heads de PMO", "Patrocinadores que vão a um comitê", "Consultores independentes"],
        benefit: "Leve ao comitê um documento com prioridades claras em vez de uma lista de impressões.",
        deliverables: ["Relatório executivo em PDF", "Resumo das informações fornecidas", "Pontuação geral e avaliação das seis dimensões", "Índices de prazo e custo e projeções", "Fragilidades, riscos e recomendações", "Prioridades ordenadas com critério explícito", "Plano de ação de 30, 60 e 90 dias", "Metodologia e limitações"],
        formats: "PDF em português ou inglês, conforme o idioma da compra", requirements: ["Responder ao diagnóstico gratuito, com 12 perguntas", "Informar dados complementares: prazos, percentual concluído e percentual gasto"],
        license: "Uso interno da empresa compradora, para um projeto. Pode ser apresentado à diretoria e a fornecedores do projeto. Não pode ser revendido.",
        deliveryTime: "Minutos após o envio das informações complementares",
        limitations: ["Análise automatizada, baseada apenas nos dados que você informar", "Não verifica evidências e não substitui uma avaliação independente", "As projeções são lineares e servem de referência, não de previsão"],
        usage: ["Entre na sua conta e complete as informações do relatório.", "Baixe o PDF quando estiver pronto.", "Discuta as três primeiras prioridades com o patrocinador.", "Refaça o diagnóstico gratuito em 90 dias para comparar."],
        faq: [f("O que vem a mais em relação ao diagnóstico gratuito?", "O diagnóstico mostra a pontuação e recomendações iniciais. O relatório acrescenta os números do projeto, compara prazo e custo com o avanço, ordena as prioridades e monta o plano de 90 dias."), f("Posso corrigir as informações depois?", "Revise antes de enviar: o relatório é gerado uma vez por compra. Se houver erro, fale com o suporte."), f("Usam inteligência artificial?", "Não nesta versão. Os cálculos e as recomendações seguem regras fixas, descritas no próprio relatório.")],
      },
      en: {
        name: "Project Intelligence Report", headline: "Executive project health report",
        summary: "An executive PDF on your project, with a score per dimension, schedule and cost indicators, priorities and a 30, 60 and 90-day plan.",
        metaTitle: "Project Health Report in PDF", metaDescription: "An executive PDF report on your project: score, schedule and cost indices, risks, priorities and a 30, 60 and 90-day action plan.",
        problem: "You know the project is not going well, but need an organized document to show where to act first.",
        audience: ["Project managers and heads of PMO", "Sponsors preparing for a committee", "Independent consultants"],
        benefit: "Take a document with clear priorities to the committee instead of a list of impressions.",
        deliverables: ["Executive report in PDF", "Summary of the information provided", "Overall score and assessment of the six dimensions", "Schedule and cost indices and projections", "Weaknesses, risks and recommendations", "Ranked priorities with explicit criteria", "30, 60 and 90-day action plan", "Methodology and limitations"],
        formats: "PDF in English or Portuguese, matching the language of purchase", requirements: ["Complete the free 12-question assessment", "Provide additional data: timeline, percentage complete and percentage spent"],
        license: "Internal use by the buying company, for one project. May be shown to its board and project vendors. May not be resold.",
        deliveryTime: "Minutes after you submit the additional information",
        limitations: ["Automated analysis based only on the data you provide", "Does not verify evidence or replace an independent review", "Projections are linear and are a reference, not a forecast"],
        usage: ["Sign in and complete the report details.", "Download the PDF when it is ready.", "Discuss the first three priorities with the sponsor.", "Retake the free assessment in 90 days to compare."],
        faq: [f("What does it add to the free assessment?", "The assessment shows the score and initial recommendations. The report adds your project's figures, compares time and cost with progress, ranks priorities and builds the 90-day plan."), f("Can I correct the information later?", "Review it before submitting: the report is generated once per purchase. If there is a mistake, contact support."), f("Do you use artificial intelligence?", "Not in this version. Calculations and recommendations follow fixed rules, described in the report itself.")],
      },
    },
  },
  {
    key: "value-governance-kit", slugPt: "kit-governanca-de-valor", slugEn: "value-governance-kit", category: "kit", deliveryType: "static_download",
    version: "1.0", languages: ["pt"], sort: 2, relatedServiceKey: "value-blueprint", relatedProductKey: "project-intelligence-report", prices: [{ currency: "BRL", amountCents: 149_700 }],
    content: {
      pt: {
        name: "Value Governance Kit", headline: "Kit de governança e realização de benefícios",
        summary: "Planilhas e documentos editáveis para definir, medir e comprovar o valor dos projetos, do business case à captura mensal de benefícios.",
        metaTitle: "Kit de realização de benefícios e business case", metaDescription: "Planilhas e documentos editáveis: registro de benefícios, business case, captura mensal, matriz RACI, checklists, painel e manual de uso.",
        problem: "Montar do zero um modelo de realização de benefícios leva semanas e costuma parar na discussão de formato.",
        audience: ["Heads de PMO e de transformação", "Controladoria e planejamento financeiro", "Consultores independentes"],
        benefit: "Comece a registrar e medir benefícios nesta semana, com fórmulas prontas e regras escritas.",
        deliverables: ["Framework de realização de valor", "Registro de benefícios com cálculo de atingimento", "Modelo de business case com VPL, TIR e payback", "Captura mensal de benefícios com previsto e realizado", "Matriz RACI", "Checklist de evidências", "Checklist de validação", "Modelo de governança", "Painel demonstrativo", "Manual de utilização"],
        formats: "1 planilha Excel (.xlsx) e 3 documentos Word (.docx), em português", requirements: ["Excel 2016 ou mais recente, ou editor compatível", "Conhecimento básico de planilhas"],
        license: "Uso interno por uma empresa, sem limite de projetos. Consultores podem usar com seus clientes, sem revender nem distribuir os arquivos originais.",
        deliveryTime: "Imediata após a confirmação do pagamento",
        limitations: ["São modelos: precisam ser adaptados às regras da sua empresa", "Os números de exemplo são ilustrativos", "Não inclui consultoria nem suporte à implantação"],
        usage: ["Leia o manual, que indica a ordem de uso.", "Preencha o business case da primeira iniciativa.", "Transfira os benefícios para o registro e valide a linha de base com o financeiro.", "Atualize a captura todo mês e acompanhe o painel."],
        faq: [f("Os arquivos são editáveis?", "Sim. Nenhuma planilha ou documento é protegido por senha."), f("Existe versão em inglês?", "Ainda não. Os arquivos desta versão estão em português."), f("Recebo atualizações?", "Correções da versão 1.x ficam disponíveis na sua conta sem custo.")],
      },
      en: {
        name: "Value Governance Kit", headline: "Benefits realization and governance kit",
        summary: "Editable spreadsheets and documents to define, measure and prove project value, from business case to monthly benefits capture. Files in Portuguese.",
        metaTitle: "Benefits Realization Kit (files in Portuguese)", metaDescription: "Editable spreadsheets and documents: benefits register, business case, monthly capture, RACI, checklists, dashboard and manual. Files in Portuguese.",
        problem: "Building a benefits realization model from scratch takes weeks and often stalls on format.",
        audience: ["Heads of PMO and transformation", "Financial control and planning", "Independent consultants"],
        benefit: "Start recording and measuring benefits this week, with ready formulas and written rules.",
        deliverables: ["Value realization framework", "Benefits register with achievement calculation", "Business case model with NPV, IRR and payback", "Monthly benefits capture, planned and actual", "RACI matrix", "Evidence checklist", "Validation checklist", "Governance model", "Sample dashboard", "User manual"],
        formats: "1 Excel workbook (.xlsx) and 3 Word documents (.docx), in Portuguese", requirements: ["Excel 2016 or later, or a compatible editor", "Basic spreadsheet knowledge", "Files in this version are in Portuguese"],
        license: "Internal use by one company, with no project limit. Consultants may use it with clients, without reselling or distributing the original files.",
        deliveryTime: "Immediate after payment confirmation",
        limitations: ["These are templates: adapt them to your company's rules", "Example figures are illustrative", "Does not include consulting or implementation support"],
        usage: ["Read the manual, which gives the order of use.", "Complete the business case for the first initiative.", "Move the benefits to the register and validate the baseline with finance.", "Update the capture monthly and follow the dashboard."],
        faq: [f("Are the files editable?", "Yes. No spreadsheet or document is password protected."), f("Is there an English version?", "Not yet. The files in this version are in Portuguese."), f("Do I get updates?", "Corrections to version 1.x are available in your account at no cost.")],
      },
    },
  },
];
