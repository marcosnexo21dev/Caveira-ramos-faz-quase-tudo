import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ContactSection } from './components/ContactSection';
import { DiagnosticSection } from './components/DiagnosticSection';
import { EmergencyDispatchPage } from './components/EmergencyDispatchPage';
import { EscortShowcaseSection } from './components/EscortShowcaseSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { OperationsCoverageSection } from './components/OperationsCoverageSection';
import { PrivacyPage } from './components/PrivacyPage';
import { ProofSectorsSection } from './components/ProofSectorsSection';
import { ServiceDetailPage } from './components/ServiceDetailPage';
import { ServicesSection } from './components/ServicesSection';
import { SERVICES } from './data/siteData';
import type { DiagnosticRecommendation } from './utils/diagnostic';
import {
  getRouteDocumentTitle,
  getServicePath,
  parseRoute,
} from './utils/router';

type QuoteRequest = { serviceId?: string; notes?: string };

export default function App() {
  const [location, setLocation] = useState(() => ({
    path: window.location.pathname, hash: window.location.hash, focus: false,
  }));
  const [quoteRequest, setQuoteRequest] = useState<QuoteRequest | null>(null);
  const route = parseRoute(location.path);

  useEffect(() => {
    document.title = getRouteDocumentTitle(parseRoute(location.path));
  }, [location.path]);

  useEffect(() => {
    const restore = () => {
      if (window.location.hash === '#proposta') setQuoteRequest({});
      setLocation({ path: window.location.pathname, hash: window.location.hash, focus: false });
    };
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
    };
  }, []);

  useLayoutEffect(() => {
    const rawId = location.hash.slice(1);
    const targetId = rawId === 'consultorias' ? 'servicos' : rawId;
    const target = document.getElementById(targetId);
    if (target && location.hash !== '#inicio') {
      target.scrollIntoView({ behavior: 'instant' });
    } else if (location.focus) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (location.focus) {
      const destination = target ?? document.getElementById('conteudo');
      destination?.setAttribute('tabindex', '-1');
      destination?.focus({ preventScroll: true });
    }
  }, [location]);

  const navigate = useCallback((path: string, hash = '', request?: QuoteRequest) => {
    if (hash === '#proposta') setQuoteRequest(request ?? {});
    if (window.location.pathname + window.location.hash !== path + hash) {
      window.history.pushState({}, '', path + hash);
    }
    setLocation({ path, hash, focus: true });
  }, []);

  const handleSelectServiceForQuote = (serviceId: string) => {
    navigate('/', '#proposta', { serviceId });
  };

  const handleSelectRegionQuote = (regionName: string, corridors: string[]) => {
    navigate('/', '#proposta', { notes: `Consulta de disponibilidade para ${regionName} (${corridors.join(', ')}).` });
  };

  const handleApplyRecommendationToQuote = (recommendation: DiagnosticRecommendation) => {
    navigate('/', '#proposta', { serviceId: recommendation.recommendedServiceId, notes: recommendation.summaryText });
  };

  const activeService =
    route.page === 'service'
      ? SERVICES.find((item) => item.id === route.serviceId) ?? SERVICES[0]
      : null;

  return (
    <div className="min-h-screen bg-[#171613] text-[#f4f0e9]">
      <a href="#conteudo" className="skip-link">Pular para o conteúdo</a>
      <Navbar currentRoute={route} onNavigate={navigate} />

      <main id="conteudo" tabIndex={-1}>
        {route.page === 'home' && (
          <>
            <HeroSection onNavigate={navigate} />
            <ServicesSection
              activeHash={location.hash}
              onSelectServiceForQuote={handleSelectServiceForQuote}
              onOpenServiceRoute={(serviceId) => navigate(getServicePath(serviceId))}
            />
            <EscortShowcaseSection
              onSelectEscortQuote={() => handleSelectServiceForQuote('escolta-preventiva')}
              onNavigateEmergency={() => navigate('/acionamento-24h')}
            />
            <OperationsCoverageSection onRequestRegionQuote={handleSelectRegionQuote} />
            <DiagnosticSection onApplyRecommendationToQuote={handleApplyRecommendationToQuote} />
            <ProofSectorsSection onGoToContact={() => navigate('/', '#contato')} />
            <ContactSection
              request={quoteRequest}
            />
          </>
        )}

        {route.page === 'service' && activeService && (
          <ServiceDetailPage
            service={activeService}
            onNavigate={navigate}
            onRequestServiceQuote={handleSelectServiceForQuote}
          />
        )}

        {route.page === 'emergency' && <EmergencyDispatchPage onNavigate={navigate} />}

        {route.page === 'privacy' && <PrivacyPage onNavigate={navigate} />}
      </main>

      <div id="rodape"><Footer onNavigate={navigate} /></div>
    </div>
  );
}
