import { BRAND_INFO } from '../data/siteData.ts';

export type OperationType = 'frota-leve' | 'carga-alto-valor' | 'locadora-associacao' | 'patrimonial-galpao';
export type RiskScenario = 'roubo-rota' | 'jammer-sinal' | 'apropriacao' | 'sinistro-tombamento';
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
  'frota-leve': 'Frota de veículos leves e utilitários',
  'carga-alto-valor': 'Transporte de cargas secas ou alto valor',
  'locadora-associacao': 'Locadora ou proteção veicular',
  'patrimonial-galpao': 'Galpão logístico e preservação patrimonial',
};

export const RISK_LABELS: Record<RiskScenario, string> = {
  'roubo-rota': 'Roubo, furto ou desvio de rota',
  'jammer-sinal': 'Bloqueio de sinal (jammer) e perda de rastreamento',
  apropriacao: 'Apropriação indébita e recuperação de ativos',
  'sinistro-tombamento': 'Tombamento, pane crítica e risco de saque',
};

export const COVERAGE_LABELS: Record<CoverageScope, string> = {
  'grande-rio': 'Capital, Grande Rio e Baixada Fluminense',
  'interior-rj': 'Estado do RJ (Dutra, BR-040, BR-101, Sul Fluminense)',
  sudeste: 'Corredor Sudeste (RJ · SP · MG · ES)',
  nacional: 'Operação interestadual com cobertura nacional',
};

export const VOLUME_LABELS: Record<FleetVolume, string> = {
  'ate-20': 'Até 20 veículos ou embarques/mês',
  '21-100': '21 a 100 veículos ou embarques/mês',
  '101-500': '101 a 500 veículos ou embarques/mês',
  'acima-500': 'Acima de 500 ativos monitorados',
};

export function evaluateDiagnostic(answers: DiagnosticAnswers): DiagnosticRecommendation {
  const ops: OperationType[] =
    answers.operationTypes.length > 0 ? answers.operationTypes : ['frota-leve'];
  const risk = answers.riskScenario ?? 'roubo-rota';
  const scope = answers.coverageScope ?? 'grande-rio';
  const volume = answers.fleetVolume ?? '21-100';

  const isHighRiskCargo = ops.includes('carga-alto-valor') || risk === 'jammer-sinal';
  const isHighVolume = volume === '101-500' || volume === 'acima-500';
  const isPreservationFocus = risk === 'sinistro-tombamento' || ops.includes('patrimonial-galpao');

  let recommendedServiceId = 'pronta-resposta-24h';
  let recommendedServiceLabel = 'Pronta Resposta Tática 24h';

  if (risk === 'jammer-sinal') {
    recommendedServiceId = 'varredura-rf';
    recommendedServiceLabel = 'Varredura por Radiofrequência (RF)';
  } else if (risk === 'apropriacao' || (ops.includes('locadora-associacao') && !ops.includes('carga-alto-valor'))) {
    recommendedServiceId = 'recuperacao-veicular';
    recommendedServiceLabel = 'Recuperação de Veículos e Frotas';
  } else if (isPreservationFocus) {
    recommendedServiceId = 'preservacao-sinistro';
    recommendedServiceLabel = 'Preservação de Carga e Sinistros';
  } else if (ops.includes('carga-alto-valor') && (scope === 'sudeste' || scope === 'nacional')) {
    recommendedServiceId = 'escolta-preventiva';
    recommendedServiceLabel = 'Escolta e Apoio Preventivo em Rota';
  }

  const priorityLevel: DiagnosticRecommendation['priorityLevel'] =
    isHighRiskCargo || isHighVolume
      ? 'Crítico · Alta Exposição'
      : scope === 'sudeste' || scope === 'nacional'
      ? 'Estratégico · Operação Contínua'
      : 'Essencial · Sob Demanda';

  const targetSla =
    scope === 'grande-rio'
      ? 'Chegada média < 22 min · Despacho em até 3 min'
      : scope === 'interior-rj'
      ? 'Chegada média 22–35 min · Despacho imediato 24h'
      : 'Acionamento em até 3 min com coordenação interestadual 24/7';

  const protocolCode = isHighRiskCargo
    ? 'PR-TÁTICO-RF'
    : isPreservationFocus
    ? 'PR-PRESERVAÇÃO'
    : 'PR-RECUPERAÇÃO';

  const planTitle = isHighRiskCargo
    ? 'Protocolo Tático Integrado com Varredura RF e Escolta'
    : isPreservationFocus
    ? 'Protocolo de Pronta Resposta e Preservação de Sinistros'
    : 'Protocolo de Pronta Resposta e Recuperação Veicular 24h';

  const technologies: string[] = ['Central de Comando 24/7', 'Despacho Georreferenciado'];
  if (risk === 'jammer-sinal' || ops.includes('carga-alto-valor')) {
    technologies.push('Antenas Direcionais RF (Anti-Jammer)');
  }
  if (ops.includes('carga-alto-valor') || scope === 'sudeste' || scope === 'nacional') {
    technologies.push('Integração com Gerenciadora de Risco');
  }
  technologies.push('Relatório Técnico Auditável');

  const deliverables: string[] = [
    `Foco principal: ${recommendedServiceLabel}`,
    `Cobertura configurada para ${COVERAGE_LABELS[scope]}`,
    'Acionamento direto com confirmação de saída e atualização contínua em campo',
    'Relatório técnico fotográfico e cronológico para seguradora e compliance',
  ];

  if (risk === 'jammer-sinal') {
    deliverables.splice(1, 0, 'Varredura ativa por radiofrequência para localização sob bloqueadores GPS/GSM');
  }

  const opsText = ops.map((op) => OPERATION_LABELS[op]).join(', ');
  const summaryText = `Diagnóstico ${protocolCode} — Operação: ${opsText} | Risco principal: ${RISK_LABELS[risk]} | Região: ${COVERAGE_LABELS[scope]} | Volume: ${VOLUME_LABELS[volume]}. Recomendação: ${planTitle}.`;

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
