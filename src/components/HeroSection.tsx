import { WhatsAppIcon } from './WhatsAppIcon';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { MapPin, Truck, CarFront, PackageCheck, Pause, Play } from 'lucide-react';
import { MEDIA_ASSETS } from '../data/siteData';
import { buildWhatsAppUrl } from '../utils/diagnostic';
import { getServicePath } from '../utils/router';

interface HeroSectionProps {
  onNavigate: (path: string, hash?: string) => void;
}

const shortcuts = [
  { id: 'escolta-preventiva', label: 'Escolta de cargas', icon: Truck },
  { id: 'recuperacao-veicular', label: 'Recuperação veicular', icon: CarFront },
  { id: 'preservacao-sinistro', label: 'Atendimento a sinistros', icon: PackageCheck },
];

export function HeroSection({ onNavigate }: HeroSectionProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [wantsMotion, setWantsMotion] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setWantsMotion(!preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (wantsMotion) {
      video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  }, [wantsMotion]);

  const toggleVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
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
          <img className="hero-backdrop" src={MEDIA_ASSETS.cargoEscort} alt="" fetchPriority="high" />
        ) : (
          <video ref={videoRef} className="hero-backdrop" src="/VIDEOS/video-hero-escolta-16x9.mp4"
            poster={MEDIA_ASSETS.cargoEscort} autoPlay={wantsMotion} loop muted playsInline disablePictureInPicture
            aria-hidden="true" tabIndex={-1} preload={wantsMotion ? 'metadata' : 'none'}
            onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setVideoFailed(true)} />
        )}
        <div className="hero-shade" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <a className="hero-region" href="/#cobertura" onClick={(e) => handleLink(e, '/', '#cobertura')}>
              <MapPin size={15} aria-hidden="true" /> Rio de Janeiro e Sudeste
            </a>
            <h1 id="hero-heading">Escolta de cargas.<br /><span>Pronta resposta.</span></h1>
            <p className="hero-description">Do agendamento da escolta ao atendimento de uma ocorrência, sua frota conta com uma central disponível 24 horas.</p>
            <div className="intro-actions">
              <a href="/#proposta" className="intro-primary" onClick={(e) => handleLink(e, '/', '#proposta')}>Solicitar proposta</a>
              <a className="intro-secondary" href={buildWhatsAppUrl('Olá, vim pelo site da Caveira e gostaria de conversar sobre proteção para minha operação.')} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={20} /> WhatsApp comercial
              </a>
            </div>
          </div>
        </div>
        {!videoFailed && (
          <button type="button" className="hero-motion" onClick={toggleVideo}
            aria-label={playing ? 'Pausar vídeo de fundo' : 'Reproduzir vídeo de fundo'}
            title={playing ? 'Pausar vídeo' : 'Reproduzir vídeo'}>
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </button>
        )}
      </div>
      <nav className="hero-directory" aria-label="Atalhos para serviços">
        <div>
          {shortcuts.map(({ id, label, icon: Icon }) => (
            <a key={id} href={getServicePath(id)} onClick={(e) => handleLink(e, getServicePath(id))}>
              <Icon size={22} strokeWidth={1.5} aria-hidden="true" />{label}
            </a>
          ))}
        </div>
      </nav>
    </section>
  );
}
