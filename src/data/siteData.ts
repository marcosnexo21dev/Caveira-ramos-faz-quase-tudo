export const BRAND_INFO = {
  name: 'Caveira Pronta Resposta',
  shortName: 'Caveira',
  tagline: 'Escolta de Valores · Escolta Empresarial · Pronta Resposta 24h',
  phoneDisplay: '(21) 99610-1925',
  phoneE164: '5521996101925',
  email: 'contato@caveira.prontaresposta.com',
  domainDisplay: 'caveira.prontaresposta.com',
  headquarters: 'Rio de Janeiro · RJ',
  coverageSummary:
    'Atuação imediata no Estado do Rio de Janeiro, Eixo Sudeste e coordenação nacional 24h',
} as const;

export const MEDIA_ASSETS = {
  logo: '/images/caveira-marca.webp',
  heroEscortHighway: '/images/hero_escort_highway.webp',
  heroVehicle: '/images/hero_tactical_response.webp',
  commandCenter: '/images/service_command_center.webp',
  vehicleRecovery: '/images/service_vehicle_recovery.webp',
  rfRecovery: '/images/service_rf_recovery.webp',
  cargoEscort: '/images/service_cargo_escort.webp',
  cargoPreservation: '/images/service_cargo_preservation.webp',
  auditDossier: '/images/service_audit_dossier.webp',
  rioCorridors: '/images/coverage_rio_corridors.webp',
} as const;

export const RISK_MANAGERS = [
  'Buonny',
  'Pamcary',
  'Brasil Risk',
  'Omnilink',
  'Sascar',
  'Opentech',
  'Autotrac',
  'Sighra',
] as const;

export const QUICK_ROUTE_PRESETS = [
  'Escolta armada na saída/entrada do RJ (Av. Brasil / Dutra)',
  'Pronta resposta 24h com busca RF para frota no Grande Rio',
  'Escolta preventiva interestadual RJ–SP ou RJ–MG',
  'Preservação de carga e atendimento de sinistro na BR-101 / BR-040',
] as const;

export type ServiceCategory = 'todos' | 'veicular' | 'cargas' | 'patrimonial';

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  category: Exclude<ServiceCategory, 'todos'>;
  categoryLabel: string;
  summary: string;
  sla: string;
  idealFor: string;
  responseGuarantee: string;
  image: string;
  imageAlt: string;
  featured?: boolean;
  deliverables: string[];
  protocolNote: string;
}

export const SERVICE_CATEGORIES: Array<{ id: ServiceCategory; label: string }> = [
  { id: 'todos', label: 'Todas' },
  { id: 'cargas', label: 'Cargas e Escolta' },
  { id: 'veicular', label: 'Veicular e RF' },
  { id: 'patrimonial', label: 'Sinistro e Auditoria' },
];

export const SERVICES: ServiceItem[] = [
  {
    id: 'pronta-resposta-24h',
    number: '01',
    title: 'Pronta Resposta Tática 24h',
    category: 'cargas',
    categoryLabel: 'Central própria 24/7',
    summary:
      'Despacho imediato de agentes em casos de roubo, desvio de rota, perda de sinal ou botão de pânico, integrado à sua gerenciadora de risco e forças policiais.',
    sla: 'Chegada média < 22 min',
    idealFor: 'Transportadoras, gerenciadoras de risco, seguradoras e entregas urbanas críticas.',
    responseGuarantee: 'Confirmação de deslocamento em até 3 minutos após o recebimento do alerta.',
    image: MEDIA_ASSETS.commandCenter,
    imageAlt: 'Central de comando 24 horas da Caveira Pronta Resposta monitorando rotas e alertas',
    featured: true,
    deliverables: [
      'Acionamento direto com confirmação de deslocamento em até 3 minutos',
      'Comunicação contínua com gerenciadora de risco, seguradora e polícia militar',
      'Acompanhamento cronológico completo do evento até a liberação do ativo',
    ],
    protocolNote:
      'Operação executada em estrita conformidade com protocolos de seguradoras e reguladoras de sinistro.',
  },
  {
    id: 'escolta-preventiva',
    number: '02',
    title: 'Escolta Blindada e Preventiva',
    category: 'cargas',
    categoryLabel: 'Alto valor · Corredores críticos',
    summary:
      'Acompanhamento tático dedicado conforme o valor da mercadoria, janela horária e mapa de risco rodoviário até a entrada segura no terminal de descarga.',
    sla: 'Proteção de ponta a ponta',
    idealFor: 'Cargas farmacêuticas, eletrônicos, valores empresariais e travessias no Grande Rio.',
    responseGuarantee: 'Briefing prévio de janela, pontos de parada segura e acompanhamento integral.',
    image: MEDIA_ASSETS.cargoEscort,
    imageAlt: 'Caminhão de carga pesada acompanhado por viatura blindada de escolta em rodovia',
    featured: true,
    deliverables: [
      'Análise prévia de trecho, pontos de parada segura e janelas de saída',
      'Acompanhamento dedicado em entradas e saídas críticas do Rio de Janeiro',
      'Integração direta entre motorista, escolta e central de monitoramento',
    ],
    protocolNote:
      'Dimensionamento personalizado para cargas eletrônicas, farmacêuticas, alimentícias e industriais.',
  },
  {
    id: 'varredura-rf',
    number: '03',
    title: 'Varredura por Radiofrequência (RF)',
    category: 'veicular',
    categoryLabel: 'Anti-jammer · Busca ativa',
    summary:
      'Antenas direcionais de radiofrequência capazes de rastrear veículos e iscas de carga mesmo sob ação de bloqueadores de sinal (jammers) ou em galpões fechados.',
    sla: 'Detecção sob jammer GPS/GSM',
    idealFor: 'Cargas visadas com iscas RF, áreas de sombra de sinal e pátios fechados.',
    responseGuarantee: 'Triangulação direcional combinando viaturas discretas e motopatrulha tática.',
    image: MEDIA_ASSETS.rfRecovery,
    imageAlt: 'Especialista tático operando equipamento de varredura RF em pátio logístico',
    featured: true,
    deliverables: [
      'Rastreamento direcional de alta precisão para iscas RF e tags embarcadas',
      'Penetração de sinal em galpões, subsolos, contêineres e zonas sem cobertura celular',
      'Triangulação ágil combinada a viaturas discretas e motopatrulha tática',
    ],
    protocolNote:
      'Compatível com os principais fornecedores de iscas de carga e rastreadores RF do mercado brasileiro.',
  },
  {
    id: 'recuperacao-veicular',
    number: '04',
    title: 'Recuperação de Veículos e Frotas',
    category: 'veicular',
    categoryLabel: 'Locadoras · Seguradoras',
    summary:
      'Localização, diligência em campo e resgate técnico de veículos leves, utilitários e pesados em casos de roubo, furto qualificado ou apropriação indébita.',
    sla: 'Cobertura contínua 365 dias',
    idealFor: 'Locadoras de veículos, associações de proteção veicular e frotas corporativas.',
    responseGuarantee: 'Pesquisa de campo imediata e articulação direta com delegacias especializadas.',
    image: MEDIA_ASSETS.vehicleRecovery,
    imageAlt: 'Viatura blindada tática em pátio logístico do Rio de Janeiro recuperando veículo de frota',
    deliverables: [
      'Pesquisa de campo e diligências operacionais em zonas urbanas e rodoviárias',
      'Articulação imediata com delegacias especializadas (DRFA / DRFC)',
      'Apoio ao reboque, vistoria de entrega e preservação do bem recuperado',
    ],
    protocolNote:
      'Atendimento sob demanda ou contrato dedicado para frotas corporativas, locadoras e associações veiculares.',
  },
  {
    id: 'preservacao-sinistro',
    number: '05',
    title: 'Preservação de Carga e Sinistros',
    category: 'patrimonial',
    categoryLabel: 'Tombamento · Transbordo',
    summary:
      'Contenção imediata no local de acidentes, tombamentos ou panes críticas para impedir saques, isolar o perímetro e resguardar carga e condutor até o transbordo.',
    sla: 'Permanência até o transbordo',
    idealFor: 'Seguradoras de transporte, reguladoras de sinistro e transportadoras rodoviárias.',
    responseGuarantee: 'Isolamento preventivo da carga e registro fotográfico georreferenciado integral.',
    image: MEDIA_ASSETS.cargoPreservation,
    imageAlt: 'Agentes táticos preservando perímetro de caminhão de carga em rodovia brasileira ao entardecer',
    deliverables: [
      'Isolamento preventivo da carga contra saques em rodovias e acessos urbanos',
      'Acompanhamento de guincho, baldeação e conferência de lacres',
      'Registro fotográfico georreferenciado para reguladoras de sinistro',
    ],
    protocolNote:
      'Agentes treinados no modus operandi regional de sinistros rodoviários e áreas críticas.',
  },
  {
    id: 'diligencia-relatorio',
    number: '06',
    title: 'Diligência e Dossiê Auditável',
    category: 'patrimonial',
    categoryLabel: 'Evidências · Gestão de risco',
    summary:
      'Averiguação presencial de ocorrências e emissão de relatório técnico auditável em PDF com linha do tempo minuto a minuto, coordenadas e evidências fotográficas.',
    sla: 'Dossiê entregue em até 4h',
    idealFor: 'Reguladoras de sinistro, departamentos jurídicos e centros de distribuição.',
    responseGuarantee: 'Entrega formal em PDF com carimbo de horário, coordenadas e assinatura operacional.',
    image: MEDIA_ASSETS.auditDossier,
    imageAlt: 'Mesa executiva da central de inteligência com monitor de rotas e dossiê operacional auditável',
    deliverables: [
      'Vistoria técnica in loco integrada a centrais de alarme e CFTV',
      'Preservação de vestígios e documentação completa para boletim de ocorrência',
      'Relatório PDF estruturado com horários, rotas, fotos e assinatura operacional',
    ],
    protocolNote:
      'Cada chamado é encerrado com documentação formal auditável — nunca apenas com retorno verbal.',
  },
];

export interface DispatchStage {
  number: string;
  title: string;
  timing: string;
  description: string;
}

export const DISPATCH_STAGES: DispatchStage[] = [
  {
    number: '01',
    title: 'Recebimento e triagem',
    timing: '0 a 2 min',
    description:
      'Recebemos o alerta via linha direta, WhatsApp 24h ou gerenciadora de risco, validando coordenadas, placa, isca RF e protocolo da apólice.',
  },
  {
    number: '02',
    title: 'Despacho tático imediato',
    timing: '2 a 5 min',
    description:
      'Viaturas posicionadas nos corredores críticos são acionadas com rota otimizada e comunicação simultânea com sua central.',
  },
  {
    number: '03',
    title: 'Contenção e busca RF',
    timing: 'Chegada < 22 min',
    description:
      'Varredura direcional RF/GPS, localização segura, articulação com forças policiais quando necessário e preservação integral da carga.',
  },
  {
    number: '04',
    title: 'Dossiê técnico auditável',
    timing: 'Até 4h pós-evento',
    description:
      'Entrega assistida do ativo acompanhada de relatório completo em PDF com cronologia, fotos georreferenciadas e registros oficiais.',
  },
];

export interface CoverageRegion {
  id: string;
  name: string;
  shortLabel: string;
  sla: string;
  corridors: string[];
  assets: string;
  highlights: string;
  x: number;
  y: number;
}

export const COVERAGE_REGIONS: CoverageRegion[] = [
  {
    id: 'capital-rj',
    name: 'Capital e Grande Rio',
    shortLabel: 'Capital RJ',
    sla: '15 a 22 min',
    corridors: ['Avenida Brasil', 'Linha Vermelha', 'Linha Amarela', 'Transolímpica'],
    assets: 'Viaturas blindadas e discretas, motopatrulha RF e equipe de preservação 24h',
    highlights:
      'Cobertura intensiva na Zona Norte, Zona Oeste, Centro, Porto do Rio e principais acessos logísticos.',
    x: 218,
    y: 196,
  },
  {
    id: 'baixada-dutra',
    name: 'Baixada Fluminense e Via Dutra',
    shortLabel: 'Baixada & Dutra',
    sla: '18 a 25 min',
    corridors: ['BR-116 (Via Dutra)', 'BR-040 (Washington Luís)', 'Arco Metropolitano (BR-493)'],
    assets: 'Unidades móveis de interceptação, busca RF e escolta de entrada/saída',
    highlights:
      'Atuação estratégica nos polos industriais de Duque de Caxias, Nova Iguaçu, Queimados e Seropédica.',
    x: 162,
    y: 148,
  },
  {
    id: 'niteroi-br101',
    name: 'Niterói, São Gonçalo e BR-101 Norte',
    shortLabel: 'Leste Fluminense',
    sla: '20 a 28 min',
    corridors: ['Ponte Rio-Niterói', 'BR-101 (Niterói–Manilha)', 'RJ-104 e Região dos Lagos'],
    assets: 'Equipes volantes dedicadas para recuperação veicular e preservação em rodovia',
    highlights:
      'Resposta rápida para sinistros, desvios de rota e recuperação em zonas urbanas adensadas.',
    x: 288,
    y: 186,
  },
  {
    id: 'sul-fluminense',
    name: 'Sul Fluminense e Serra das Araras',
    shortLabel: 'Sul Fluminense',
    sla: '25 a 35 min',
    corridors: ['Serra das Araras (BR-116)', 'Volta Redonda / Barra Mansa', 'Resende / Porto Real'],
    assets: 'Apoio rodoviário 4x4, preservação de tombamento e coordenação de transbordo',
    highlights:
      'Proteção dedicada ao corredor industrial automotivo e transporte interestadual RJ–SP.',
    x: 84,
    y: 188,
  },
  {
    id: 'eixo-nacional',
    name: 'Eixo Sudeste e Rede Nacional',
    shortLabel: 'Sudeste & Nacional',
    sla: 'Coordenação 24/7',
    corridors: ['Corredor RJ–SP (Dutra)', 'Corredor RJ–MG (BR-040)', 'Corredor RJ–ES (BR-101)'],
    assets:
      'Central única de comando com rede homologada de prestadores auditados em todo o país',
    highlights:
      'Um único ponto de acionamento para operações interestaduais com padrão unificado de SLA e relatório.',
    x: 235,
    y: 88,
  },
];

export interface SectorProof {
  sector: string;
  metric: string;
  metricContext: string;
  description: string;
}

export const SECTOR_PROOFS: SectorProof[] = [
  {
    sector: 'Transportadoras e operadores logísticos',
    metric: '< 22 MIN',
    metricContext: 'Tempo médio de chegada na Região Metropolitana do RJ',
    description:
      'Redução direta de sinistros consumados com acionamento simultâneo à gerenciadora de risco e contenção em pista.',
  },
  {
    sector: 'Seguradoras e reguladoras de sinistro',
    metric: 'ATÉ 4H',
    metricContext: 'Entrega do dossiê fotográfico e cronológico auditável',
    description:
      'Preservação rigorosa de evidências, rastreabilidade integral do SLA e aderência estrita às cláusulas da apólice.',
  },
  {
    sector: 'Locadoras e associações veiculares',
    metric: 'RF + CAMPO',
    metricContext: 'Varredura anti-jammer combinada a diligência especializada',
    description:
      'Recuperação ágil de veículos leves e utilitários em situações de furto, roubo ou apropriação indébita.',
  },
];

export interface Testimonial {
  quote: string;
  author: string;
  role: string;
  company: string;
  outcome: string;
}

export const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      'Tínhamos perda recorrente de sinal na entrada da Baixada Fluminense e levávamos quase uma hora para confirmar um deslocamento. Com a Caveira Pronta Resposta, o agente chegou ao perímetro em 19 minutos, localizou a isca RF no galpão e entregou o dossiê completo no mesmo turno.',
    author: 'Marcelo Tavares',
    role: 'Gerente de Operações e Risco',
    company: 'TransAtlântico Cargas Rodoviárias',
    outcome: 'Carga recuperada em 19 min com busca RF',
  },
  {
    quote:
      'O que diferencia a equipe não é só a velocidade na rua, mas a disciplina do processo. Em um tombamento na Serra das Araras de madrugada, preservaram 100% da carga até a chegada do transbordo e forneceram relatório aceito sem ressalvas pela seguradora.',
    author: 'Renata Cavalcanti',
    role: 'Coordenadora de Sinistros',
    company: 'Vértice Gestão de Frotas e Locação',
    outcome: '100% da mercadoria preservada até o transbordo',
  },
];

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'gerenciadoras',
    question: 'Vocês trabalham integrados à minha gerenciadora de risco ou seguradora?',
    answer:
      'Sim. Nossa central atua sob os protocolos operacionais das principais gerenciadoras de risco do país (como Buonny, Pamcary, Brasil Risk, Omnilink, Sascar, Opentech e Autotrac), seguindo exatamente as regras de escalonamento e documentação exigidas pela apólice.',
  },
  {
    id: 'avulso-contrato',
    question: 'Posso contratar um acionamento avulso ou escolta pontual sem fidelidade mensal?',
    answer:
      'Sim. Atendemos tanto contratos corporativos recorrentes com SLA dedicado quanto escoltas pontuais e acionamentos avulsos de emergência, sem multa de fidelidade. O faturamento e o protocolo são alinhados antes do despacho.',
  },
  {
    id: 'relatorio-seguradora',
    question: 'O relatório técnico emitido é aceito por seguradoras e reguladoras de sinistro?',
    answer:
      'Sim. Todo atendimento é encerrado em até 4 horas com dossiê técnico estruturado contendo linha do tempo minuto a minuto, fotos georreferenciadas, conferência de lacres, protocolo policial (quando aplicável) e assinatura operacional.',
  },
  {
    id: 'jammer-rf',
    question: 'Como funciona a localização quando os criminosos usam bloqueador de sinal (jammer)?',
    answer:
      'Quando há bloqueio de sinal GPS/GSM, nossas equipes utilizam antenas direcionais de varredura por radiofrequência (RF) combinadas a pesquisa de campo nos corredores críticos, permitindo rastrear iscas de carga e rastreadores RF mesmo dentro de galpões ou contêineres.',
  },
  {
    id: 'sigilo-lgpd',
    question: 'Como é garantido o sigilo das rotas, janelas de embarque e dados da carga?',
    answer:
      'Todas as informações enviadas via site, WhatsApp operacional ou e-mail comercial são tratadas sob confidencialidade estrita e conformidade com a LGPD (Lei nº 13.709/2018), com acesso restrito à central de comando e possibilidade de assinatura de NDA corporativo.',
  },
  {
    id: 'cobertura-nacional',
    question: 'Vocês atendem somente o Rio de Janeiro ou também rotas para SP, MG e outros estados?',
    answer:
      'Nossa base principal concentra equipes próprias no Rio de Janeiro, Grande Rio, Baixada Fluminense, Leste e Sul Fluminense (Dutra, BR-040 e BR-101). Para rotas interestaduais (RJ–SP, RJ–MG, RJ–ES e demais estados), coordenamos a operação 24/7 com rede homologada sob nosso padrão único de SLA.',
  },
];
