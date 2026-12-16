import { WhatsAppIcon } from './WhatsAppIcon';
import type { MouseEvent } from 'react';
import { Compass, Home, Shield } from 'lucide-react';
import { BRAND_INFO, MEDIA_ASSETS, SERVICES } from '../data/siteData';
import { buildWhatsAppUrl } from '../utils/diagnostic';
import { getServicePath } from '../utils/router';

interface FooterProps {
  onNavigate: (path: string, hash?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const quickWhatsApp = buildWhatsAppUrl(
    'Olá, equipe Caveira Pronta Resposta! Vim pelo site e preciso de atendimento.'
  );

  const handleLink = (event: MouseEvent<HTMLAnchorElement>, path: string, hash?: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(path, hash);
  };

  return (
    <>
      <footer className="border-t border-white/[0.08] bg-[#171613] pt-14 pb-10 text-sm text-[#b5ac9e] md:pt-16 md:pb-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-4">
              <a
                href="/"
                onClick={(e) => handleLink(e, '/', '#inicio')}
                aria-label="Caveira Pronta Resposta — Voltar ao início"
                className="inline-block"
              >
                <img
                  src={MEDIA_ASSETS.logo}
                  alt="Caveira Pronta Resposta — Consultoria em Segurança Pessoal e Empresarial"
                  className="h-14 w-auto object-contain sm:h-16"
                />
              </a>
              <div className="mt-3">
                <span className="inline-block rounded border border-[#edbd69]/50 bg-[#edbd69]/12 px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.05em] text-[#f3cc88] uppercase">
                  Consultoria em Segurança Pessoal e Empresarial
                </span>
              </div>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#b5ac9e]">
                Consultoria em segurança pessoal e empresarial, escolta velada com Corolla e Azera
                pretos descaracterizados (sem adesivos ou giroscópios), transporte blindado de
                executivos, famosos e turistas em todo o RJ, buscas com drones e auditoria interna.
              </p>
              <p className="mt-4 text-xs text-[#6b6357]">{BRAND_INFO.coverageSummary}</p>
            </div>

            <div className="md:col-span-5">
              <h2 className="font-mono text-xs font-bold tracking-[0.12em] text-white uppercase">
                Soluções e Consultorias
              </h2>
              <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] leading-snug sm:grid-cols-2">
                {SERVICES.map((service) => (
                  <li key={service.id}>
                    <a
                      href={getServicePath(service.id)}
                      onClick={(e) => handleLink(e, getServicePath(service.id))}
                      className="text-[#b5ac9e] transition-colors hover:text-[#edbd69]"
                    >
                      {service.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-8 md:col-span-3">
              <div>
                <h2 className="font-mono text-xs font-bold tracking-[0.12em] text-white uppercase">
                  Contato direto 24h
                </h2>
                <ul className="mt-4 space-y-2 text-sm">
                  <li>
                    <a
                      href={`tel:+${BRAND_INFO.phoneE164}`}
                      className="font-mono font-bold tabular-nums text-white transition-colors hover:text-[#edbd69]"
                    >
                      {BRAND_INFO.phoneDisplay}
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${BRAND_INFO.email}`}
                      className="break-all text-[#b5ac9e] transition-colors hover:text-white"
                    >
                      {BRAND_INFO.email}
                    </a>
                  </li>
                  <li className="text-[#b5ac9e]">Base: {BRAND_INFO.headquarters}</li>
                  <li className="text-xs text-[#6b6357]">Central própria: 24h · 7 dias/semana</li>
                </ul>
              </div>

              <div>
                <h2 className="font-mono text-xs font-bold tracking-[0.12em] text-white uppercase">
                  Institucional
                </h2>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs">
                  <li>
                    <a
                      href="/#escolta-3d"
                      onClick={(e) => handleLink(e, '/', '#escolta-3d')}
                      className="text-[#b5ac9e] transition-colors hover:text-[#edbd69]"
                    >
                      Escolta 3D
                    </a>
                  </li>
                  <li>
                    <a
                      href="/#cobertura"
                      onClick={(e) => handleLink(e, '/', '#cobertura')}
                      className="text-[#b5ac9e] transition-colors hover:text-[#edbd69]"
                    >
                      Cobertura RJ
                    </a>
                  </li>
                  <li>
                    <a
                      href="/#duvidas"
                      onClick={(e) => handleLink(e, '/', '#duvidas')}
                      className="text-[#b5ac9e] transition-colors hover:text-[#edbd69]"
                    >
                      Dúvidas
                    </a>
                  </li>
                  <li>
                    <a
                      href="/acionamento-24h"
                      onClick={(e) => handleLink(e, '/acionamento-24h')}
                      className="text-[#b5ac9e] transition-colors hover:text-[#edbd69]"
                    >
                      Acionamento 24h
                    </a>
                  </li>
                  <li>
                    <a
                      href="/privacidade"
                      onClick={(e) => handleLink(e, '/privacidade')}
                      className="text-[#b5ac9e] transition-colors hover:text-[#edbd69]"
                    >
                      Sigilo e LGPD
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.08] pt-6 text-xs text-[#6b6357] sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {new Date().getFullYear()} {BRAND_INFO.name}. Todos os direitos reservados.
            </p>
            <p className="font-mono">
              {BRAND_INFO.domainDisplay} · {BRAND_INFO.phoneDisplay}
            </p>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Navegação rápida mobile"
        className="footer-shortcuts"
      >
        <a
          href="/"
          onClick={(e) => handleLink(e, '/', '#inicio')}
          className="flex h-full flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-semibold text-[#cdc4b7] transition-colors active:bg-white/[0.08] active:text-white"
        >
          <Home className="h-[17px] w-[17px]" aria-hidden="true" />
          <span>Início</span>
        </a>

        <a
          href="/#servicos"
          onClick={(e) => handleLink(e, '/', '#servicos')}
          className="flex h-full flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-semibold text-[#cdc4b7] transition-colors active:bg-white/[0.08] active:text-white"
        >
          <Compass className="h-[17px] w-[17px]" aria-hidden="true" />
          <span>Soluções</span>
        </a>

        <a
          href="/#escolta-3d"
          onClick={(e) => handleLink(e, '/', '#escolta-3d')}
          className="flex h-full flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-semibold text-[#cdc4b7] transition-colors active:bg-white/[0.12]"
        >
          <Shield className="h-[17px] w-[17px] text-[#edbd69]" aria-hidden="true" />
          <span>3D</span>
        </a>

        <a
          href={quickWhatsApp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar com a Caveira Pronta Resposta no WhatsApp"
          className="inline-flex h-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#f7c467] px-2 text-xs font-extrabold tracking-[0.01em] text-[#171613] shadow-sm active:bg-[#e4ac52]"
        >
          <WhatsAppIcon className="h-[18px] w-[18px]" />
          <span>WhatsApp</span>
        </a>
      </nav>

      <a
        href={quickWhatsApp}
        target="_blank"
        rel="noopener noreferrer"
        title="WhatsApp 24h — Caveira Pronta Resposta"
        aria-label="Falar com a Caveira Pronta Resposta no WhatsApp 24h"
        className="fixed right-5 bottom-5 z-30 hidden h-12 w-12 items-center justify-center rounded-full bg-[#f7c467] text-[#171613] shadow-xl shadow-black/50 transition-transform duration-150 hover:scale-105 hover:bg-[#e4ac52] md:inline-flex"
      >
        <WhatsAppIcon className="h-6 w-6" />
      </a>
    </>
  );
}
