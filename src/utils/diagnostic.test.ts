import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWhatsAppUrl, evaluateDiagnostic } from './diagnostic.ts';

test('evaluateDiagnostic recommends RF anti-jammer protocol when jammer risk is selected', () => {
  const result = evaluateDiagnostic({
    operationTypes: ['carga-alto-valor'],
    riskScenario: 'jammer-sinal',
    coverageScope: 'grande-rio',
    fleetVolume: '101-500',
  });

  assert.equal(result.protocolCode, 'PR-TÁTICO-RF');
  assert.equal(result.recommendedServiceId, 'varredura-rf');
  assert.equal(result.priorityLevel, 'Crítico · Alta Exposição');
  assert.ok(result.technologies.includes('Antenas Direcionais RF (Anti-Jammer)'));
  assert.ok(result.targetSla.includes('< 22 min'));
});

test('evaluateDiagnostic recommends vehicle recovery for rental/association operations', () => {
  const result = evaluateDiagnostic({
    operationTypes: ['locadora-associacao'],
    riskScenario: 'apropriacao',
    coverageScope: 'interior-rj',
    fleetVolume: '21-100',
  });

  assert.equal(result.protocolCode, 'PR-RECUPERAÇÃO');
  assert.equal(result.recommendedServiceId, 'recuperacao-veicular');
  assert.equal(result.priorityLevel, 'Essencial · Sob Demanda');
});

test('evaluateDiagnostic recommends cargo preservation for rollover/accident scenarios', () => {
  const result = evaluateDiagnostic({
    operationTypes: ['patrimonial-galpao'],
    riskScenario: 'sinistro-tombamento',
    coverageScope: 'sudeste',
    fleetVolume: 'ate-20',
  });

  assert.equal(result.protocolCode, 'PR-PRESERVAÇÃO');
  assert.equal(result.recommendedServiceId, 'preservacao-sinistro');
  assert.equal(result.priorityLevel, 'Estratégico · Operação Contínua');
});

test('buildWhatsAppUrl targets the configured Rio de Janeiro contact number with encoded text', () => {
  const url = buildWhatsAppUrl('Olá, preciso de pronta resposta no RJ.');
  assert.ok(url.startsWith('https://wa.me/5521996101925?text='));
  assert.ok(url.includes('pronta%20resposta'));
});

test('evaluateDiagnostic recommends armored VIP/tourist protocols and internal audit/consulting', () => {
  const vip = evaluateDiagnostic({
    operationTypes: ['executivo-turista-vip'],
    riskScenario: 'protecao-vip-blindado',
    coverageScope: 'grande-rio',
    fleetVolume: 'ate-20',
  });
  assert.equal(vip.protocolCode, 'PR-VIP-BLINDADO');
  assert.equal(vip.recommendedServiceId, 'transporte-executivos-blindados');
  assert.ok(vip.technologies.includes('Blindagem Certificada Nível III-A'));

  const tourist = evaluateDiagnostic({
    operationTypes: ['executivo-turista-vip'],
    riskScenario: 'protecao-vip-blindado',
    coverageScope: 'interior-rj',
    fleetVolume: 'ate-20',
  });
  assert.equal(tourist.recommendedServiceId, 'transporte-turistas-rj');

  const audit = evaluateDiagnostic({
    operationTypes: ['consultoria-auditoria'],
    riskScenario: 'auditoria-drones',
    coverageScope: 'nacional',
    fleetVolume: '101-500',
  });
  assert.equal(audit.protocolCode, 'PR-INTELIGÊNCIA');
  assert.equal(audit.recommendedServiceId, 'auditoria-investigacao-interna');

  const servicesConsulting = evaluateDiagnostic({
    operationTypes: ['consultoria-auditoria', 'patrimonial-galpao'],
    riskScenario: 'roubo-rota',
    coverageScope: 'grande-rio',
    fleetVolume: '21-100',
  });
  assert.equal(servicesConsulting.recommendedServiceId, 'consultoria-servicos');

  const highwayConsulting = evaluateDiagnostic({
    operationTypes: ['consultoria-auditoria', 'carga-alto-valor'],
    riskScenario: 'auditoria-drones',
    coverageScope: 'sudeste',
    fleetVolume: '21-100',
  });
  assert.equal(highwayConsulting.recommendedServiceId, 'consultoria-operacoes-rodoviarias');

  const drones = evaluateDiagnostic({
    operationTypes: ['consultoria-auditoria', 'patrimonial-galpao'],
    riskScenario: 'auditoria-drones',
    coverageScope: 'grande-rio',
    fleetVolume: '21-100',
  });
  assert.equal(drones.recommendedServiceId, 'buscas-varreduras-drones');

  const unmarkedEscort = evaluateDiagnostic({
    operationTypes: ['carga-alto-valor'],
    riskScenario: 'roubo-rota',
    coverageScope: 'grande-rio',
    fleetVolume: '21-100',
  });
  assert.equal(unmarkedEscort.recommendedServiceId, 'escolta-preventiva');
  assert.match(unmarkedEscort.recommendedServiceLabel, /Corolla e Azera Preto/);
});
