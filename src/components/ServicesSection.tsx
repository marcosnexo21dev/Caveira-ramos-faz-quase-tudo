import { useEffect, useState } from 'react';
import { SERVICE_CATEGORIES, SERVICES, type ServiceCategory } from '../data/siteData';
import { getServicePath } from '../utils/router';
import { SafeImage } from './SafeImage';

interface ServicesSectionProps {
  activeHash?: string;
  onSelectServiceForQuote: (serviceId: string) => void;
  onOpenServiceRoute: (serviceId: string) => void;
}

export function ServicesSection({
  activeHash,
  onSelectServiceForQuote,
  onOpenServiceRoute,
}: ServicesSectionProps) {
  const [activeCategory, setActiveCategory] = useState<ServiceCategory>(() =>
    activeHash === '#consultorias' ? 'consultoria' : 'todos'
  );

  useEffect(() => {
    if (activeHash === '#consultorias') {
      setActiveCategory('consultoria');
    } else if (activeHash === '#servicos') {
      setActiveCategory('todos');
    }
  }, [activeHash]);

  const visibleServices = SERVICES.filter(
    (service) => activeCategory === 'todos' || service.category === activeCategory
  );
  const isTwoByTwoCategory =
    activeCategory !== 'todos' && visibleServices.length === 4;

  return (
    <section id="servicos" className="catalog" aria-labelledby="servicos-heading">
      <div id="consultorias" className="catalog-shell">
        <div className="catalog-heading">
          <div className="catalog-title-group">
            <p className="catalog-eyebrow">Portfólio operacional e consultivo · 24h</p>
            <h2 id="servicos-heading">Nossos serviços e consultorias</h2>
            <p className="catalog-subtitle">
              Escoltas descaracterizadas em Corolla e/ou Azera preto (sem adesivos e sem giroscópios),
              segurança pessoal e empresarial, blindados para executivos, famosos e turistas em todo o
              Estado do Rio de Janeiro, buscas com drones, auditoria interna e consultorias especializadas.
            </p>
          </div>
          <div className="catalog-filters" role="group" aria-label="Filtrar soluções por categoria">
            {SERVICE_CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={activeCategory === category.id}
                onClick={() => setActiveCategory(category.id)}
              >
                {category.label}
              </button>
            ))}
          </div>
        </div>
        <div className="catalog-grid">
          {visibleServices.map((service, index) => {
            const isFeatured = activeCategory === 'todos' && index < 2;
            const cardClass = isFeatured
              ? 'service-card service-featured'
              : isTwoByTwoCategory
              ? 'service-card service-compact service-half'
              : 'service-card service-compact';

            return (
              <article key={service.id} data-testid={`service-card-${service.id}`} className={cardClass}>
                <div className="service-photo">
                  <SafeImage src={service.image} alt={service.imageAlt} fallbackTitle={service.title} />
                </div>
                <div className="service-content">
                  <p className="service-category">{service.sla}</p>
                  <h3>{service.title}</h3>
                  <p className="service-summary">{service.summary}</p>
                  <div className="service-actions">
                    <a
                      href={getServicePath(service.id)}
                      aria-label={'Ver detalhes de ' + service.title}
                      onClick={(event) => {
                        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                        event.preventDefault();
                        onOpenServiceRoute(service.id);
                      }}
                    >
                      Ver detalhes
                    </a>
                    <button type="button" onClick={() => onSelectServiceForQuote(service.id)}>
                      Solicitar proposta
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
