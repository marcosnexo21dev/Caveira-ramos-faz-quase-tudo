import { useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import {
  COVERAGE_REGIONS,
  DISPATCH_STAGES,
  MEDIA_ASSETS,
  type CoverageRegion,
} from '../data/siteData';
import { SafeImage } from './SafeImage';

interface OperationsCoverageSectionProps {
  onRequestRegionQuote: (regionName: string, corridors: string[]) => void;
}

export function OperationsCoverageSection({
  onRequestRegionQuote,
}: OperationsCoverageSectionProps) {
  const [selectedRegionId, setSelectedRegionId] = useState<string>(COVERAGE_REGIONS[0].id);

  const activeRegion: CoverageRegion =
    COVERAGE_REGIONS.find((region) => region.id === selectedRegionId) ?? COVERAGE_REGIONS[0];

  return (
    <section
      id="operacao"
      className="scroll-mt-16 border-t border-white/[0.08] bg-[#171613] py-14 text-white sm:scroll-mt-[74px] sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        {/* Part 1: 4-Stage Operational Discipline */}
        <div className="max-w-3xl">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="h-[2px] w-8 bg-[#edbd69]" />
            <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#edbd69] uppercase">
              Protocolo de acionamento
            </p>
          </div>
          <h2 className="font-display mt-2.5 text-[2.1rem] leading-[1.03] font-extrabold tracking-[0.01em] text-white uppercase sm:mt-3 sm:text-5xl sm:leading-[1.02]">
            Como funciona o atendimento
          </h2>
          <p className="mt-3.5 text-[14px] leading-relaxed text-[#b5ac9e] sm:mt-4 sm:text-base">
            Cada operação é coordenada pela central própria 24h com frota 100% descaracterizada
            (Corolla e Azera pretos, sem adesivos ou giroscópios), apoio de drones e reporte
            confidencial em tempo real.
          </p>
        </div>

        <ol className="mt-9 grid grid-cols-1 divide-y divide-white/[0.09] border-y border-white/[0.09] sm:mt-12 md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {DISPATCH_STAGES.map((stage, index) => (
            <li
              key={stage.number}
              className={`py-5 sm:py-7 ${index > 0 ? 'lg:pl-7' : ''} lg:pr-7 md:px-4 md:first:pl-0`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display text-3xl font-extrabold text-[#edbd69]">
                  {stage.number}
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#b5ac9e]">
                  {stage.timing}
                </span>
              </div>
              <h3 className="mt-2.5 text-lg font-extrabold tracking-[-0.015em] text-white sm:mt-3">
                {stage.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#b5ac9e] sm:mt-2">
                {stage.description}
              </p>
            </li>
          ))}
        </ol>

        {/* Part 2: Cinematic Rio & Sudeste Coverage Command */}
        <div id="cobertura" className="mt-14 scroll-mt-20 sm:mt-24 sm:scroll-mt-[88px]">
          <div className="flex flex-col gap-4 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-lg">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-[2px] w-8 bg-[#edbd69]" />
                <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#edbd69] uppercase">
                  Cobertura
                </p>
              </div>
              <h3 className="font-display mt-2.5 text-[2rem] leading-[1.04] font-extrabold tracking-[0.01em] text-white uppercase sm:mt-3 sm:text-[2.65rem]">
                Todo o Estado do Rio de Janeiro e Sudeste
              </h3>
            </div>

            <div
              role="group"
              aria-label="Regiões de cobertura operacional"
              className="flex flex-wrap items-center gap-2"
            >
              {COVERAGE_REGIONS.map((region) => {
                const isActive = region.id === activeRegion.id;
                return (
                  <button
                    key={region.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedRegionId(region.id)}
                    className={`min-h-[40px] shrink-0 rounded-full border px-3.5 py-2 text-xs font-bold tracking-[0.01em] whitespace-nowrap transition-colors sm:rounded-sm sm:px-3 ${
                      isActive
                        ? 'border-[#edbd69] bg-[#edbd69] text-[#171613]'
                        : 'border-white/[0.12] bg-[#2b2822] text-[#dfd7ca] hover:border-[#edbd69]/60 hover:text-white'
                    }`}
                  >
                    {region.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:mt-8 sm:gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* Editorial Aerial Rio Corridors Visual Frame */}
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.12] bg-[#171613] lg:col-span-7">
              <SafeImage
                src={MEDIA_ASSETS.rioCorridors}
                alt="Vista aérea noturna dos corredores expressos e pontes do Rio de Janeiro monitorados pela Caveira Pronta Resposta"
                fallbackTitle="Corredores Rodoviários Rio de Janeiro e Sudeste"
                className="h-[270px] w-full object-cover sm:h-[380px] lg:h-full lg:min-h-[410px]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#171613] via-[#171613]/72 to-[#171613]/15 sm:via-[#171613]/45"
              />

              {/* Clean bottom architectural caption strip overlaid on the aerial photo */}
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-7">
                <div className="flex flex-wrap items-end justify-between gap-3 border-t border-white/15 pt-3.5 sm:gap-4 sm:pt-4">
                  <div>
                    <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#edbd69] uppercase sm:text-[11px]">
                      Base principal · Rio de Janeiro · RJ
                    </p>
                    <p className="mt-1 text-base font-bold text-white sm:text-lg">
                      {activeRegion.name}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-[10px] text-[#dfd7ca] uppercase sm:text-[11px] sm:text-[#b5ac9e]">
                      Tempo médio estimado
                    </p>
                    <p className="font-display text-2xl font-extrabold tabular-nums text-[#edbd69] sm:text-3xl">
                      {activeRegion.sla}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Crisp Region Operational Telemetry Panel */}
            <div
              data-testid="coverage-region-panel"
              className="flex flex-col justify-between rounded-2xl border border-white/[0.1] bg-[#171613] p-5 sm:p-8 lg:col-span-5"
            >
              <div>
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.09] pb-4">
                  <div className="flex items-center gap-2 text-[#edbd69]">
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-mono text-xs font-bold tracking-[0.1em] uppercase">
                      Zona ativa 24h
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-white">
                    SLA: {activeRegion.sla}
                  </span>
                </div>

                <h4 className="mt-5 text-2xl font-extrabold tracking-[-0.02em] text-white">
                  {activeRegion.name}
                </h4>
                <p className="mt-3 text-sm leading-relaxed text-[#b5ac9e]">
                  {activeRegion.highlights}
                </p>

                <div className="mt-6 space-y-5 border-t border-white/[0.09] pt-5">
                  <div>
                    <p className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#b5ac9e] uppercase">
                      Corredores prioritários
                    </p>
                    <ul className="mt-2.5 space-y-1.5">
                      {activeRegion.corridors.map((corridor) => (
                        <li
                          key={corridor}
                          className="flex items-center gap-2.5 text-sm font-semibold text-white"
                        >
                          <span aria-hidden="true" className="h-[2px] w-3 bg-[#edbd69]" />
                          <span>{corridor}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border-t border-white/[0.09] pt-4">
                    <p className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#b5ac9e] uppercase">
                      Recursos alocados em prontidão
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#dfd7ca]">
                      {activeRegion.assets}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onRequestRegionQuote(activeRegion.name, activeRegion.corridors)}
                className="mt-7 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-[#edbd69] px-5 py-3 text-sm font-bold text-[#171613] transition-colors hover:bg-[#e4ac52]"
              >
                Consultar SLA para {activeRegion.shortLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
