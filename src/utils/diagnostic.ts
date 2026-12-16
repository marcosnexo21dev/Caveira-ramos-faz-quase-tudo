import { BRAND_INFO } from '../data/siteData.ts';

export type OperationType =
  | 'frota-leve'
  | 'carga-alto-valor'
  | 'locadora-associacao'
  | 'patrimonial-galpao'
  | 'executivo-turista-vip'
  | 'consultoria-auditoria';

export type RiskScenario =
  | 'roubo-rota'
  | 'jammer-sinal'
  | 'apropriacao'
  | 'sinistro-tombamento'
  | 'protecao-vip-blindado'
  | 'auditoria-drones';

export type CoverageScope = 'grande-rio' | 'interior-rj' | 'sudeste' | 'nacional';
export type FleetVolume = 'ate-20' | '21-100' | '101-500' | 'acima-500';

export interface DiagnosticAnswers {
  operationTypes: OperationType[];
  riskScenario: RiskScenario | null;
  coverageScope: CoverageScope | null;
  fleetVolume: FleetVolume | null;
}

export interface DiagnosticRecommendation {
  protocolCode: string;
  planTitle: string;
  priorityLevel: 'Crítico · Alta Exposição' | 'Estratégico · Operação Contínua' | 'Essencial · Sob Demanda';
  targetSla: string;
  recommendedServiceId: string;
  recommendedServiceLabel: string;
  technologies: string[];
  deliverables: string[];
  summaryText: string;
}

export const OPERATION_LABELS: Record<OperationType, string> = {
  'carga-alto-valor': 'Escolta de cargas e operações rodoviárias',
  'executivo-turista-vip': 'Executivos, famosos ou turistas em blindados',
  'consultoria-auditoria': 'Consultoria em segurança pessoal e empresarial ou auditoria',
  'frota-leve': 'Frota de veículos leves e utilitários',
  'locadora-associacao': 'Locadora ou proteção veicular',
  'patrimonial-galpao': 'Galpão logístico, indústria ou condomínio',
};

export const RISK_LABELS: Record<RiskScenario, string> = {
  'roubo-rota': 'Escolta velada (Corolla/Azera preto) e prevenção de roubo em rota',
  'protecao-vip-blindado': 'Consultoria em segurança pessoal, transporte blindado VIP ou turistas no RJ',
  'auditoria-drones': 'Auditoria/investigação interna, consultoria ou varredura com drones',
  'jammer-sinal': 'Bloqueio de sinal (jammer), perda de rastreamento e busca aérea/RF',
  apropriacao: 'Apropriação indébita e recuperação discreta de ativos',
  'sinistro-tombamento': 'Tombamento, pane crítica e preservação de carga',
};

export const COVERAGE_LABELS: Record<CoverageScope, string> = {
  'grande-rio': 'Capital RJ, Aeroportos (GIG/SDU) e Grande Rio',
  'interior-rj': 'Todo o Estado do RJ (Lagos, Costa Verde, Serra, Dutra e BR-101)',
  sudeste: 'Corredor Sudeste (RJ · SP · MG · ES)',
  nacional: 'Operação interestadual ou consultoria nacional',
};

export const VOLUME_LABELS: Record<FleetVolume, string> = {
  'ate-20': 'Atendimento pontual, diária VIP ou até 20 embarques/mês',
  '21-100': '21 a 100 veículos, viagens ou diárias/mês',
  '101-500': '101 a 500 ativos ou operação corporativa contínua',
  'acima-500': 'Acima de 500 ativos ou contrato nacional dedicado',
};

export function evaluateDiagnostic(answers: DiagnosticAnswers): DiagnosticRecommendation {
  const ops: OperationType[] =
    answers.operationTypes.length > 0 ? answers.operationTypes : ['frota-leve'];
  const risk = answers.riskScenario ?? 'roubo-rota';
  const scope = answers.coverageScope ?? 'grande-rio';
  const volume = answers.fleetVolume ?? '21-100';

  const isVipOrTourist =
    risk === 'protecao-vip-blindado' ||
    (ops.includes('executivo-turista-vip') && risk !== 'jammer-sinal' && risk !== 'sinistro-tombamento');
  const isAuditOrConsulting =
    risk === 'auditoria-drones' ||
    (ops.includes('consultoria-auditoria') &&
      risk !== 'jammer-sinal' &&
      risk !== 'apropriacao' &&
      risk !== 'sinistro-tombamento');

  const isHighRiskCargo = ops.includes('carga-alto-valor') || risk === 'jammer-sinal';
  const isHighVolume = volume === '101-500' || volume === 'acima-500';
  const isPreservationFocus = risk === 'sinistro-tombamento' || ops.includes('patrimonial-galpao');

  let recommendedServiceId = 'pronta-resposta-24h';
  let recommendedServiceLabel = 'Pronta Resposta Tática 24h';

  if (risk === 'jammer-sinal') {
    recommendedServiceId = 'varredura-rf';
    recommendedServiceLabel = 'Varredura por Radiofrequência (RF) e Drones';
  } else if (isVipOrTourist) {
    if (scope === 'interior-rj') {
      recommendedServiceId = 'transporte-turistas-rj';
      recommendedServiceLabel = 'Transporte de Turistas em Todo o Estado do Rio de Janeiro';
    } else if (ops.includes('consultoria-auditoria')) {
      recommendedServiceId = 'seguranca-pessoal-empresarial';
      recommendedServiceLabel = 'Consultoria em Segurança Pessoal e Empresarial';
    } else {
      recommendedServiceId = 'transporte-executivos-blindados';
      recommendedServiceLabel = 'Transporte de Executivos e Famosos em Veículos Blindados';
    }
  } else if (isAuditOrConsulting) {
    if (ops.includes('carga-alto-valor')) {
      recommendedServiceId = 'consultoria-operacoes-rodoviarias';
      recommendedServiceLabel = 'Consultoria em Operações Rodoviárias';
    } else if (ops.includes('patrimonial-galpao') && risk === 'auditoria-drones') {
      recommendedServiceId = 'buscas-varreduras-drones';
      recommendedServiceLabel = 'Buscas e Varreduras com Drones';
    } else if (ops.includes('patrimonial-galpao')) {
      recommendedServiceId = 'consultoria-servicos';
      recommendedServiceLabel = 'Consultoria em Serviços';
    } else if (isHighVolume) {
      recommendedServiceId = 'auditoria-investigacao-interna';
      recommendedServiceLabel = 'Auditoria e Investigação Interna';
    } else {
      recommendedServiceId = 'consultoria-seguranca-privada';
      recommendedServiceLabel = 'Consultoria em Segurança Privada';
    }
  } else if (
    risk === 'apropriacao' ||
    (ops.includes('locadora-associacao') && !ops.includes('carga-alto-valor'))
  ) {
    recommendedServiceId = 'recuperacao-veicular';
    recommendedServiceLabel = 'Recuperação de Veículos e Frotas';
  } else if (isPreservationFocus) {
    recommendedServiceId = 'preservacao-sinistro';
    recommendedServiceLabel = 'Preservação de Carga e Sinistros';
  } else if (ops.includes('carga-alto-valor')) {
    recommendedServiceId = 'escolta-preventiva';
    recommendedServiceLabel = 'Escolta Descaracterizada (Corolla e Azera Preto)';
  }

  const priorityLevel: DiagnosticRecommendation['priorityLevel'] =
    isHighRiskCargo || isHighVolume || isVipOrTourist
      ? 'Crítico · Alta Exposição'
      : scope === 'sudeste' || scope === 'nacional' || isAuditOrConsulting
      ? 'Estratégico · Operação Contínua'
      : 'Essencial · Sob Demanda';

  const targetSla =
    scope === 'grande-rio'
      ? 'Chegada média < 22 min · Despacho em até 3 min'
      : scope === 'interior-rj'
      ? 'Cobertura integral no Estado do RJ · Central 24h'
      : 'Acionamento em até 3 min com coordenação interestadual 24/7';

  const protocolCode = isVipOrTourist
    ? 'PR-VIP-BLINDADO'
    : isAuditOrConsulting
    ? 'PR-INTELIGÊNCIA'
    : isHighRiskCargo
    ? 'PR-TÁTICO-RF'
    : isPreservationFocus
    ? 'PR-PRESERVAÇÃO'
    : 'PR-RECUPERAÇÃO';

  const planTitle = isVipOrTourist
    ? 'Protocolo de Consultoria em Segurança Pessoal e Transporte Executivo Blindado'
    : isAuditOrConsulting
    ? 'Protocolo de Consultoria, Auditoria Interna e Varredura com Drones'
    : isHighRiskCargo
    ? 'Protocolo de Escolta Descaracterizada (Corolla/Azera Preto) com Drones e RF'
    : isPreservationFocus
    ? 'Protocolo de Pronta Resposta e Preservação de Sinistros'
    : 'Protocolo de Pronta Resposta e Recuperação Veicular 24h';

  const technologies: string[] = [
    'Central de Comando 24/7',
    'Corolla e Azera Pretos Descaracterizados (Sem Adesivos/Giroscópios)',
  ];
  if (isVipOrTourist) {
    technologies.push('Blindagem Certificada Nível III-A');
  }
  if (risk === 'jammer-sinal' || ops.includes('carga-alto-valor')) {
    technologies.push('Antenas Direcionais RF (Anti-Jammer)');
    technologies.push('Drones de Varredura Aérea');
  } else if (isAuditOrConsulting) {
    technologies.push('Drones de Varredura e Inteligência Probatória');
  }
  if (ops.includes('carga-alto-valor') || scope === 'sudeste' || scope === 'nacional') {
    technologies.push('Integração com Gerenciadora de Risco');
  }
  technologies.push('Relatório Técnico Auditável');

  const deliverables: string[] = [
    `Foco principal: ${recommendedServiceLabel}`,
    `Cobertura configurada para ${COVERAGE_LABELS[scope]}`,
    'Operação 100% discreta em veículos pretos descaracterizados, sem adesivos ou giroscópios',
    'Documentação técnica confidencial com conformidade LGPD e opção de NDA',
  ];

  if (risk === 'jammer-sinal') {
    deliverables.splice(
      1,
      0,
      'Varredura ativa por radiofrequência e drones para localização sob bloqueadores GPS/GSM'
    );
  }

  const opsText = ops.map((op) => OPERATION_LABELS[op]).join(', ');
  const summaryText = `Diagnóstico ${protocolCode} — Operação: ${opsText} | Cenário: ${RISK_LABELS[risk]} | Região: ${COVERAGE_LABELS[scope]} | Escala: ${VOLUME_LABELS[volume]}. Recomendação: ${planTitle}.`;

  return {
    protocolCode,
    planTitle,
    priorityLevel,
    targetSla,
    recommendedServiceId,
    recommendedServiceLabel,
    technologies,
    deliverables,
    summaryText,
  };
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${BRAND_INFO.phoneE164}?text=${encodeURIComponent(message)}`;
}
