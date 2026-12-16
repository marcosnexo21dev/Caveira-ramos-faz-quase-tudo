import { WhatsAppIcon } from './WhatsAppIcon';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  FileText,
  Check,
  Copy,
  Mail,
  MapPin,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { EmergencyFields } from './EmergencyFields';
import { BRAND_INFO, QUICK_ROUTE_PRESETS, SERVICES } from '../data/siteData';
import { buildWhatsAppUrl } from '../utils/diagnostic';
import {
  buildEmergencyDispatchMessage,
  formatBrPhone,
  generateProtocolCode,
  loadRecentProtocol,
  removeRecentProtocol,
  saveRecentProtocol,
  URGENCY_LABELS,
  validateEmergencyDispatch,
  validateQuoteForm,
  type EmergencyDispatchErrors,
  type EmergencyDispatchValues,
  type QuoteFormErrors,
  type QuoteFormValues,
  type QuoteUrgency,
  type SavedProtocolRecord,
} from '../utils/validation';

interface ContactSectionProps {
  request: { serviceId?: string; notes?: string } | null;
}

type ConversionTab = 'quote' | 'urgent';

const URGENCY_OPTIONS: QuoteUrgency[] = [
  'contrato-sla',
  'escolta-agendada',
  'acionamento-avulso',
];

const CONTACT_INPUTS = [
  { key: 'fullName', label: 'Nome completo', type: 'text', autoComplete: 'name', placeholder: 'Seu nome' },
  { key: 'company', label: 'Empresa', type: 'text', autoComplete: 'organization', placeholder: 'Sua empresa' },
  { key: 'phone', label: 'Telefone / WhatsApp', type: 'tel', autoComplete: 'tel-national', placeholder: '(21) 99999-9999' },
  { key: 'email', label: 'E-mail', type: 'email', autoComplete: 'email', placeholder: 'nome@site.com' },
] as const;

export function ContactSection({
  request,
}: ContactSectionProps) {
  const [editingRecord, setEditingRecord] = useState<SavedProtocolRecord | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);
  const confirmationRef = useRef<HTMLHeadingElement>(null);
  const editFieldRef = useRef(false);
  const [activeTab, setActiveTab] = useState<ConversionTab>('quote');

  const [values, setValues] = useState<QuoteFormValues>({
    fullName: '',
    company: '',
    phone: '',
    email: '',
    serviceId: request?.serviceId ?? SERVICES[0].id,
    details: request?.notes ?? '',
    urgency: 'contrato-sla',
  });
  const [errors, setErrors] = useState<QuoteFormErrors>({});
  const [submitted, setSubmitted] = useState<SavedProtocolRecord | null>(null);
  const [recentSaved, setRecentSaved] = useState<SavedProtocolRecord | null>(() =>
    loadRecentProtocol()
  );

  const [urgentValues, setUrgentValues] = useState<EmergencyDispatchValues>({
    incidentType: 'roubo-carga',
    location: '',
    phone: '',
    plateOrRef: '',
  });
  const [urgentErrors, setUrgentErrors] = useState<EmergencyDispatchErrors>({});
  const [urgentSubmitted, setUrgentSubmitted] = useState<{
    protocol: string;
    message: string;
  } | null>(null);

  const [copiedField, setCopiedField] = useState<'phone' | 'email' | 'protocol' | null>(null);

  useLayoutEffect(() => {
    if (!request) return;
    setEditingRecord(null);
    setValues((previous) => ({
      ...previous,
      serviceId: request.serviceId ?? previous.serviceId,
      details: request.notes ?? previous.details,
    }));
    setSubmitted(null);
    setErrors({});
    setActiveTab('quote');
  }, [request]);

  useLayoutEffect(() => {
    if (activeTab !== 'quote') return;
    if (submitted) {
      confirmationRef.current?.focus({ preventScroll: true });
      document.getElementById('proposta')?.scrollIntoView({ behavior: 'instant', block: 'start' });
    } else if (editFieldRef.current) {
      editFieldRef.current = false;
      document.getElementById('quote-service')?.focus();
    }
  }, [submitted, activeTab]);

  const handleFieldChange = (field: keyof QuoteFormValues, rawValue: string) => {
    const nextValue = field === 'phone' ? formatBrPhone(rawValue) : rawValue;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleUrgentChange = (field: keyof EmergencyDispatchValues, rawValue: string) => {
    const nextValue = field === 'phone' ? formatBrPhone(rawValue) : rawValue;
    setUrgentValues((prev) => ({ ...prev, [field]: nextValue }));
    if (urgentErrors[field]) {
      setUrgentErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const [notice, setNotice] = useState('');

  const handleCopy = async (field: 'phone' | 'email' | 'protocol', text: string) => {
    try {
      setNotice('');
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setNotice('O navegador bloqueou a cópia. Selecione o texto para copiá-lo.');
      setCopiedField(null);
    }
  };

  const handleQuoteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice('');
    const validationErrors = validateQuoteForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      const firstField = Object.keys(validationErrors)[0];
      document.getElementById(firstField === 'serviceId' ? 'quote-service' : 'quote-' + firstField)?.focus();
      return;
    }

    const selectedService = SERVICES.find((service) => service.id === values.serviceId);
    const serviceTitle = selectedService?.title ?? 'Pronta Resposta Tática 24h';
    const urgencyLabel = URGENCY_LABELS[values.urgency ?? 'contrato-sla'];
    const protocol = editingRecord?.protocol ?? generateProtocolCode();
    const summaryMessage = [
      `Protocolo ${protocol} — Solicitação Comercial Caveira Pronta Resposta`,
      `Modalidade: ${urgencyLabel}`,
      `Serviço: ${serviceTitle}`,
      `Nome: ${values.fullName.trim()}`,
      `Empresa: ${values.company.trim()}`,
      `Telefone: ${values.phone.trim()}`,
      ...(values.email.trim() ? [`E-mail: ${values.email.trim()}`] : []),
      `Detalhes: ${values.details.trim()}`,
    ].join('\n');

    const record: SavedProtocolRecord = {
      protocol,
      clientName: values.fullName.trim(),
      serviceTitle,
      createdAtIso: editingRecord?.createdAtIso ?? new Date().toISOString(),
      formValues: { ...values },
      summaryMessage,
    };

    if (saveRecentProtocol(record)) setRecentSaved(record);
    setEditingRecord(null);
    setErrors({});
    setSubmitted(record);
  };

  const handleUrgentSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateEmergencyDispatch(urgentValues);
    if (Object.keys(validationErrors).length > 0) {
      setUrgentErrors(validationErrors);
      document.getElementById('urgent-' + Object.keys(validationErrors)[0])?.focus();
      return;
    }

    const protocol = generateProtocolCode();
    const message = buildEmergencyDispatchMessage(protocol, urgentValues);
    setUrgentErrors({});
    setUrgentSubmitted({ protocol, message });
  };

  const discardSaved = () => {
    if (!recentSaved) return;
    if (removeRecentProtocol(recentSaved.protocol)) {
      setRecentSaved(loadRecentProtocol());
      setNotice('Cópia local removida.');
    } else {
      setNotice('O navegador impediu a remoção da cópia local.');
    }
  };

  const handleNewRequest = () => {
    editFieldRef.current = true;
    setEditingRecord(null);
    setSubmitted(null);
    setValues({
      fullName: '',
      company: '',
      phone: '',
      email: '',
      serviceId: SERVICES[0].id,
      details: '',
      urgency: 'contrato-sla',
    });
    setErrors({});
  };

  const directWhatsAppUrl = buildWhatsAppUrl(
    'Olá, equipe Caveira Pronta Resposta! Gostaria de falar com a central comercial.'
  );

  return (
    <section
      id="contato"
      className="scroll-mt-16 border-t border-white/[0.08] bg-[#171613] py-10 text-white sm:scroll-mt-[74px] sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <h2 className="contact-heading">Fale com a central</h2>
            <p className="contact-intro">Solicite proposta de <strong>consultoria em segurança pessoal e empresarial</strong>, escolta descaracterizada (Corolla e Azera preto), transporte blindado de executivos, famosos e turistas no RJ, buscas com drones, auditoria interna ou consultoria especializada — ou acione o plantão 24h.</p>
            <div className="contact-methods">
              {([
                { field: 'phone', icon: PhoneCall, label: 'Telefone do plantão', value: BRAND_INFO.phoneDisplay, href: 'tel:+' + BRAND_INFO.phoneE164 },
                { field: 'email', icon: Mail, label: 'E-mail comercial', value: BRAND_INFO.email, href: 'mailto:' + BRAND_INFO.email },
              ] as const).map(({ field, icon: Icon, label, value, href }) => (
                <div className="contact-method" key={field}>
                  <span className="channel-icon"><Icon size={19} aria-hidden="true" /></span>
                  <div><p className="channel-label">{label}</p><a className="channel-value" href={href}>{value}</a></div>
                  <button type="button" className="channel-copy" onClick={() => handleCopy(field, value)}
                    aria-label={field === 'phone' ? 'Copiar número de telefone' : 'Copiar e-mail comercial'}>
                    {copiedField === field ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
                  </button>
                </div>
              ))}
              <div className="contact-method">
                <span className="channel-icon"><MapPin size={19} aria-hidden="true" /></span>
                <div><p className="channel-label">Base operacional</p><p className="channel-value">{BRAND_INFO.headquarters}</p></div>
              </div>
            </div>
            <p role="status" className="mt-2 text-sm text-[#ffdb93]">{submitted ? '' : notice || (copiedField ? 'Texto copiado.' : '')}</p>
            <a href={directWhatsAppUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-lg bg-[#f7c467] px-5 font-bold text-[#171613] hover:bg-[#ffdaa0]">
              <WhatsAppIcon size={20} /> Conversar no WhatsApp
            </a>
            {recentSaved && !submitted && (
              <div className="mt-5 rounded-lg border border-[#5e574c] p-4 text-sm">
                <p>Última proposta neste navegador</p>
                <p className="mt-1 break-all font-mono text-[#f7c467]">{recentSaved.protocol}</p>
                <div className="mt-1 flex flex-wrap gap-x-5">
                  <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => {
                    setActiveTab('quote');
                    setSubmitted(recentSaved);
                    document.getElementById('proposta')?.scrollIntoView({ behavior: 'instant' });
                  }}>Reabrir</button>
                  <button type="button" className="min-h-11 text-[#dfd7ca] underline underline-offset-4" onClick={discardSaved}>Apagar cópia local</button>
                </div>
              </div>
            )}
          </div>
          <div id="proposta" tabIndex={-1} className="lg:col-span-7">
            <div className="contact-form-card">
              <div role="group" aria-label="Tipo de atendimento" className="proposal-mode">
                <button type="button" aria-pressed={activeTab === 'quote'} onClick={() => setActiveTab('quote')}><FileText size={16} aria-hidden="true" /> Proposta comercial</button>
                <button type="button" aria-pressed={activeTab === 'urgent'} onClick={() => setActiveTab('urgent')}>
                  <PhoneCall size={15} aria-hidden="true" /> Urgente 24h
                </button>
              </div>
              <div className="form-card-body">
                {activeTab === 'quote' ? (
                  submitted ? (
                    <div data-testid="quote-confirmation" className="py-2">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-amber-50 text-amber-700">
                          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-mono text-xs font-bold text-[#73501f]">
                            Protocolo {submitted.protocol}
                          </p>
                          <h4 ref={confirmationRef} tabIndex={-1} className="text-xl font-extrabold tracking-tight text-[#171613] sm:text-2xl">
                            Proposta pronta para envio
                          </h4>
                        </div>
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-[#5e574c]">Confira os dados e confirme o envio da mensagem no WhatsApp ou no e-mail.</p>
                      <p role="status" className="mt-1 text-sm text-[#73501f]">{notice}</p>
                      <details className="proposal-review" open>
                        <summary>Mensagem da proposta</summary>
                        <pre>{submitted.summaryMessage}</pre>
                      </details>

                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                        <a
                          href={buildWhatsAppUrl(submitted.summaryMessage)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm bg-[#edbd69] px-5 py-2.5 text-sm font-bold text-[#171613] whitespace-nowrap transition-colors hover:bg-[#e4ac52]"
                        >
                          <WhatsAppIcon className="h-[18px] w-[18px]" />
                          Abrir no WhatsApp
                        </a>

                        <button
                          type="button"
                          onClick={() => handleCopy('protocol', submitted.summaryMessage)}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-[#dfd7ca] bg-[#f4f0e9] px-4 py-2.5 text-sm font-bold text-[#171613] whitespace-nowrap transition-colors hover:border-[#171613]"
                        >
                          {copiedField === 'protocol' ? (
                            <>
                              <Check className="h-4 w-4 text-amber-700" aria-hidden="true" />
                              Resumo copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4 text-[#5e574c]" aria-hidden="true" />
                              Copiar resumo
                            </>
                          )}
                        </button>

                        <a
                          href={`mailto:${BRAND_INFO.email}?subject=${encodeURIComponent(
                            `Proposta ${submitted.protocol} - ${submitted.serviceTitle}`
                          )}&body=${encodeURIComponent(submitted.summaryMessage)}`}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-[#dfd7ca] bg-[#f4f0e9] px-4 py-2.5 text-sm font-bold text-[#171613] whitespace-nowrap transition-colors hover:border-[#171613]"
                        >
                          <Mail className="h-4 w-4 text-[#73501f]" aria-hidden="true" />
                          Abrir no e-mail
                        </a>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center gap-x-5 border-t border-[#dfd7ca] pt-3">
                        {submitted.formValues && (
                          <button type="button" className="min-h-11 text-sm font-bold text-[#73501f] underline underline-offset-4"
                            onClick={() => {
                              if (!submitted.formValues) return;
                              editFieldRef.current = true;
                              setValues({ ...submitted.formValues });
                              setEditingRecord(submitted);
                              setErrors({});
                              setSubmitted(null);
                            }}>
                            Editar proposta
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleNewRequest}
                          className="text-sm font-bold text-[#5e574c] transition-colors hover:text-[#171613]"
                        >
                          Fazer nova solicitação
                        </button>
                        {recentSaved?.protocol === submitted.protocol && (
                          <button type="button" onClick={discardSaved} className="min-h-11 text-sm font-semibold text-[#5e574c] underline underline-offset-4">Apagar cópia local</button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleQuoteSubmit} noValidate aria-label="Formulário de solicitação de proposta" className="compact-form">
                      <div className="quote-options">
                        <div className="form-field">
                          <label htmlFor="quote-service">Serviço desejado</label>
                          <select id="quote-service" name="serviceId" value={values.serviceId} required
                            aria-invalid={Boolean(errors.serviceId)} aria-describedby={errors.serviceId ? 'error-service' : undefined}
                            onChange={e => handleFieldChange('serviceId', e.target.value)}>
                            {SERVICES.map(service => <option key={service.id} value={service.id}>{service.title}</option>)}
                          </select>
                          {errors.serviceId && <p id="error-service" role="alert">{errors.serviceId}</p>}
                        </div>
                        <div className="form-field quote-modality">
                          <label htmlFor="quote-modality">Modalidade</label>
                          <select id="quote-modality" name="urgency" value={values.urgency ?? 'contrato-sla'}
                            onChange={e => handleFieldChange('urgency', e.target.value)}>
                            {URGENCY_OPTIONS.map(option => <option key={option} value={option}>{URGENCY_LABELS[option]}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="compact-fields">
                        {CONTACT_INPUTS.map(({ key, label, type, autoComplete, placeholder }) => (
                          <div className="form-field" key={key}>
                            <label htmlFor={'quote-' + key}>{label}{key === 'email' && <span> (opcional)</span>}</label>
                            <input id={'quote-' + key} name={key} type={type} autoComplete={autoComplete}
                              value={values[key]} placeholder={placeholder} required={key !== 'email'}
                              onChange={e => handleFieldChange(key, e.target.value)} aria-invalid={Boolean(errors[key])}
                              aria-describedby={errors[key] ? 'error-' + key : undefined} />
                            {errors[key] && <p id={'error-' + key} role="alert">{errors[key]}</p>}
                          </div>
                        ))}
                      </div>
                      <div className="form-field">
                        <div className="field-label-row">
                          <label htmlFor="quote-details">Rota ou necessidade</label>
                          <button type="button" onClick={() => handleFieldChange('details', QUICK_ROUTE_PRESETS[0])}>Usar exemplo</button>
                        </div>
                        <textarea id="quote-details" name="details" rows={2} required
                          value={values.details} onChange={e => handleFieldChange('details', e.target.value)}
                          aria-invalid={Boolean(errors.details)} aria-describedby={errors.details ? 'error-details' : undefined}
                          placeholder="Rota, agenda VIP/turística no RJ, escopo de consultoria, auditoria ou operação" />
                        {errors.details && <p id="error-details" role="alert">{errors.details}</p>}
                      </div>
                      <div className="compact-form-footer">
                        <p>Revise a proposta antes do envio.<br />
                          <a href="/privacidade" target="_blank" rel="noopener noreferrer">Política de privacidade</a>
                        </p>
                        <button className="form-submit" type="submit">Preparar proposta <ArrowRight size={16} aria-hidden="true" /></button>
                      </div>
                    </form>
                  )
                ) : urgentSubmitted ? (
                  <div data-testid="urgent-confirmation" className="py-2">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-red-50 text-[#DC2626]">
                        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-mono text-xs font-bold text-[#DC2626]">
                          Alerta {urgentSubmitted.protocol}
                        </p>
                        <h4 className="text-xl font-extrabold text-[#171613]">
                          Despacho prioritário pronto para envio
                        </h4>
                      </div>
                    </div>

                    <pre className="mt-4 whitespace-pre-wrap rounded-sm border border-[#eae3d8] bg-[#f4f0e9] p-4 font-mono text-xs leading-relaxed text-[#39352d]">
                      {urgentSubmitted.message}
                    </pre>

                    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                      <a
                        href={buildWhatsAppUrl(urgentSubmitted.message)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm bg-[#DC2626] px-5 py-2.5 text-sm font-bold text-white whitespace-nowrap transition-colors hover:bg-[#B91C1C]"
                      >
                        <WhatsAppIcon className="h-[18px] w-[18px]" />
                        Abrir alerta no WhatsApp
                      </a>

                      <a
                        href={`tel:+${BRAND_INFO.phoneE164}`}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-[#dfd7ca] bg-[#f4f0e9] px-5 py-2.5 text-sm font-bold text-[#171613] whitespace-nowrap transition-colors hover:border-[#171613]"
                      >
                        <PhoneCall className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                        Ligar {BRAND_INFO.phoneDisplay}
                      </a>
                    </div>
                    <button type="button" onClick={() => setUrgentSubmitted(null)}
                      className="mt-5 text-sm font-semibold text-[#4c473e] underline underline-offset-4">
                      Editar ocorrência
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleUrgentSubmit} noValidate aria-label="Formulário de acionamento urgente 24 horas" className="compact-form">
                    <p className="urgent-call"><PhoneCall size={16} aria-hidden="true" /> Plantão 24h
                      <a href={'tel:+' + BRAND_INFO.phoneE164}>{BRAND_INFO.phoneDisplay}</a>
                    </p>
                    <EmergencyFields prefix="urgent" values={urgentValues} errors={urgentErrors} onChange={handleUrgentChange} />
                    <div className="compact-form-footer">
                      <p>Confirme o envio no WhatsApp.</p>
                      <button type="submit" className="form-submit urgent-submit">Gerar alerta prioritário 24h <ArrowRight size={16} aria-hidden="true" /></button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
