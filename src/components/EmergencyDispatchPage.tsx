import { WhatsAppIcon } from './WhatsAppIcon';
import { useState, type FormEvent, type MouseEvent } from 'react';
import { ArrowLeft, ArrowRight, PhoneCall, ShieldCheck } from 'lucide-react';
import { EmergencyFields } from './EmergencyFields';
import { BRAND_INFO } from '../data/siteData';
import { buildWhatsAppUrl } from '../utils/diagnostic';
import {
  buildEmergencyDispatchMessage,
  formatBrPhone,
  generateProtocolCode,
  validateEmergencyDispatch,
  type EmergencyDispatchErrors,
  type EmergencyDispatchValues,
} from '../utils/validation';

interface EmergencyDispatchPageProps {
  onNavigate: (path: string, hash?: string) => void;
}

export function EmergencyDispatchPage({ onNavigate }: EmergencyDispatchPageProps) {
  const [values, setValues] = useState<EmergencyDispatchValues>({
    incidentType: 'roubo-carga',
    location: '',
    phone: '',
    plateOrRef: '',
  });
  const [errors, setErrors] = useState<EmergencyDispatchErrors>({});
  const [dispatched, setDispatched] = useState<{ protocol: string; message: string } | null>(null);

  const handleBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate('/', '#inicio');
  };

  const handleChange = (field: keyof EmergencyDispatchValues, rawValue: string) => {
    const next = field === 'phone' ? formatBrPhone(rawValue) : rawValue;
    setValues((prev) => ({ ...prev, [field]: next }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateEmergencyDispatch(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      document.getElementById('emg-' + Object.keys(validationErrors)[0])?.focus();
      return;
    }

    const protocol = generateProtocolCode();
    const message = buildEmergencyDispatchMessage(protocol, values);
    setErrors({});
    setDispatched({ protocol, message });
  };

  return (
    <section className="dispatch-page bg-[#171613] py-7 text-white sm:py-10">
      <div className="mx-auto max-w-2xl px-4 sm:px-8">
        <a
          href="/"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#b5ac9e] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para a página inicial
        </a>

        <div className="contact-form-card dispatch-card">
          <div className="dispatch-heading">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold">
                  Acionamento urgente 24h
                </h1>
                <p className="mt-2 max-w-xl text-sm text-[#b5ac9e]">
                  Despacho imediato da central 24h com veículos pretos descaracterizados (Corolla e Azera, sem adesivos ou giroscópios) e apoio aéreo com drones.
                </p>
              </div>

              <a
                href={`tel:+${BRAND_INFO.phoneE164}`}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-sm bg-[#edbd69] px-5 py-2.5 font-mono text-sm font-bold tabular-nums text-[#171613] whitespace-nowrap transition-colors hover:bg-[#e4ac52]"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                {BRAND_INFO.phoneDisplay}
              </a>
            </div>
          </div>

          <div className="form-card-body">
            {dispatched ? (
              <div data-testid="emergency-page-confirmation">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-red-50 text-[#DC2626]">
                    <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-mono text-xs font-bold text-[#DC2626]">
                      Protocolo prioritário {dispatched.protocol}
                    </p>
                    <h2 className="text-xl font-extrabold text-[#171613]">
                      Envie este alerta agora para a central
                    </h2>
                  </div>
                </div>

                <pre className="mt-5 whitespace-pre-wrap rounded-sm border border-[#eae3d8] bg-[#f4f0e9] p-4 font-mono text-xs leading-relaxed text-[#39352d]">
                  {dispatched.message}
                </pre>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <a
                    href={buildWhatsAppUrl(dispatched.message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-sm bg-[#DC2626] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#B91C1C]"
                  >
                    <WhatsAppIcon className="h-[18px] w-[18px]" />
                    Abrir alerta no WhatsApp
                  </a>
                  <a
                    href={`tel:+${BRAND_INFO.phoneE164}`}
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-sm border border-[#dfd7ca] bg-[#f4f0e9] px-6 py-3 text-sm font-bold text-[#171613] hover:border-[#171613]"
                  >
                    <PhoneCall className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                    Ligar {BRAND_INFO.phoneDisplay}
                  </a>
                </div>
                <button type="button" onClick={() => setDispatched(null)} className="mt-5 text-sm font-semibold text-[#4c473e] underline underline-offset-4">Editar ocorrência</button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate aria-label="Triagem rápida de acionamento 24 horas" className="compact-form">
                <EmergencyFields prefix="emg" values={values} errors={errors} onChange={handleChange} />
                <div className="compact-form-footer">
                  <p>Confirme o envio no WhatsApp.</p>
                  <button type="submit" className="form-submit urgent-submit">Preparar alerta <ArrowRight size={16} aria-hidden="true" /></button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
