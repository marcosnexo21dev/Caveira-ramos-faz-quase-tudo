import { WhatsAppIcon } from './WhatsAppIcon';
import type { MouseEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, PhoneCall, ShieldCheck } from 'lucide-react';
import { BRAND_INFO, RISK_MANAGERS, SERVICES, type ServiceItem } from '../data/siteData';
import { buildWhatsAppUrl } from '../utils/diagnostic';
import { getServicePath } from '../utils/router';
import { SafeImage } from './SafeImage';

interface ServiceDetailPageProps {
  service: ServiceItem;
  onNavigate: (path: string, hash?: string) => void;
  onRequestServiceQuote: (serviceId: string) => void;
}

export function ServiceDetailPage({
  service,
  onNavigate,
  onRequestServiceQuote,
}: ServiceDetailPageProps) {
  const relatedServices = SERVICES.filter((item) => item.id !== service.id).slice(0, 3);

  const handleLink = (event: MouseEvent<HTMLAnchorElement>, path: string, hash?: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(path, hash);
  };

  const whatsappMessage = `Olá, equipe Caveira Pronta Resposta! Gostaria de cotar o serviço "${service.title}".`;

  return (
    <article className="bg-[#171613] pb-20 pt-8 text-white sm:pb-24 sm:pt-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <nav aria-label="Navegação estrutural" className="flex items-center gap-2 text-xs text-[#b5ac9e]">
          <a
            href="/"
            onClick={(e) => handleLink(e, '/', '#inicio')}
            className="inline-flex items-center gap-1 font-semibold text-[#cdc4b7] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Início
          </a>
          <span aria-hidden="true">/</span>
          <a
            href="/#servicos"
            onClick={(e) => handleLink(e, '/', '#servicos')}
            className="font-semibold text-[#cdc4b7] hover:text-white"
          >
            Soluções
          </a>
          <span aria-hidden="true">/</span>
          <span className="truncate font-bold text-[#edbd69]">{service.title}</span>
        </nav>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            <p className="font-mono text-xs font-bold tracking-[0.14em] uppercase text-[#edbd69]">
              {service.categoryLabel}
            </p>
            <h1 className="font-display mt-3 text-4xl leading-[1.02] font-extrabold tracking-[0.01em] text-white uppercase sm:text-6xl">
              {service.title}
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#dfd7ca] sm:text-lg">
              {service.summary}
            </p>

            <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.1] bg-[#201e1a]">
              <SafeImage
                src={service.image}
                alt={service.imageAlt}
                fallbackTitle={service.title}
                priority
                className="aspect-[16/9] w-full object-cover"
              />
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 border-y border-white/[0.09] py-8 sm:grid-cols-2">
              <div>
                <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#b5ac9e]">
                  Indicado para
                </h2>
                <p className="mt-2 text-sm leading-relaxed font-semibold text-white">
                  {service.idealFor}
                </p>
              </div>
              <div>
                <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#b5ac9e]">
                  Compromisso operacional
                </h2>
                <p className="mt-2 text-sm leading-relaxed font-semibold text-white">
                  {service.responseGuarantee}
                </p>
              </div>
            </div>

            <div className="mt-8">
              <h2 className="text-xl font-extrabold tracking-[-0.02em] text-white">
                O que está incluído no protocolo
              </h2>
              <ul className="mt-5 space-y-3.5">
                {service.deliverables.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-[#dfd7ca] sm:text-base">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-xs bg-[#edbd69]/15 text-[#edbd69]">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <p className="mt-6 rounded-sm border border-white/[0.1] bg-[#201e1a] p-5 text-sm leading-relaxed text-[#b5ac9e]">
                <strong className="font-bold text-white">Conformidade técnica: </strong>
                {service.protocolNote}
              </p>
            </div>

            <div className="mt-8 border-t border-white/[0.09] pt-6">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#b5ac9e]">
                {service.category === 'escolta-operacoes' || service.id === 'consultoria-operacoes-rodoviarias'
                  ? 'Integração com gerenciadoras de risco e seguradoras'
                  : 'Governança, sigilo operacional e integração'}
              </p>
              <p className="mt-2 text-sm text-[#dfd7ca]">
                {service.category === 'escolta-operacoes' || service.id === 'consultoria-operacoes-rodoviarias'
                  ? RISK_MANAGERS.join(' · ')
                  : 'Acordo de Confidencialidade (NDA) · Conformidade LGPD · Frota Preta 100% Descaracterizada · Central Própria 24/7'}
              </p>
            </div>
          </div>

          <aside className="rounded-xl border border-white/[0.12] bg-white p-7 text-[#171613] shadow-2xl shadow-black/45 lg:sticky lg:top-24 lg:col-span-4">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#73501f]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>SLA operacional</span>
            </div>
            <p className="mt-2 font-mono text-xl font-bold tabular-nums text-[#171613]">
              {service.sla}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#5e574c]">
              Dimensionamos contratos corporativos, projetos de consultoria ou auditoria interna,
              diárias de blindados/turismo no RJ e escoltas veladas sob demanda.
            </p>

            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={() => onRequestServiceQuote(service.id)}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-[#edbd69] px-5 py-3 text-sm font-bold text-[#171613] transition-colors hover:bg-[#e4ac52]"
              >
                Solicitar proposta deste serviço
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <a
                href={buildWhatsAppUrl(whatsappMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-sm bg-[#171613] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#2b2822]"
              >
                <WhatsAppIcon className="h-[18px] w-[18px] text-[#edbd69]" />
                Falar no WhatsApp 24h
              </a>

              <a
                href={`tel:+${BRAND_INFO.phoneE164}`}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm border border-[#dfd7ca] bg-[#f4f0e9] px-4 py-2 text-xs font-bold text-[#171613] transition-colors hover:border-[#171613]"
              >
                <PhoneCall className="h-3.5 w-3.5 text-[#73501f]" aria-hidden="true" />
                Ligar direto · {BRAND_INFO.phoneDisplay}
              </a>
            </div>
          </aside>
        </div>

        <div className="mt-16 border-t border-white/[0.09] pt-12">
          <h2 className="font-display text-3xl font-extrabold uppercase text-white">
            Outras soluções operacionais
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            {relatedServices.map((item) => (
              <a
                key={item.id}
                href={getServicePath(item.id)}
                onClick={(e) => handleLink(e, getServicePath(item.id))}
                className="group flex flex-col justify-between rounded-xl border border-white/[0.1] bg-[#201e1a] p-6 transition-colors hover:border-[#edbd69]/60"
              >
                <div>
                  <p className="font-mono text-xs font-bold text-[#edbd69]">{item.sla}</p>
                  <h3 className="mt-2 text-base font-bold text-white group-hover:text-[#edbd69]">
                    {item.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#b5ac9e]">
                    {item.summary}
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-white">
                  Ver protocolo
                  <ArrowRight className="h-3.5 w-3.5 text-[#edbd69]" aria-hidden="true" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
