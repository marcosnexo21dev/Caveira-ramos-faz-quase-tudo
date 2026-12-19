export const BRAND_INFO = {
  name: 'Caveira Pronta Resposta',
  shortName: 'Caveira',
  tagline:
    'Consultoria em Segurança Pessoal e Empresarial · Blindados · Escolta Descaracterizada · Drones e Auditoria',
  phoneDisplay: '(21) 99610-1925',
  phoneE164: '5521996101925',
  email: 'contato@caveiraprontaresposta.com.br',
  domainDisplay: 'caveiraprontaresposta.com.br',
  headquarters: 'Rio de Janeiro · RJ',
  coverageSummary:
    'Atuação imediata em todo o Estado do Rio de Janeiro, Eixo Sudeste e coordenação nacional 24h',
} as const;

export const MEDIA_ASSETS = {
  logo: '/images/caveira-marca.webp',
  heroEscortHighway: '/images/hero_escort_highway.jpg',
  cargoEscort: '/images/service_cargo_escort.jpg',
  executiveArmored: '/images/service_executive_armored.jpg',
  touristTransportRj: '/images/service_tourist_transport_rj.jpg',
  personalCorporateSecurity: '/images/service_personal_corporate_security.jpg',
  droneSweep: '/images/service_drone_sweep.jpg',
  internalInvestigation: '/images/service_internal_investigation.jpg',
  securityConsulting: '/images/service_security_consulting.jpg',
  highwayConsulting: '/images/service_highway_consulting.jpg',
  servicesConsulting: '/images/service_services_consulting.jpg',
  commandCenter: '/images/service_command_center.webp',
  vehicleRecovery: '/images/service_vehicle_recovery.jpg',
  rfRecovery: '/images/service_rf_recovery.jpg',
  cargoPreservation: '/images/service_cargo_preservation.jpg',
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
  'Escolta descaracterizada com Corolla/Azera preto (sem adesivos e sem giroscópio) no RJ',
  'Transporte de executivos e famosos em veículos blindados descaracterizados',
  'Transporte seguro de turistas pelo Estado do Rio de Janeiro (Capital, Lagos, Costa Verde ou Serra)',
  'Consultoria em segurança pessoal e empresarial, segurança privada, operações rodoviárias ou auditoria interna',
] as const;

export type ServiceCategory =
  | 'todos'
  | 'seguranca-blindados'
  | 'escolta-operacoes'
  | 'drones-auditoria'
  | 'consultoria';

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
  { id: 'seguranca-blindados', label: 'Consultoria Pessoal e Blindados' },
  { id: 'escolta-operacoes', label: 'Escolta e Pronta Resposta' },
  { id: 'drones-auditoria', label: 'Drones, RF e Auditoria' },
  { id: 'consultoria', label: 'Consultorias' },
];

export const SERVICES: ServiceItem[] = [
  {
    id: 'seguranca-pessoal-empresarial',
    number: '01',
    title: 'Consultoria em Segurança Pessoal e Empresarial',
    category: 'seguranca-blindados',
    categoryLabel: 'Consultoria executiva · Diagnóstico, prevenção e protocolos corporativos',
    summary:
      'Consultoria especializada em segurança pessoal e empresarial para executivos, empresários, famílias, sedes corporativas, plantas industriais e eventos — com análise de risco, protocolos preventivos, logística executiva discreta e coordenação estratégica 24h.',
    sla: 'Consultoria Especializada · 24/7',
    idealFor: 'Empresários, diretorias, multinacionais, escritórios corporativos, eventos VIP e instalações críticas.',
    responseGuarantee:
      'Consultores especializados, planejamento preventivo sob sigilo (NDA), matriz de vulnerabilidades e apoio logístico executivo descaracterizado.',
    image: MEDIA_ASSETS.personalCorporateSecurity,
    imageAlt:
      'Consultores em segurança pessoal e empresarial em trajes executivos orientando diretor próximo a sedã Toyota Corolla preto descaracterizado',
    featured: true,
    deliverables: [
      'Consultoria em segurança pessoal para agendas executivas, deslocamentos estratégicos, viagens e eventos',
      'Consultoria em segurança empresarial com diagnóstico de perímetro, controle de acesso, governança e prevenção de perdas',
      'Planejamento de protocolos de contingência, orientação preventiva 24h e integração com logística blindada discreta',
    ],
    protocolNote:
      'Atuação estritamente consultiva, preventiva e estratégica, dimensionada sob medida com confidencialidade (NDA) e total conformidade legal.',
  },
  {
    id: 'escolta-preventiva',
    number: '02',
    title: 'Escolta Descaracterizada (Corolla e Azera Preto)',
    category: 'escolta-operacoes',
    categoryLabel: 'Carros descaracterizados · Sem adesivos e sem giroscópios',
    summary:
      'Nossas escoltas são realizadas exclusivamente com carros descaracterizados — Toyota Corolla e/ou Hyundai Azera pretos, sem adesivos e sem giroscópios — garantindo discrição absoluta, fator surpresa e proteção integral da origem ao destino.',
    sla: 'Corolla e Azera preto · Velada',
    idealFor: 'Cargas de alto valor, operações empresariais sensíveis, executivos e travessias críticas no RJ e Sudeste.',
    responseGuarantee:
      'Frota 100% descaracterizada (Corolla e Azera pretos), briefing prévio de rota e monitoramento contínuo 24h.',
    image: MEDIA_ASSETS.cargoEscort,
    imageAlt:
      'Caminhão de carga acompanhado por sedãs executivos Toyota Corolla preto e Hyundai Azera preto totalmente descaracterizados, sem adesivos e sem giroscópios',
    featured: true,
    deliverables: [
      'Veículos de escolta Toyota Corolla e/ou Hyundai Azera pretos 100% descaracterizados (zero adesivos e zero giroscópios)',
      'Planejamento prévio de trecho, janelas seguras e pontos homologados de parada',
      'Comunicação criptografada e contínua entre equipe velada, condutor e central 24h',
    ],
    protocolNote:
      'A postura descaracterizada evita chamar atenção para o ativo escoltado e preserva a vantagem estratégica em corredores urbanos e rodoviários.',
  },
  {
    id: 'transporte-executivos-blindados',
    number: '03',
    title: 'Transporte de Executivos e Famosos em Veículos Blindados',
    category: 'seguranca-blindados',
    categoryLabel: 'Blindados Nível III-A · Discrição VIP',
    summary:
      'Logística segura em veículos blindados executivos pretos descaracterizados (Corolla e Azera, sem adesivos ou giroscópios) conduzidos por motoristas especializados em direção defensiva e evasiva para CEOs, artistas, atletas e celebridades.',
    sla: 'Blindados III-A · Sigilo VIP',
    idealFor: 'Executivos C-level, artistas, famosos, delegações internacionais, shows, gravações e agendas diplomáticas.',
    responseGuarantee:
      'Pontualidade rigorosa, rotas principais e de contingência mapeadas e embarque/desembarque protegido.',
    image: MEDIA_ASSETS.executiveArmored,
    imageAlt:
      'Sedã executivo blindado Hyundai Azera preto descaracterizado em recepção VIP noturna no Rio de Janeiro com motorista executivo especializado',
    deliverables: [
      'Veículos blindados certificados Nível III-A (Corolla, Azera e frota executiva preta 100% descaracterizada)',
      'Condutores executivos treinados em direção defensiva/evasiva e protocolos de atendimento VIP',
      'Coordenação completa com aeroportos (GIG/SDU/aviação executiva), hotéis, emissoras e arenas de eventos',
    ],
    protocolNote:
      'Sigilo absoluto sobre itinerários, horários e identidade dos passageiros, com opção de escolta velada adicional.',
  },
  {
    id: 'transporte-turistas-rj',
    number: '04',
    title: 'Transporte de Turistas em Todo o Estado do Rio de Janeiro',
    category: 'seguranca-blindados',
    categoryLabel: 'Receptivo seguro · Todo o Estado do RJ',
    summary:
      'Deslocamento privativo e seguro para turistas nacionais e estrangeiros em todo o Estado do Rio de Janeiro, com receptivo em aeroportos e portos, roteiros turísticos e viagens intermunicipais com conforto e tranquilidade.',
    sla: 'Capital · Lagos · Costa Verde · Serra',
    idealFor: 'Turistas brasileiros e estrangeiros, famílias em férias, grupos VIP, agências premium e hóspedes de hotéis.',
    responseGuarantee:
      'Monitoramento em tempo real dos trajetos para evitar áreas de risco e atendimento em todos os municípios fluminenses.',
    image: MEDIA_ASSETS.touristTransportRj,
    imageAlt:
      'Sedã Toyota Corolla preto blindado e van executiva preta descaracterizada circulando pela orla do Rio de Janeiro com o Pão de Açúcar ao fundo',
    deliverables: [
      'Receptivo seguro nos aeroportos Galeão (GIG), Santos Dumont (SDU), Pier Mauá e hotéis da Zona Sul e Barra',
      'Viagens seguras para Búzios, Cabo Frio, Arraial do Cabo, Angra dos Reis, Paraty, Petrópolis, Teresópolis e Itaipava',
      'Opções de sedãs pretos blindados ou vans executivas descaracterizadas com roteiro monitorado 24h pela central',
    ],
    protocolNote:
      'Planejamento inteligente de rotas em tempo real para que o visitante aproveite o Rio de Janeiro sem exposições desnecessárias.',
  },
  {
    id: 'buscas-varreduras-drones',
    number: '05',
    title: 'Buscas e Varreduras com Drones',
    category: 'drones-auditoria',
    categoryLabel: 'Monitoramento aéreo · Visão diurna e noturna',
    summary:
      'Emprego tático de drones de alta definição e longo alcance para buscas aéreas, varredura de perímetros extensos, áreas de mata ou difícil acesso, inspeção preventiva de rotas críticas e apoio em ocorrências.',
    sla: 'Cobertura aérea em tempo real',
    idealFor: 'Pátios logísticos, condomínios, indústrias, buscas veiculares/patrimoniais e varredura preventiva de terrenos.',
    responseGuarantee:
      'Decolagem rápida em campo com transmissão de imagem ao vivo para o coordenador da operação e registro em vídeo.',
    image: MEDIA_ASSETS.droneSweep,
    imageAlt:
      'Especialista operando drone profissional de busca e varredura aérea sobre corredor rodoviário no Rio de Janeiro ao lado de Corolla preto descaracterizado',
    deliverables: [
      'Varredura aérea rápida de grandes áreas, encostas, galpões externos e rotas com visibilidade segura à distância',
      'Apoio direto às equipes terrestres descaracterizadas e à busca por radiofrequência (RF) sem expor agentes',
      'Gravação georreferenciada de alta resolução para análise de vulnerabilidades, auditoria e evidência operacional',
    ],
    protocolNote:
      'Operações conduzidas por pilotos habilitados seguindo normas aeronáuticas e protocolos de segurança operacional.',
  },
  {
    id: 'auditoria-investigacao-interna',
    number: '06',
    title: 'Auditoria e Investigação Interna',
    category: 'drones-auditoria',
    categoryLabel: 'Inteligência corporativa · Compliance e provas',
    summary:
      'Apuração técnica e confidencial de desvios internos, perdas logísticas recorrentes, fraudes operacionais, vazamento de informações sensíveis e não conformidades de segurança dentro da empresa.',
    sla: 'Sigilo absoluto · Dossiê probatório',
    idealFor: 'Diretorias, departamentos jurídicos, RH/Compliance, centros de distribuição, transportadoras e varejo.',
    responseGuarantee:
      'Condução discreta com cadeia de custódia preservada e entrega de dossiê estruturado para tomada de decisão.',
    image: MEDIA_ASSETS.internalInvestigation,
    imageAlt:
      'Sala executiva de auditoria e investigação interna analisando linhas do tempo logísticas, imagens de segurança e relatórios confidenciais',
    deliverables: [
      'Investigação interna sigilosa de desvios de mercadorias, sinistros suspeitos e quebras de protocolo',
      'Cruzamento de telemetria, CFTV, controles de acesso, janelas de expedição e entrevistas técnicas',
      'Relatório final confidencial com evidências documentadas, matriz de causas e plano de blindagem preventiva',
    ],
    protocolNote:
      'Todas as diligências e auditorias respeitam rigorosamente a legislação vigente, a LGPD e o compliance trabalhista/empresarial.',
  },
  {
    id: 'consultoria-seguranca-privada',
    number: '07',
    title: 'Consultoria em Segurança Privada',
    category: 'consultoria',
    categoryLabel: 'Diagnóstico de risco · Plano diretor de segurança',
    summary:
      'Avaliação completa de riscos físicos, humanos e tecnológicos para empresas, indústrias, condomínios e executivos, transformando vulnerabilidades em protocolos claros, enxutos e auditáveis.',
    sla: 'Diagnóstico + Plano de Ação',
    idealFor: 'Empresas, indústrias, centros logísticos, redes varejistas, condomínios empresariais e residenciais.',
    responseGuarantee:
      'Levantamento técnico presencial com entrega de matriz de risco priorizada e recomendações independentes.',
    image: MEDIA_ASSETS.securityConsulting,
    imageAlt:
      'Consultor sênior em segurança privada apresentando mapa estratégico e matriz de riscos para diretores em sala de reunião no Rio de Janeiro',
    deliverables: [
      'Mapeamento presencial de vulnerabilidades perimetrais, controle de acesso, CFTV e rotinas críticas',
      'Elaboração de Plano Diretor de Segurança Privada, normas operacionais (POPs) e planos de contingência',
      'Dimensionamento ótimo de equipes, blindagem, tecnologia eletrônica e treinamentos de resposta a crises',
    ],
    protocolNote:
      'Consultoria técnica focada em redução real de exposição ao risco e eficiência no investimento em segurança.',
  },
  {
    id: 'consultoria-operacoes-rodoviarias',
    number: '08',
    title: 'Consultoria em Operações Rodoviárias',
    category: 'consultoria',
    categoryLabel: 'Engenharia de rotas · Prevenção logística',
    summary:
      'Inteligência aplicada ao transporte rodoviário de cargas e frotas: análise de corredores críticos, janelas de circulação, auditoria de embarque/descarga e alinhamento com gerenciadoras de risco e apólices.',
    sla: 'Redução de sinistralidade em rota',
    idealFor: 'Transportadoras, embarcadores, operadores logísticos, distribuidoras e frotas próprias.',
    responseGuarantee:
      'Revisão técnica ponta a ponta da malha rodoviária com regras práticas para motoristas, GR e expedição.',
    image: MEDIA_ASSETS.highwayConsulting,
    imageAlt:
      'Consultor em operações rodoviárias vistoriando pátio de saída de frota logística ao entardecer ao lado de sedã Hyundai Azera preto descaracterizado',
    deliverables: [
      'Estudo de risco por rodovia (Av. Brasil, Dutra, BR-040, BR-101, Arco Metropolitano e rotas interestaduais)',
      'Definição de janelas horárias seguras, pontos de parada homologados, regras de iscas RF e gatilhos de escolta velada',
      'Auditoria de procedimentos de doca, lacração, cadastro de frota e aderência ao Plano de Gerenciamento de Risco (PGR)',
    ],
    protocolNote:
      'Alinhada às exigências das principais seguradoras de transporte e gerenciadoras de risco do Brasil.',
  },
  {
    id: 'consultoria-servicos',
    number: '09',
    title: 'Consultoria em Serviços',
    category: 'consultoria',
    categoryLabel: 'Gestão operacional · Padronização e SLAs',
    summary:
      'Estruturação, auditoria de performance e otimização de operações de serviços corporativos e terceirizados — recepção, controle de acesso, portaria, apoio operacional e facilities — elevando disciplina e qualidade.',
    sla: 'Eficiência · Padrão corporativo',
    idealFor: 'Empresas contratantes de mão de obra terceirizada, condomínios corporativos, hotéis, hospitais e centros comerciais.',
    responseGuarantee:
      'Indicadores objetivos de nível de serviço (SLA), revisão de escopos contratuais e capacitação prática em campo.',
    image: MEDIA_ASSETS.servicesConsulting,
    imageAlt:
      'Consultores em serviços corporativos avaliando indicadores de SLA e qualidade operacional em edifício empresarial no Rio de Janeiro',
    deliverables: [
      'Auditoria técnica de contratos de serviços, postos de trabalho, escalas e conformidade operacional',
      'Criação de manuais de procedimentos (POPs), checklists de fiscalização e indicadores de desempenho (KPIs/SLAs)',
      'Treinamento comportamental, postura de atendimento, prevenção de falhas e integração com a área de segurança',
    ],
    protocolNote:
      'Ideal para organizações que buscam excelência no atendimento aliada a rigor nos controles operacionais.',
  },
  {
    id: 'pronta-resposta-24h',
    number: '10',
    title: 'Pronta Resposta Tática 24h',
    category: 'escolta-operacoes',
    categoryLabel: 'Central própria 24/7 · Viaturas discretas',
    summary:
      'Despacho imediato de agentes em carros pretos descaracterizados em casos de roubo, desvio de rota, perda de sinal ou botão de pânico, integrado à sua gerenciadora de risco e forças policiais.',
    sla: 'Chegada média < 22 min',
    idealFor: 'Transportadoras, gerenciadoras de risco, seguradoras, frotas corporativas e patrimônio.',
    responseGuarantee: 'Confirmação de deslocamento em até 3 minutos após o recebimento do alerta.',
    image: MEDIA_ASSETS.commandCenter,
    imageAlt: 'Central de comando 24 horas da Caveira Pronta Resposta monitorando rotas e alertas',
    deliverables: [
      'Acionamento direto com confirmação de deslocamento em até 3 minutos',
      'Deslocamento ágil e discreto em veículos pretos descaracterizados (sem adesivos ou giroscópios)',
      'Comunicação contínua com gerenciadora de risco, seguradora e forças de segurança até a liberação do ativo',
    ],
    protocolNote:
      'Operação executada em estrita conformidade com protocolos de seguradoras e reguladoras de sinistro.',
  },
  {
    id: 'varredura-rf',
    number: '11',
    title: 'Varredura por Radiofrequência (RF)',
    category: 'drones-auditoria',
    categoryLabel: 'Anti-jammer · Busca ativa',
    summary:
      'Antenas direcionais de radiofrequência capazes de rastrear veículos e iscas de carga mesmo sob ação de bloqueadores de sinal (jammers) ou em galpões fechados, integradas a drones e carros descaracterizados.',
    sla: 'Detecção sob jammer GPS/GSM',
    idealFor: 'Cargas visadas com iscas RF, áreas de sombra de sinal e pátios fechados.',
    responseGuarantee: 'Triangulação direcional combinando sedãs discretos, drones e equipes de campo.',
    image: MEDIA_ASSETS.rfRecovery,
    imageAlt:
      'Especialista tático operando equipamento direcional de varredura RF anti-jammer ao lado de sedã executivo preto descaracterizado, sem adesivos e sem giroscópio, em pátio logístico no Rio de Janeiro',
    deliverables: [
      'Rastreamento direcional de alta precisão para iscas RF e tags embarcadas',
      'Penetração de sinal em galpões, subsolos, contêineres e zonas sem cobertura celular',
      'Triangulação discreta combinada a carros descaracterizados e varredura aérea com drones',
    ],
    protocolNote:
      'Compatível com os principais fornecedores de iscas de carga e rastreadores RF do mercado brasileiro.',
  },
  {
    id: 'recuperacao-veicular',
    number: '12',
    title: 'Recuperação de Veículos e Frotas',
    category: 'escolta-operacoes',
    categoryLabel: 'Locadoras · Seguradoras · Frotas',
    summary:
      'Localização, diligência velada em campo com sedãs pretos descaracterizados e resgate técnico de veículos leves, utilitários e pesados em casos de roubo, furto qualificado ou apropriação indébita.',
    sla: 'Cobertura contínua 365 dias',
    idealFor: 'Locadoras de veículos, associações de proteção veicular e frotas corporativas.',
    responseGuarantee: 'Pesquisa de campo imediata e articulação direta com delegacias especializadas.',
    image: MEDIA_ASSETS.vehicleRecovery,
    imageAlt:
      'Sedã executivo Hyundai Azera preto descaracterizado ao lado de furgão recuperado em pátio portuário no Rio de Janeiro',
    deliverables: [
      'Pesquisa de campo velada em zonas urbanas e rodoviárias com apoio de drones e RF',
      'Articulação imediata com delegacias especializadas (DRFA / DRFC)',
      'Apoio ao reboque, vistoria de entrega e preservação integral do bem recuperado',
    ],
    protocolNote:
      'Atendimento sob demanda ou contrato dedicado para frotas corporativas, locadoras e associações veiculares.',
  },
  {
    id: 'preservacao-sinistro',
    number: '13',
    title: 'Preservação de Carga e Sinistros',
    category: 'escolta-operacoes',
    categoryLabel: 'Tombamento · Transbordo seguro',
    summary:
      'Contenção imediata no local de acidentes, tombamentos ou panes críticas com equipes em veículos pretos descaracterizados para impedir saques, isolar o perímetro e resguardar carga e condutor até o transbordo.',
    sla: 'Permanência até o transbordo',
    idealFor: 'Seguradoras de transporte, reguladoras de sinistro e transportadoras rodoviárias.',
    responseGuarantee: 'Isolamento preventivo da carga e registro fotográfico georreferenciado integral.',
    image: MEDIA_ASSETS.cargoPreservation,
    imageAlt:
      'Agentes discretos de segurança preservando perímetro de caminhão de carga em rodovia ao lado de sedã Toyota Corolla preto descaracterizado sem giroscópio',
    deliverables: [
      'Isolamento preventivo da carga contra saques em rodovias e acessos urbanos',
      'Acompanhamento de guincho, baldeação e conferência rigorosa de lacres',
      'Registro fotográfico e aéreo georreferenciado para reguladoras de sinistro',
    ],
    protocolNote:
      'Equipes experientes no atendimento rápido de sinistros rodoviários em todo o Rio de Janeiro e Sudeste.',
  },
  {
    id: 'diligencia-relatorio',
    number: '14',
    title: 'Diligência em Campo e Dossiê Auditável',
    category: 'drones-auditoria',
    categoryLabel: 'Evidências · Gestão de risco',
    summary:
      'Averiguação presencial de ocorrências e emissão de relatório técnico auditável em PDF com linha do tempo minuto a minuto, coordenadas e evidências fotográficas.',
    sla: 'Dossiê entregue em até 4h',
    idealFor: 'Reguladoras de sinistro, departamentos jurídicos e centros de distribuição.',
    responseGuarantee: 'Entrega formal em PDF com carimbo de horário, coordenadas e assinatura operacional.',
    image: MEDIA_ASSETS.auditDossier,
    imageAlt: 'Mesa executiva da central de inteligência com monitor de rotas e dossiê operacional auditável',
    deliverables: [
      'Vistoria técnica in loco integrada a centrais de alarme, drones e CFTV',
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
    title: 'Recebimento e inteligência',
    timing: '0 a 2 min',
    description:
      'Recebemos a solicitação via linha direta, WhatsApp 24h ou gerenciadora, validando rota, perfil de risco, blindado ou protocolo da apólice.',
  },
  {
    number: '02',
    title: 'Despacho velado imediato',
    timing: '2 a 5 min',
    description:
      'Sedãs pretos descaracterizados (Toyota Corolla e Hyundai Azera, sem adesivos e sem giroscópios) são acionados com máxima discrição.',
  },
  {
    number: '03',
    title: 'Proteção, Drones e RF',
    timing: 'Chegada < 22 min',
    description:
      'Acompanhamento executivo ou escolta velada, combinando varredura aérea com drones, busca RF anti-jammer e articulação tática em campo.',
  },
  {
    number: '04',
    title: 'Entrega e dossiê auditável',
    timing: 'Até 4h pós-operação',
    description:
      'Conclusão segura do deslocamento, auditoria ou atendimento com relatório completo em PDF, cronologia e registros georreferenciados.',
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
    name: 'Capital, Aeroportos e Zona Sul / Barra',
    shortLabel: 'Capital RJ',
    sla: '15 a 22 min',
    corridors: ['Aeroportos GIG / SDU e Pier Mauá', 'Av. Brasil · Linha Vermelha · Linha Amarela', 'Zona Sul, Centro, Barra e Recreio'],
    assets:
      'Consultoria em segurança pessoal e empresarial, Corolla e Azera pretos blindados e descaracterizados (sem adesivos ou giroscópios), receptivo turístico e drones',
    highlights:
      'Atendimento imediato para consultoria em segurança pessoal e empresarial, transporte blindado de executivos, famosos e turistas e escolta velada nos acessos da Capital.',
    x: 218,
    y: 196,
  },
  {
    id: 'baixada-dutra',
    name: 'Baixada Fluminense, Dutra e BR-040',
    shortLabel: 'Baixada & Dutra',
    sla: '18 a 25 min',
    corridors: ['BR-116 (Via Dutra)', 'BR-040 (Washington Luís e Região Serrana)', 'Arco Metropolitano (BR-493)'],
    assets:
      'Sedãs Corolla e Azera pretos descaracterizados para escolta velada, drones de varredura, busca RF e consultoria rodoviária',
    highlights:
      'Atuação estratégica nos polos logísticos de Duque de Caxias, Nova Iguaçu, Queimados e conexões seguras até Petrópolis, Itaipava e Teresópolis.',
    x: 162,
    y: 148,
  },
  {
    id: 'niteroi-br101',
    name: 'Niterói, BR-101 Norte e Região dos Lagos',
    shortLabel: 'Leste & Lagos',
    sla: '20 a 28 min',
    corridors: ['Ponte Rio-Niterói', 'BR-101 Norte (Niterói–Manilha–Macaé)', 'Búzios · Cabo Frio · Arraial do Cabo'],
    assets:
      'Transporte seguro de turistas e executivos em blindados discretos, equipes volantes descaracterizadas e varredura com drones',
    highlights:
      'Cobertura completa desde Niterói e São Gonçalo até toda a Região dos Lagos e polo offshore de Macaé.',
    x: 288,
    y: 186,
  },
  {
    id: 'sul-fluminense',
    name: 'Sul Fluminense, Serra das Araras e Costa Verde',
    shortLabel: 'Sul & Costa Verde',
    sla: '25 a 35 min',
    corridors: ['Serra das Araras (BR-116)', 'Angra dos Reis · Mangaratiba · Paraty (BR-101 Sul)', 'Volta Redonda · Resende · Porto Real'],
    assets:
      'Escolta velada com Corolla/Azera preto, transporte blindado para turistas e VIPs na Costa Verde e preservação rodoviária',
    highlights:
      'Proteção dedicada ao corredor industrial automotivo RJ–SP e deslocamento seguro de turistas e executivos para resorts e marinas em Angra e Paraty.',
    x: 84,
    y: 188,
  },
  {
    id: 'eixo-nacional',
    name: 'Eixo Sudeste, Auditoria e Consultoria Nacional',
    shortLabel: 'Sudeste & Nacional',
    sla: 'Coordenação 24/7',
    corridors: ['Corredor RJ–SP (Via Dutra)', 'Corredor RJ–MG (BR-040)', 'Projetos de Consultoria e Auditoria em todo o Brasil'],
    assets:
      'Central única 24/7, consultoria em segurança pessoal e empresarial, segurança privada, operações rodoviárias e serviços, além de investigação interna',
    highlights:
      'Um único ponto de comando para escoltas interestaduais descaracterizadas, auditorias internas sigilosas e projetos corporativos de consultoria.',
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
    sector: 'Escolta Velada e Operações Rodoviárias',
    metric: '100% DISCRETA',
    metricContext: 'Corolla e Azera pretos · Zero adesivos e zero giroscópios',
    description:
      'Escoltas com carros descaracterizados aliadas à consultoria rodoviária, busca RF e varredura com drones para reduzir drasticamente a exposição ao risco.',
  },
  {
    sector: 'Executivos, Famosos e Turismo no RJ',
    metric: 'BLINDADOS III-A',
    metricContext: 'Consultoria em segurança pessoal e empresarial, traslado VIP e cobertura em todo o RJ',
    description:
      'Consultoria preventiva e transporte blindado descaracterizado para executivos, artistas e turistas da Capital à Região dos Lagos, Serra e Costa Verde.',
  },
  {
    sector: 'Empresas, Auditoria e Consultoria',
    metric: '360° SIGILO',
    metricContext: 'Consultoria especializada e investigação interna documentada',
    description:
      'Consultoria em segurança pessoal e empresarial, segurança privada, operações rodoviárias e serviços, além de auditoria e investigação interna com dossiê técnico auditável.',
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
      'A mudança para escoltas veladas com Corolla e Azera pretos totalmente descaracterizados, somada à consultoria em operações rodoviárias e varredura com drones, eliminou a visibilidade indesejada dos nossos embarques na saída do Rio de Janeiro.',
    author: 'Marcelo Tavares',
    role: 'Gerente de Operações e Risco',
    company: 'TransAtlântico Cargas Rodoviárias',
    outcome: 'Escolta 100% descaracterizada + varredura aérea e RF',
  },
  {
    quote:
      'Contratamos tanto o transporte em veículos blindados para nossa diretoria e convidados internacionais no Estado do Rio quanto uma auditoria interna logística. Discrição impecável, zero ostentação visual e relatórios técnicos precisos.',
    author: 'Renata Cavalcanti',
    role: 'Diretora de Compliance e Serviços Corporativos',
    company: 'Vértice Participações & Hospitalidade',
    outcome: 'Transporte executivo blindado e auditoria interna concluída',
  },
];

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'carros-descaracterizados',
    question: 'Por que as escoltas utilizam Corolla e Azera pretos descaracterizados, sem adesivos e sem giroscópios?',
    answer:
      'Nossas escoltas são realizadas exclusivamente com carros descaracterizados — sedãs executivos Toyota Corolla e Hyundai Azera pretos, sem nenhum adesivo e sem giroscópios. Essa doutrina velada evita sinalizar para criminosos qual veículo ou carga possui alto valor, preserva o fator surpresa e garante proteção discreta tanto em rodovias quanto em áreas urbanas.',
  },
  {
    id: 'executivos-turistas-blindados',
    question: 'Como funciona o transporte blindado para executivos, famosos e turistas no Estado do Rio de Janeiro?',
    answer:
      'Disponibilizamos veículos blindados Nível III-A pretos e descaracterizados, conduzidos por motoristas treinados em direção defensiva e integrados à nossa consultoria em segurança pessoal e empresarial. Atendemos agendas corporativas, eventos de artistas e celebridades, receptivo nos aeroportos GIG/SDU e viagens turísticas em todo o Estado do Rio de Janeiro (Capital, Búzios/Região dos Lagos, Angra/Paraty e Região Serrana).',
  },
  {
    id: 'consultorias-auditoria',
    question: 'Quais frentes de consultoria, auditoria e investigação interna vocês realizam?',
    answer:
      'Atuamos como Consultoria em Segurança Pessoal e Empresarial, além dos pilares de Consultoria em Segurança Privada, Consultoria em Operações Rodoviárias e Consultoria em Serviços, e conduzimos Auditoria e Investigação Interna sigilosa para apurar desvios, fraudes operacionais e vulnerabilidades, entregando diagnóstico técnico, matriz de riscos e dossiê probatório.',
  },
  {
    id: 'drones-jammer-rf',
    question: 'Como os drones e a radiofrequência (RF) atuam nas buscas e varreduras?',
    answer:
      'Integramos buscas e varreduras com drones de longo alcance (para inspeção aérea rápida de matas, encostas, pátios e rotas críticas sem expor a equipe em solo) com antenas direcionais de radiofrequência (RF) anti-jammer, localizando ativos mesmo sob bloqueadores de sinal GPS/GSM.',
  },
  {
    id: 'gerenciadoras-avulso',
    question: 'Vocês integram com gerenciadoras de risco e aceitam contratação pontual ou mensal?',
    answer:
      'Sim. Operamos alinhados aos protocolos de Buonny, Pamcary, Brasil Risk, Omnilink, Sascar, Opentech e Autotrac, e atendemos tanto contratos corporativos recorrentes quanto escoltas agendadas, diárias de transporte blindado/turístico, consultorias e acionamentos avulsos.',
  },
  {
    id: 'sigilo-lgpd',
    question: 'Como é garantido o sigilo de agendas VIP, auditorias internas e rotas?',
    answer:
      'Todas as informações de passageiros, executivos, turistas, rotas de carga e investigações internas são tratadas sob confidencialidade estrita e conformidade com a LGPD (Lei nº 13.709/2018), com acesso restrito à coordenação operacional e assinatura de acordo de confidencialidade (NDA).',
  },
];
