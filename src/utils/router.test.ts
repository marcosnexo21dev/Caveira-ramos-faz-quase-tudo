import test from 'node:test';
import assert from 'node:assert/strict';
import { getRouteDocumentTitle, getServicePath, normalizePathname, parseRoute } from './router.ts';

test('normalizePathname strips trailing slashes while preserving root', () => {
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname(''), '/');
  assert.equal(normalizePathname('/acionamento-24h/'), '/acionamento-24h');
  assert.equal(normalizePathname('/servicos/varredura-rf///'), '/servicos/varredura-rf');
});

test('parseRoute resolves home, emergency, privacy, and valid service detail routes', () => {
  assert.deepEqual(parseRoute('/'), { page: 'home' });
  assert.deepEqual(parseRoute('/acionamento-24h'), { page: 'emergency' });
  assert.deepEqual(parseRoute('/emergencia'), { page: 'emergency' });
  assert.deepEqual(parseRoute('/privacidade'), { page: 'privacy' });
  assert.deepEqual(parseRoute('/servicos/escolta-preventiva'), {
    page: 'service',
    serviceId: 'escolta-preventiva',
  });
});

test('parseRoute safely falls back to home for unknown service slugs or arbitrary paths', () => {
  assert.deepEqual(parseRoute('/servicos/%E0'), { page: 'home' });
  assert.deepEqual(parseRoute('/servicos/inexistente'), { page: 'home' });
  assert.deepEqual(parseRoute('/pagina-desconhecida'), { page: 'home' });
});

test('getServicePath and getRouteDocumentTitle return accurate metadata', () => {
  assert.equal(getServicePath('varredura-rf'), '/servicos/varredura-rf');
  assert.match(getRouteDocumentTitle({ page: 'emergency' }), /Acionamento Urgente 24h/);
  assert.match(getRouteDocumentTitle({ page: 'privacy' }), /LGPD/);
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'escolta-preventiva' }),
    /Escolta Descaracterizada/
  );
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'seguranca-pessoal-empresarial' }),
    /Consultoria em Segurança Pessoal e Empresarial/i
  );
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'consultoria-seguranca-privada' }),
    /Consultoria em Segurança Privada/
  );
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'consultoria-operacoes-rodoviarias' }),
    /Consultoria em Operações Rodoviárias/
  );
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'consultoria-servicos' }),
    /Consultoria em Serviços/
  );
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'transporte-executivos-blindados' }),
    /Transporte de Executivos e Famosos em Veículos Blindados/
  );
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'transporte-turistas-rj' }),
    /Transporte de Turistas em Todo o Estado do Rio de Janeiro/
  );
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'buscas-varreduras-drones' }),
    /Buscas e Varreduras com Drones/
  );
  assert.match(
    getRouteDocumentTitle({ page: 'service', serviceId: 'auditoria-investigacao-interna' }),
    /Auditoria e Investigação Interna/i
  );
});
