import { WhatsAppIcon } from './WhatsAppIcon';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { ChevronRight, Menu, PhoneCall, ShieldAlert, X } from 'lucide-react';
import { BRAND_INFO, MEDIA_ASSETS } from '../data/siteData';
import { buildWhatsAppUrl } from '../utils/diagnostic';
import type { AppRoute } from '../utils/router';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (path: string, hash?: string) => void;
}

const NAV_LINKS = [
  { label: 'Soluções', path: '/', hash: '#servicos' },
  { label: 'Consultorias', path: '/', hash: '#consultorias' },
  { label: 'Escolta 3D', path: '/', hash: '#escolta-3d' },
  { label: 'Operação', path: '/', hash: '#operacao' },
  { label: 'Cobertura', path: '/', hash: '#cobertura' },
  { label: 'Contato', path: '/', hash: '#contato' },
];

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const [scrolled, setScrolled] = useState(() => window.scrollY > 32);
  useEffect(() => {
    const track = () => setScrolled(window.scrollY > 32);
    track();
    window.addEventListener('scroll', track, { passive: true });
    return () => window.removeEventListener('scroll', track);
  }, []);

  const toggleRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    const content = [document.getElementById('conteudo'), document.getElementById('rodape')];
    content.forEach((element) => { if (element) element.inert = true; });
    document.body.style.overflow = 'hidden';
    const wide = window.matchMedia('(min-width: 64rem)');
    const close = () => setMobileOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        toggleRef.current?.focus();
      }
    };
    wide.addEventListener('change', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', close);
    return () => {
      document.body.style.overflow = previousOverflow;
      content.forEach((element) => { if (element) element.inert = false; });
      wide.removeEventListener('change', close);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', close);
    };
  }, [mobileOpen]);

  const handleLinkClick = (
    event: MouseEvent<HTMLAnchorElement>,
    path: string,
    hash?: string
  ) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setMobileOpen(false);
    onNavigate(path, hash);
  };

  const isEmergencyRoute = currentRoute.page === 'emergency';

  return (
    <>
      <header className={`site-header ${currentRoute.page === 'home' ? 'on-home' : ''} ${scrolled || mobileOpen ? 'is-solid' : ''}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-[74px] sm:gap-4 sm:px-8">
          {/* Zone 1: Brand Emblem */}
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/', '#inicio')}
            aria-label="Caveira Pronta Resposta — Página inicial"
            className="flex shrink-0 items-center transition-opacity hover:opacity-90"
          >
            <img
              src={MEDIA_ASSETS.logo}
              alt="Caveira Pronta Resposta — Consultoria em Segurança Pessoal e Empresarial"
              width="460" height="167" className="h-11 w-auto object-contain sm:h-[3.2rem]"
            />
          </a>

          {/* Zone 2: Minimal Desktop Navigation */}
          <nav aria-label="Navegação principal" className="hidden items-center gap-8 lg:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.hash}
                href={`${link.path}${link.hash}`}
                onClick={(e) => handleLinkClick(e, link.path, link.hash)}
                className="text-sm font-semibold text-[#cdc4b7] whitespace-nowrap transition-colors hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Mobile Emergency Pill + Refined Menu Trigger / Desktop CTA */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Compact Mobile 24h Trigger */}
            <a
              href="/acionamento-24h"
              onClick={(e) => handleLinkClick(e, '/acionamento-24h')}
              aria-label="Acionamento emergencial 24 horas"
              className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold tracking-[0.03em] whitespace-nowrap transition-colors sm:hidden ${
                isEmergencyRoute
                  ? 'border-[#DC2626] bg-[#DC2626] text-white'
                  : 'border-[#edbd69]/45 bg-[#edbd69]/12 text-[#edbd69] active:bg-[#edbd69] active:text-[#171613]'
              }`}
            >
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Plantão 24h</span>
            </a>

            {/* Desktop High-Contrast CTA */}
            <a
              href="/acionamento-24h"
              onClick={(e) => handleLinkClick(e, '/acionamento-24h')}
              className={`hidden min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-[13px] font-bold tracking-[0.02em] whitespace-nowrap transition-all sm:inline-flex ${
                isEmergencyRoute
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#edbd69] text-[#171613] hover:bg-[#e4ac52]'
              }`}
            >
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              Acionamento 24h
            </a>

            {/* Mobile Sleek Circular Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              ref={toggleRef}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors lg:hidden ${
                mobileOpen
                  ? 'border-[#edbd69] bg-[#edbd69] text-[#171613]'
                  : 'border-white/[0.16] bg-white/[0.06] text-white hover:border-[#edbd69]/60'
              }`}
            >
              {mobileOpen ? (
                <X className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Full-Height Dark-Glass Executive Mobile Overlay */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="fixed inset-x-0 top-16 bottom-0 z-50 flex flex-col justify-between overflow-y-auto border-t border-white/[0.08] bg-[#171613]/98 px-5 pt-6 pb-8 backdrop-blur-2xl sm:top-[74px] lg:hidden"
        >
          <div>
            <div className="mb-3 inline-flex items-center rounded border border-[#edbd69]/50 bg-[#edbd69]/12 px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.06em] text-[#f3cc88] uppercase">
              Consultoria em Segurança Pessoal e Empresarial
            </div>
            <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#b5ac9e] uppercase">
              Navegação rápida
            </p>
            <nav aria-label="Menu mobile" className="mt-3 divide-y divide-white/[0.07]">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.hash}
                  href={`${link.path}${link.hash}`}
                  onClick={(e) => handleLinkClick(e, link.path, link.hash)}
                  className="group flex min-h-[58px] items-center justify-between py-2 transition-colors"
                >
                  <div className="flex items-baseline gap-3.5">
                    <span className="font-display text-[1.65rem] leading-none font-extrabold tracking-[0.02em] text-white uppercase group-hover:text-[#edbd69]">
                      {link.label}
                    </span>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 text-[#6b6357] transition-transform group-hover:translate-x-0.5 group-hover:text-[#edbd69]"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </nav>
          </div>

          <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
            <div className="rounded-xl border border-white/[0.09] bg-[#201e1a] p-4">
              <div className="flex items-center gap-2 text-[#edbd69]">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-mono text-[11px] font-semibold tracking-[0.12em] uppercase">
                  Central 24h · Rio de Janeiro
                </span>
              </div>
              <p className="mt-2 font-mono text-base font-bold tabular-nums text-white">
                {BRAND_INFO.phoneDisplay}
              </p>
              <p className="mt-0.5 text-xs text-[#b5ac9e]">{BRAND_INFO.email}</p>
            </div>

            <a href={buildWhatsAppUrl('Olá, gostaria de falar com a central Caveira Pronta Resposta.')}
              target="_blank" rel="noopener noreferrer"
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#f7c467] px-4 font-bold text-[#171613]">
              <WhatsAppIcon size={20} /> Conversar no WhatsApp
            </a>

            <a
              href="/#proposta"
              onClick={(e) => handleLinkClick(e, '/', '#proposta')}
              className="flex min-h-[48px] items-center justify-center rounded-full border border-white/[0.16] bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-white active:border-[#edbd69]"
            >
              Solicitar proposta comercial
            </a>
          </div>
        </div>
      )}
    </>
  );
}

