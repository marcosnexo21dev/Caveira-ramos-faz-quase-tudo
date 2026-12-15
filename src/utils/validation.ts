export type QuoteUrgency = 'contrato-sla' | 'escolta-agendada' | 'acionamento-avulso';

export interface QuoteFormValues {
  fullName: string;
  company: string;
  phone: string;
  email: string;
  serviceId: string;
  details: string;
  urgency?: QuoteUrgency;
}

export type QuoteFormErrors = Partial<Record<keyof QuoteFormValues, string>>;

export type EmergencyIncidentType =
  | 'roubo-carga'
  | 'desvio-perda-sinal'
  | 'escolta-imediata'
  | 'tombamento-sinistro';

export interface EmergencyDispatchValues {
  incidentType: EmergencyIncidentType;
  location: string;
  phone: string;
  plateOrRef: string;
}

export type EmergencyDispatchErrors = Partial<Record<keyof EmergencyDispatchValues, string>>;

export interface SavedProtocolRecord {
  protocol: string;
  clientName: string;
  serviceTitle: string;
  createdAtIso: string;
  summaryMessage: string;
  formValues?: QuoteFormValues;
}

export const URGENCY_LABELS: Record<QuoteUrgency, string> = {
  'contrato-sla': 'Contrato corporativo / Consultoria',
  'escolta-agendada': 'Escolta velada ou Blindado agendado',
  'acionamento-avulso': 'Atendimento avulso / Diária',
};

export const EMERGENCY_INCIDENT_LABELS: Record<EmergencyIncidentType, string> = {
  'roubo-carga': 'Roubo ou furto em andamento',
  'desvio-perda-sinal': 'Perda de sinal / suspeita de jammer',
  'escolta-imediata': 'Necessidade de escolta imediata',
  'tombamento-sinistro': 'Tombamento, pane ou risco de saque',
};

export function extractDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatBrPhone(value: string): string {
  const raw = extractDigits(value);
  const national = /^55\d{10,11}$/.test(raw) ? raw.slice(2) : raw;
  const digits = national.slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateQuoteForm(values: QuoteFormValues): QuoteFormErrors {
  const errors: QuoteFormErrors = {};

  if (values.fullName.trim().length < 3) {
    errors.fullName = 'Informe seu nome completo (mínimo 3 caracteres).';
  }

  if (values.company.trim().length < 2) {
    errors.company = 'Informe o nome da empresa, transportadora ou operação.';
  }

  const phoneDigits = extractDigits(values.phone);
  if (phoneDigits.length < 10 || phoneDigits.length > 11) {
    errors.phone = 'Informe um telefone ou WhatsApp válido com DDD (10 ou 11 dígitos).';
  }

  if (values.email.trim() && !EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Informe um e-mail corporativo válido.';
  }

  if (!values.serviceId.trim()) {
    errors.serviceId = 'Selecione o serviço principal de interesse.';
  }

  if (values.details.trim().length < 10) {
    errors.details = 'Descreva brevemente sua necessidade ou rota (mínimo 10 caracteres).';
  }

  return errors;
}

export function validateEmergencyDispatch(values: EmergencyDispatchValues): EmergencyDispatchErrors {
  const errors: EmergencyDispatchErrors = {};

  if (values.location.trim().length < 4) {
    errors.location = 'Informe a rodovia, bairro ou cidade da ocorrência.';
  }

  const phoneDigits = extractDigits(values.phone);
  if (phoneDigits.length < 10 || phoneDigits.length > 11) {
    errors.phone = 'Informe um número com DDD para retorno imediato da central.';
  }

  return errors;
}

export function generateProtocolCode(seedDate: Date = new Date()): string {
  const year = seedDate.getFullYear();
  const month = String(seedDate.getMonth() + 1).padStart(2, '0');
  const day = String(seedDate.getDate()).padStart(2, '0');
  const suffix = Array.from(crypto.getRandomValues(new Uint8Array(5)),
    (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `CVR-${year}${month}${day}-${suffix}`;
}

export function buildEmergencyDispatchMessage(
  protocol: string,
  values: EmergencyDispatchValues
): string {
  const incidentLabel = EMERGENCY_INCIDENT_LABELS[values.incidentType];
  const lines = [
    `ALERTA PRIORITÁRIO 24H — ${protocol}`,
    `Ocorrência: ${incidentLabel}`,
    `Local / Rodovia: ${values.location.trim()}`,
    `Telefone para retorno: ${values.phone.trim()}`,
  ];

  if (values.plateOrRef.trim()) {
    lines.push(`Placa / Gerenciadora / Ref.: ${values.plateOrRef.trim()}`);
  }

  lines.push('Solicito contato imediato da Central Caveira Pronta Resposta.');
  return lines.join('\n');
}

const STORAGE_KEY = 'caveira_recent_protocol_v1';

export function saveRecentProtocol(record: SavedProtocolRecord): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function removeRecentProtocol(protocol: string): boolean {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && JSON.parse(stored)?.protocol === protocol) window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

function readFormValues(value: unknown): QuoteFormValues | undefined {
  if (!value || typeof value !== 'object') return;
  const draft = value as Partial<QuoteFormValues>;
  if (typeof draft.fullName !== 'string' || typeof draft.company !== 'string' ||
      typeof draft.phone !== 'string' || typeof draft.email !== 'string' ||
      typeof draft.serviceId !== 'string' || typeof draft.details !== 'string') return;
  return {
    fullName: draft.fullName, company: draft.company, phone: draft.phone, email: draft.email,
    serviceId: draft.serviceId, details: draft.details,
    urgency: draft.urgency && Object.hasOwn(URGENCY_LABELS, draft.urgency) ? draft.urgency : 'contrato-sla',
  };
}

export function loadRecentProtocol(): SavedProtocolRecord | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedProtocolRecord>;
    if (
      typeof parsed.protocol === 'string' &&
      typeof parsed.clientName === 'string' &&
      typeof parsed.serviceTitle === 'string' &&
      typeof parsed.summaryMessage === 'string'
    ) {
      return {
        protocol: parsed.protocol,
        clientName: parsed.clientName,
        serviceTitle: parsed.serviceTitle,
        createdAtIso: typeof parsed.createdAtIso === 'string' ? parsed.createdAtIso : '',
        summaryMessage: parsed.summaryMessage,
        formValues: readFormValues(parsed.formValues),
      };
    }
    return null;
  } catch {
    return null;
  }
}
