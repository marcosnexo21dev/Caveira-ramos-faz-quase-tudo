import { useState } from 'react';
import { SERVICE_CATEGORIES, SERVICES, type ServiceCategory } from '../data/siteData';
import { getServicePath } from '../utils/router';
import { SafeImage } from './SafeImage';

interface ServicesSectionProps {
  onSelectServiceForQuote: (serviceId: string) => void;
  onOpenServiceRoute: (serviceId: string) => void;
}

export function ServicesSection({ onSelectServiceForQuote, onOpenServiceRoute }: ServicesSectionProps) {
  const [activeCategory, setActiveCategory] = useState<ServiceCategory>('todos');
  const visibleServices = SERVICES.filter((service) => activeCategory === 'todos' || service.category === activeCategory);

  return (
    <section id="servicos" className="catalog" aria-labelledby="servicos-heading">
      <div className="catalog-shell">
        <div className="catalog-heading">
          <h2 id="servicos-heading">Nossos serviços</h2>
          <div className="catalog-filters" role="group" aria-label="Filtrar soluções por categoria">
            {SERVICE_CATEGORIES.map((category) => (
              <button key={category.id} type="button" aria-pressed={activeCategory === category.id}
                onClick={() => setActiveCategory(category.id)}>
                {category.label}
              </button>
            ))}
          </div>
        </div>
        <div className="catalog-grid">
          {visibleServices.map((service, index) => (
            <article key={service.id} data-testid={`service-card-${service.id}`}
              className={index < 2 ? 'service-card service-featured' : 'service-card service-compact'}>
              <div className="service-photo">
                <SafeImage src={service.image} alt={service.imageAlt} fallbackTitle={service.title} />
              </div>
              <div className="service-content">
                <p className="service-category">{service.sla}</p>
                <h3>{service.title}</h3>
                <p className="service-summary">{service.summary}</p>
                <div className="service-actions">
                  <a href={getServicePath(service.id)} aria-label={'Ver detalhes de ' + service.title}
                    onClick={(event) => {
                      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      onOpenServiceRoute(service.id);
                    }}>Ver detalhes</a>
                  <button type="button" onClick={() => onSelectServiceForQuote(service.id)}>Solicitar proposta</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
