import { SERVICES } from '../data/siteData.ts';

export type AppRoute =
  | { page: 'home' }
  | { page: 'service'; serviceId: string }
  | { page: 'emergency' }
  | { page: 'privacy' };

const VALID_SERVICE_IDS = new Set(SERVICES.map((s) => s.id));

export function normalizePathname(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

export function parseRoute(pathname: string): AppRoute {
  const normalized = normalizePathname(pathname);

  if (normalized === '/' || normalized === '/inicio') {
    return { page: 'home' };
  }

  if (normalized === '/acionamento-24h' || normalized === '/emergencia') {
    return { page: 'emergency' };
  }

  if (normalized === '/privacidade' || normalized === '/politica-de-privacidade') {
    return { page: 'privacy' };
  }

  if (normalized.startsWith('/servicos/')) {
    let slug: string;
    try {
      slug = decodeURIComponent(normalized.slice('/servicos/'.length));
    } catch {
      return { page: 'home' };
    }
    if (VALID_SERVICE_IDS.has(slug)) {
      return { page: 'service', serviceId: slug };
    }
  }

  return { page: 'home' };
}

export function getServicePath(serviceId: string): string {
  return `/servicos/${encodeURIComponent(serviceId)}`;
}

export function getRouteDocumentTitle(route: AppRoute): string {
  switch (route.page) {
    case 'emergency':
      return 'Acionamento Urgente 24h — Caveira Pronta Resposta';
    case 'privacy':
      return 'Sigilo Operacional e Privacidade (LGPD) — Caveira Pronta Resposta';
    case 'service': {
      const service = SERVICES.find((s) => s.id === route.serviceId);
      return service
        ? `${service.title} — Caveira Pronta Resposta`
        : 'Soluções Operacionais — Caveira Pronta Resposta';
    }
    case 'home':
    default:
      return 'Caveira Pronta Resposta — Segurança Pessoal e Empresarial, Escolta Descaracterizada, Blindados e Consultoria';
  }
}
