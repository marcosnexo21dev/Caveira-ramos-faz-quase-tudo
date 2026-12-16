import { WhatsAppIcon } from './WhatsAppIcon';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  Briefcase,
  CarFront,
  Compass,
  FileSearch,
  MapPin,
  Pause,
  Play,
  Radar,
  ShieldCheck,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../data/siteData';
import { buildWhatsAppUrl } from '../utils/diagnostic';

interface HeroSectionProps {
  onNavigate: (path: string, hash?: string) => void;
}

const HERO_VIDEO_SRC = '/VIDEOS/video-hero-escolta-16x9.mp4';
const HERO_VIDEO_POSTER = '/images/hero_video_poster.jpg';

const shortcuts: Array<{
  id: string;
  label: string;
  icon: typeof CarFront;
  path: string;
  hash?: string;
  highlight?: boolean;
}> = [
  {
    id: 'seguranca-pessoal-empresarial',
    label: 'Consultoria em Segurança Pessoal e Empresarial',
    icon: ShieldCheck,
    path: '/servicos/seguranca-pessoal-empresarial',
    highlight: true,
  },
  { id: 'escolta-preventiva', label: 'Escolta Corolla / Azera', icon: CarFront, path: '/servicos/escolta-preventiva' },
  { id: 'transporte-executivos-blindados', label: 'Executivos e Famosos (Blindados)', icon: Briefcase, path: '/servicos/transporte-executivos-blindados' },
  { id: 'transporte-turistas-rj', label: 'Turistas em Todo o RJ', icon: Compass, path: '/servicos/transporte-turistas-rj' },
  { id: 'buscas-varreduras-drones', label: 'Buscas com Drones', icon: Radar, path: '/servicos/buscas-varreduras-drones' },
  { id: 'auditoria-investigacao-interna', label: 'Auditoria e Investigação', icon: FileSearch, path: '/servicos/auditoria-investigacao-interna' },
];

export function HeroSection({ onNavigate }: HeroSectionProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const userPausedRef = useRef(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [playing, setPlaying] = useState(true);

  const tryPlayVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video || userPausedRef.current) return;
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    if (video.paused) {
      const promise = video.play();
      if (promise !== undefined) {
        promise
          .then(() => setPlaying(true))
          .catch(() => {
            if (video.paused) setPlaying(false);
          });
      }
    }
  }, []);

  const attachVideoRef = useCallback(
    (node: HTMLVideoElement | null) => {
      videoRef.current = node;
      if (!node) return;
      node.defaultMuted = true;
      node.muted = true;
      node.playsInline = true;
      node.setAttribute('muted', '');
      node.setAttribute('playsinline', '');
      node.setAttribute('webkit-playsinline', '');
      tryPlayVideo();
    },
    [tryPlayVideo]
  );

  useEffect(() => {
    tryPlayVideo();

    const onVisibility = () => {
      if (!document.hidden) tryPlayVideo();
    };
    const onFirstInteraction = () => {
      tryPlayVideo();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('touchstart', onFirstInteraction, { passive: true, once: true });
    window.addEventListener('pointerdown', onFirstInteraction, { passive: true, once: true });

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('touchstart', onFirstInteraction);
      window.removeEventListener('pointerdown', onFirstInteraction);
    };
  }, [tryPlayVideo]);

  const toggleVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPausedRef.current = false;
      tryPlayVideo();
    } else {
      userPausedRef.current = true;
      video.pause();
      setPlaying(false);
    }
  };

  const handleLink = (event: MouseEvent<HTMLAnchorElement>, path: string, hash?: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(path, hash);
  };

  return (
    <section id="inicio" aria-labelledby="hero-heading" className="intro">
      <div className="hero-stage">
        {videoFailed ? (
          <img
            className="hero-backdrop"
            src={MEDIA_ASSETS.heroEscortHighway}
            alt="Escolta velada com carros pretos descaracterizados no Rio de Janeiro"
            fetchPriority="high"
          />
        ) : (
          <video
            ref={attachVideoRef}
            className="hero-backdrop"
            src={HERO_VIDEO_SRC}
            poster={HERO_VIDEO_POSTER}
            autoPlay
            loop
            muted
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            preload="auto"
            aria-hidden="true"
            tabIndex={-1}
            onLoadedMetadata={tryPlayVideo}
            onCanPlay={tryPlayVideo}
            onPlaying={() => setPlaying(true)}
            onPause={() => {
              if (userPausedRef.current) setPlaying(false);
            }}
            onError={() => setVideoFailed(true)}
          />
        )}
        <div className="hero-shade" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <div className="hero-eyebrow-row">
              <a
                href="/servicos/seguranca-pessoal-empresarial"
                onClick={(e) => handleLink(e, '/servicos/seguranca-pessoal-empresarial')}
                className="hero-consultoria-badge"
              >
                <ShieldCheck size={15} aria-hidden="true" />
                <span>Consultoria em Segurança Pessoal e Empresarial</span>
              </a>
              <a className="hero-region" href="/#cobertura" onClick={(e) => handleLink(e, '/', '#cobertura')}>
                <MapPin size={14} aria-hidden="true" /> Todo o Estado do RJ e Sudeste · 24h
              </a>
            </div>
            <h1 id="hero-heading">
              <span>Consultoria em Segurança</span><br />
              Pessoal e Empresarial.
            </h1>
            <p className="hero-description">
              Consultoria especializada em segurança pessoal e empresarial, escoltas veladas em Corolla e
              Azera pretos descaracterizados (sem adesivos ou giroscópios), transporte blindado de
              executivos, famosos e turistas em todo o RJ, buscas com drones e auditoria interna.
            </p>
            <div className="intro-actions">
              <a href="/#proposta" className="intro-primary" onClick={(e) => handleLink(e, '/', '#proposta')}>
                Solicitar consultoria
              </a>
              <a
                className="intro-secondary"
                href={buildWhatsAppUrl(
                  'Olá, vim pelo site da Caveira e gostaria de atendimento de Consultoria em Segurança Pessoal e Empresarial, escolta descaracterizada ou transporte blindado.'
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={20} /> WhatsApp comercial
              </a>
            </div>
          </div>
        </div>
        {!videoFailed && (
          <button
            type="button"
            className="hero-motion"
            onClick={toggleVideo}
            aria-label={playing ? 'Pausar vídeo de fundo' : 'Reproduzir vídeo de fundo'}
            title={playing ? 'Pausar vídeo' : 'Reproduzir vídeo'}
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </button>
        )}
      </div>
      <nav className="hero-directory" aria-label="Atalhos para serviços">
        <div>
          {shortcuts.map(({ id, label, icon: Icon, path, hash, highlight }) => (
            <a
              key={id}
              href={hash ? `${path}${hash}` : path}
              className={highlight ? 'is-highlighted' : undefined}
              onClick={(e) => handleLink(e, path, hash)}
            >
              <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </div>
      </nav>
    </section>
  );
}
