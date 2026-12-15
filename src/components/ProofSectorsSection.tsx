import { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { FAQ_ITEMS, SECTOR_PROOFS, TESTIMONIALS } from '../data/siteData';

interface ProofSectorsSectionProps {
  onGoToContact: () => void;
}

export function ProofSectorsSection({ onGoToContact }: ProofSectorsSectionProps) {
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id);

  return (
    <section
      aria-labelledby="prova-operacional-heading"
      className="border-t border-white/[0.08] bg-[#171613] py-14 text-white sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        {/* Sector Performance Proofs */}
        <div className="max-w-2xl">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="h-[2px] w-8 bg-[#edbd69]" />
            <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#edbd69] uppercase">
              Atuação comprovada · Corporativo, VIP e Operações
            </p>
          </div>
          <h2
            id="prova-operacional-heading"
            className="font-display mt-2.5 text-[2.1rem] leading-[1.03] font-extrabold tracking-[0.01em] text-white uppercase sm:mt-3 sm:text-5xl sm:leading-[1.02]"
          >
            Resultados por setor
          </h2>
        </div>

        <div className="mt-9 grid grid-cols-1 divide-y divide-white/[0.09] border-y border-white/[0.09] sm:mt-12 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {SECTOR_PROOFS.map((item, idx) => (
            <div key={item.sector} className={`py-6 sm:py-8 ${idx > 0 ? 'lg:pl-8' : ''} lg:pr-8`}>
              <p className="font-display text-4xl font-extrabold tracking-[0.02em] tabular-nums text-[#edbd69] sm:text-5xl">
                {item.metric}
              </p>
              <p className="mt-1.5 font-mono text-xs font-medium text-[#b5ac9e] sm:mt-2">
                {item.metricContext}
              </p>
              <h3 className="mt-4 text-lg font-extrabold tracking-[-0.015em] text-white sm:mt-5">
                {item.sector}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#b5ac9e] sm:mt-2">{item.description}</p>
            </div>
          ))}
        </div>

        {/* Executive Testimonials */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 sm:gap-6 lg:grid-cols-2">
          {TESTIMONIALS.map((item) => (
            <figure
              key={item.author}
              className="flex flex-col justify-between rounded-sm border border-white/[0.1] bg-[#201e1a] p-5 sm:p-9"
            >
              <div>
                <p className="font-mono text-xs font-bold tracking-[0.06em] text-[#edbd69] uppercase">
                  {item.outcome}
                </p>
                <blockquote className="mt-3.5 text-[14px] leading-[1.7] text-[#eae3d8] sm:mt-4 sm:text-base sm:leading-[1.75]">
                  “{item.quote}”
                </blockquote>
              </div>
              <figcaption className="mt-5 border-t border-white/[0.08] pt-4 text-sm sm:mt-7 sm:pt-5">
                <p className="font-bold text-white">{item.author}</p>
                <p className="mt-0.5 text-xs text-[#b5ac9e]">
                  {item.role} · {item.company}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>

        {/* Integrated Minimal Hairline FAQ Accordion */}
        <div id="duvidas" className="mt-14 scroll-mt-20 border-t border-white/[0.09] pt-12 sm:mt-24 sm:scroll-mt-[88px] sm:pt-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-[2px] w-8 bg-[#edbd69]" />
                <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#edbd69] uppercase">
                  Atendimento
                </p>
              </div>
              <h3 className="font-display mt-3 text-3xl leading-[1.04] font-extrabold tracking-[0.01em] text-white uppercase sm:text-4xl">
                Perguntas frequentes
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#b5ac9e]">
                Entenda como operamos escoltas descaracterizadas (Corolla e Azera preto, sem adesivos ou
                giroscópios), transporte blindado VIP e turístico em todo o RJ, buscas com drones,
                auditoria interna e consultorias especializadas.
              </p>

              <button
                type="button"
                onClick={onGoToContact}
                className="mt-6 inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-[#edbd69] transition-colors hover:text-white"
              >
                Tirar dúvida com a central
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="divide-y divide-white/[0.09] border-y border-white/[0.09] lg:col-span-8">
              {FAQ_ITEMS.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${faq.id}`}
                      className="flex min-h-[60px] w-full items-center justify-between gap-4 py-4 text-left text-sm font-bold text-white transition-colors hover:text-[#edbd69] sm:text-[15px]"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#b5ac9e] transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-[#edbd69]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <div
                      hidden={!isOpen}
                      id={`faq-panel-${faq.id}`}
                      className="pb-5 pr-6 text-sm leading-relaxed text-[#b5ac9e]"
                    >
                      {faq.answer}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
