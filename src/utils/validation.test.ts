import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmergencyDispatchMessage,
  formatBrPhone,
  generateProtocolCode,
  loadRecentProtocol,
  removeRecentProtocol,
  saveRecentProtocol,
  type SavedProtocolRecord,
  validateEmergencyDispatch,
  validateQuoteForm,
} from './validation.ts';

test('formatBrPhone masks 10 and 11 digit Brazilian phone numbers cleanly', () => {
  assert.equal(formatBrPhone('21996101925'), '(21) 99610-1925');
  assert.equal(formatBrPhone('2133224455'), '(21) 3322-4455');
  assert.equal(formatBrPhone('+55 (21) 99610-1925'), '(21) 99610-1925');
  assert.equal(formatBrPhone('21'), '(21');
  assert.equal(formatBrPhone(''), '');
});

test('validateQuoteForm returns errors for empty or invalid fields', () => {
  const errors = validateQuoteForm({
    fullName: 'Al',
    company: '',
    phone: '2199',
    email: 'email-invalido',
    serviceId: '',
    details: 'curto',
  });

  assert.ok(errors.fullName);
  assert.ok(errors.company);
  assert.ok(errors.phone);
  assert.ok(errors.email);
  assert.ok(errors.serviceId);
  assert.ok(errors.details);
});

test('validateQuoteForm passes with valid Brazilian corporate lead details', () => {
  const errors = validateQuoteForm({
    fullName: 'Sandro Ramos',
    company: 'Transportadora Atlântica',
    phone: '(21) 99610-1925',
    email: 'sandro@empresa.com.br',
    serviceId: 'pronta-resposta-24h',
    details: 'Precisamos de pronta resposta 24h na Via Dutra e Grande Rio para 45 veículos.',
  });

  assert.deepEqual(errors, {});
});

test('a company can request a quote by phone without supplying an email address', () => {
  assert.deepEqual(validateQuoteForm({
    fullName: 'Ana Silva',
    company: 'Transportadora Silva',
    phone: '(21) 99999-0000',
    email: '  ',
    serviceId: 'escolta-preventiva',
    details: 'Cotação para a próxima viagem.',
  }), {});
});

test('validateEmergencyDispatch validates urgent dispatch inputs with minimal friction', () => {
  const invalid = validateEmergencyDispatch({
    incidentType: 'roubo-carga',
    location: 'RJ',
    phone: '219',
    plateOrRef: '',
  });
  assert.ok(invalid.location);
  assert.ok(invalid.phone);

  const valid = validateEmergencyDispatch({
    incidentType: 'desvio-perda-sinal',
    location: 'Via Dutra km 178 - Nova Iguaçu',
    phone: '(21) 99610-1925',
    plateOrRef: 'Placa ABC-1D23 / Buonny',
  });
  assert.deepEqual(valid, {});

  const msg = buildEmergencyDispatchMessage('CVR-20261209-1430', {
    incidentType: 'desvio-perda-sinal',
    location: 'Via Dutra km 178 - Nova Iguaçu',
    phone: '(21) 99610-1925',
    plateOrRef: 'Placa ABC-1D23 / Buonny',
  });
  assert.match(msg, /ALERTA PRIORITÁRIO 24H/);
  assert.match(msg, /Via Dutra km 178/);
  assert.match(msg, /Buonny/);
});

test('generateProtocolCode generates distinct identifiers for requests made in the same second', () => {
  const code = generateProtocolCode(new Date(2026, 11, 9, 14, 30, 15));
  assert.notEqual(code, generateProtocolCode(new Date(2026, 11, 9, 14, 30, 15)));
  assert.match(code, /^CVR-20261209-[0-9A-F]{10}$/);
});

test('saved proposals support editing, legacy summaries and deleting only the selected record', (t) => {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const data = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage } });
  t.after(() => {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  const legacy: SavedProtocolRecord = {
    protocol: 'CVR-1', clientName: 'Ana Silva', serviceTitle: 'Escolta',
    createdAtIso: '2026-12-10T14:00:00Z', summaryMessage: 'Proposta de escolta',
  };
  assert.ok(saveRecentProtocol(legacy));
  assert.equal(loadRecentProtocol()?.summaryMessage, legacy.summaryMessage);
  assert.equal(loadRecentProtocol()?.formValues, undefined);
  const record: SavedProtocolRecord = { ...legacy, protocol: 'CVR-2', formValues: {
    fullName: 'Ana Silva', company: 'Empresa A', phone: '(21) 99999-0000',
    email: 'ana@example.com', serviceId: 'escolta-preventiva', details: 'Proposta para a frota', urgency: 'escolta-agendada',
  } };
  assert.ok(saveRecentProtocol(record));
  assert.deepEqual(loadRecentProtocol(), record);
  assert.ok(removeRecentProtocol(legacy.protocol));
  assert.equal(loadRecentProtocol()?.protocol, record.protocol);
  assert.ok(removeRecentProtocol(record.protocol));
  assert.equal(loadRecentProtocol(), null);
});
