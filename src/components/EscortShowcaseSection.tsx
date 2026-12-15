import { ArrowRight, PhoneCall } from 'lucide-react';
import { BRAND_INFO } from '../data/siteData';
import { Escort3DViewport } from './Escort3DViewport';

interface EscortShowcaseSectionProps {
  onSelectEscortQuote: () => void;
  onNavigateEmergency: () => void;
}

const CONVOY_PILLARS = [
  {
    number: '01',
    title: 'Carros 100% descaracterizados',
    description:
      'Operamos com Toyota Corolla e Hyundai Azera pretos sem adesivos e sem giroscópios, preservando total discrição.',
  },
  {
    number: '02',
    title: 'Varredura com Drones e RF 24h',
    description:
      'A central acompanha o deslocamento em tempo real com apoio aéreo de drones e inteligência anti-jammer.',
  },
  {
    number: '03',
    title: 'Consultoria rodoviária e entrega',
    description:
      'Rota, janelas e paradas são validadas previamente, com registro formal na chegada ao destino.',
  },
];

export function EscortShowcaseSection({
  onSelectEscortQuote,
  onNavigateEmergency,
}: EscortShowcaseSectionProps) {
  return (
    <section
      id="escolta-3d"
      aria-labelledby="escolta-3d-heading"
      className="scroll-mt-16 border-t border-white/[0.08] bg-[#171613] py-14 text-white sm:scroll-mt-[74px] sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="flex flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-[2px] w-8 bg-[#edbd69]" />
              <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#edbd69] uppercase">
                Escolta velada · Sem adesivos e sem giroscópios
              </p>
            </div>
            <h2
              id="escolta-3d-heading"
              className="font-display mt-2.5 text-[2rem] leading-[1.03] font-extrabold tracking-[0.01em] text-white uppercase sm:text-[2.75rem] sm:leading-[1.02]"
            >
              Escolta 3D com Corolla e Azera preto
            </h2>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-[#b5ac9e]">
            Nossas escoltas são feitas com Toyota Corolla e Hyundai Azera pretos totalmente descaracterizados, sem adesivos e sem giroscópios. Arraste a cena em 360° ou alterne as câmeras.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:mt-7 sm:gap-6 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-8">
            <Escort3DViewport />
          </div>

          <div className="flex flex-col justify-between rounded-sm border border-white/[0.1] bg-[#201e1a] p-5 sm:p-8 lg:col-span-4">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#edbd69] uppercase">
                Doutrina velada
              </p>
              <h3 className="mt-2 text-xl font-extrabold tracking-[-0.02em] text-white">
                Discrição máxima do embarque ao destino
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#b5ac9e]">
                Sem adesivos ostensivos nem giroscópios: sedãs executivos pretos blindados e descaracterizados que protegem cargas, valores e executivos sem atrair atenção na via.
              </p>

              <ol className="mt-6 divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {CONVOY_PILLARS.map((pillar) => (
                  <li key={pillar.number} className="py-4 last:pb-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs font-bold tabular-nums text-[#edbd69]">
                        {pillar.number}.
                      </span>
                      <h4 className="text-sm font-bold text-white">{pillar.title}</h4>
                    </div>
                    <p className="mt-1.5 pl-6 text-xs leading-relaxed text-[#b5ac9e] sm:text-[13px]">
                      {pillar.description}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-8 space-y-2.5 border-t border-white/[0.08] pt-6">
              <button
                type="button"
                onClick={onSelectEscortQuote}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-[#edbd69] px-5 py-3 text-sm font-bold text-[#171613] transition-colors hover:bg-[#e4ac52]"
              >
                Cotar escolta descaracterizada
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onNavigateEmergency}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm border border-white/15 bg-[#2b2822] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[#edbd69] hover:text-[#edbd69]"
              >
                <PhoneCall className="h-3.5 w-3.5 text-[#edbd69]" aria-hidden="true" />
                Plantão 24h · {BRAND_INFO.phoneDisplay}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
