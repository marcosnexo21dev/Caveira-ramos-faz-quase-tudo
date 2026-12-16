import { WhatsAppIcon } from './WhatsAppIcon';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-react';
import {
  buildWhatsAppUrl,
  COVERAGE_LABELS,
  evaluateDiagnostic,
  OPERATION_LABELS,
  RISK_LABELS,
  VOLUME_LABELS,
  type CoverageScope,
  type DiagnosticAnswers,
  type DiagnosticRecommendation,
  type FleetVolume,
  type OperationType,
  type RiskScenario,
} from '../utils/diagnostic';

interface DiagnosticSectionProps {
  onApplyRecommendationToQuote: (recommendation: DiagnosticRecommendation) => void;
}

const OPERATION_OPTIONS: OperationType[] = [
  'carga-alto-valor',
  'executivo-turista-vip',
  'consultoria-auditoria',
  'frota-leve',
  'locadora-associacao',
  'patrimonial-galpao',
];

const RISK_OPTIONS: RiskScenario[] = [
  'roubo-rota',
  'protecao-vip-blindado',
  'auditoria-drones',
  'jammer-sinal',
  'apropriacao',
  'sinistro-tombamento',
];

const COVERAGE_OPTIONS: CoverageScope[] = ['grande-rio', 'interior-rj', 'sudeste', 'nacional'];

const VOLUME_OPTIONS: FleetVolume[] = ['ate-20', '21-100', '101-500', 'acima-500'];

const INITIAL_ANSWERS: DiagnosticAnswers = {
  operationTypes: [],
  riskScenario: null,
  coverageScope: null,
  fleetVolume: null,
};

export function DiagnosticSection({ onApplyRecommendationToQuote }: DiagnosticSectionProps) {
  const [step, setStep] = useState<number>(1);
  const [answers, setAnswers] = useState<DiagnosticAnswers>(INITIAL_ANSWERS);
  const [result, setResult] = useState<DiagnosticRecommendation | null>(null);

  const toggleOperationType = (option: OperationType) => {
    setAnswers((prev) => {
      const exists = prev.operationTypes.includes(option);
      return {
        ...prev,
        operationTypes: exists
          ? prev.operationTypes.filter((item) => item !== option)
          : [...prev.operationTypes, option],
      };
    });
  };

  const canContinue =
    (step === 1 && answers.operationTypes.length > 0) ||
    (step === 2 && answers.riskScenario !== null) ||
    (step === 3 && answers.coverageScope !== null) ||
    (step === 4 && answers.fleetVolume !== null);

  const handleNext = () => {
    if (!canContinue) return;
    if (step < 4) {
      setStep((prev) => prev + 1);
    } else {
      setResult(evaluateDiagnostic(answers));
    }
  };

  const handleBack = () => {
    if (result) {
      setResult(null);
      return;
    }
    if (step > 1) {
      setStep((prev) => prev - 1);
    }
  };

  const handleReset = () => {
    setAnswers(INITIAL_ANSWERS);
    setResult(null);
    setStep(1);
  };

  const progressPercent = result ? 100 : (step / 4) * 100;

  return (
    <section
      id="diagnostico"
      className="scroll-mt-16 bg-[#f4f0e9] py-14 text-[#201e1a] sm:scroll-mt-[74px] sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-[2px] w-8 bg-[#e4ac52]" />
              <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#73501f] uppercase">
                Diagnóstico operacional
              </p>
            </div>
            <h2 className="font-display mt-2.5 text-[2.1rem] leading-[1.03] font-extrabold tracking-[0.01em] text-[#171613] uppercase sm:mt-3 sm:text-5xl sm:leading-[1.02]">
              Qual serviço atende à sua operação?
            </h2>
            <p className="mt-3.5 text-[14px] leading-relaxed text-[#5e574c] sm:mt-4 sm:text-base">
              Responda a quatro perguntas sobre sua necessidade — consultoria em segurança pessoal e
              empresarial, escolta descaracterizada, blindados VIP/turistas no RJ, drones ou
              auditoria interna — e leve a recomendação direto para uma proposta.
            </p>

            <div className="mt-6 space-y-1.5 border-t border-[#dfd7ca] pt-5 text-xs font-semibold text-[#5e574c] sm:mt-8 sm:space-y-2 sm:pt-6">
              <p>Menos de 1 minuto · Resultado técnico imediato na tela</p>
              <p>Sem fidelidade obrigatória · Envio opcional para a central 24h</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#dfd7ca] bg-white p-5 shadow-sm sm:p-9">
              <div className="flex items-center justify-between gap-4 text-xs">
                <span className="font-bold tracking-[0.04em] text-[#171613] uppercase">
                  {result ? 'Protocolo recomendado' : `Etapa ${step} de 4`}
                </span>
                <span className="font-mono font-bold tabular-nums text-[#73501f]">
                  {Math.round(progressPercent)}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-valuenow={Math.round(progressPercent)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progresso do diagnóstico operacional"
                className="mt-3 h-1.5 w-full overflow-hidden bg-[#eae3d8]"
              >
                <div
                  className="h-full bg-[#edbd69] transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {!result ? (
                <div className="mt-8">
                  {step === 1 && (
                    <div>
                      <h3 className="text-xl font-extrabold tracking-[-0.02em] text-[#171613]">
                        Qual perfil de ativo ou operação você precisa proteger?
                      </h3>
                      <p className="mt-1.5 text-sm text-[#5e574c]">
                        Você pode selecionar mais de uma opção.
                      </p>

                      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {OPERATION_OPTIONS.map((option) => {
                          const selected = answers.operationTypes.includes(option);
                          return (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleOperationType(option)}
                              className={`flex min-h-[56px] items-center justify-between gap-3 rounded-sm border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                                selected
                                  ? 'border-[#171613] bg-[#171613] text-white'
                                  : 'border-[#dfd7ca] bg-[#f4f0e9] text-[#39352d] hover:border-[#171613]/50 hover:bg-white'
                              }`}
                            >
                              <span>{OPERATION_LABELS[option]}</span>
                              <span
                                aria-hidden="true"
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-xs border ${
                                  selected
                                    ? 'border-[#edbd69] bg-[#edbd69] text-[#171613]'
                                    : 'border-[#dfd7ca] bg-white'
                                }`}
                              >
                                {selected && <Check className="h-3.5 w-3.5" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div>
                      <h3 className="text-xl font-extrabold tracking-[-0.02em] text-[#171613]">
                        Qual é o cenário de risco mais crítico hoje?
                      </h3>
                      <p className="mt-1.5 text-sm text-[#5e574c]">
                        Escolha a ocorrência que mais impacta sua operação.
                      </p>

                      <div className="mt-5 grid grid-cols-1 gap-2.5">
                        {RISK_OPTIONS.map((option) => {
                          const selected = answers.riskScenario === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, riskScenario: option }))
                              }
                              className={`flex min-h-[52px] items-center justify-between gap-3 rounded-sm border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                                selected
                                  ? 'border-[#171613] bg-[#171613] text-white'
                                  : 'border-[#dfd7ca] bg-[#f4f0e9] text-[#39352d] hover:border-[#171613]/50 hover:bg-white'
                              }`}
                            >
                              <span>{RISK_LABELS[option]}</span>
                              {selected && (
                                <Check className="h-4 w-4 shrink-0 text-[#edbd69]" aria-hidden="true" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div>
                      <h3 className="text-xl font-extrabold tracking-[-0.02em] text-[#171613]">
                        Qual é a abrangência geográfica do atendimento ou operação?
                      </h3>
                      <p className="mt-1.5 text-sm text-[#5e574c]">
                        Usamos essa informação para dimensionar equipes, blindados, drones e SLA de resposta.
                      </p>

                      <div className="mt-5 grid grid-cols-1 gap-2.5">
                        {COVERAGE_OPTIONS.map((option) => {
                          const selected = answers.coverageScope === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, coverageScope: option }))
                              }
                              className={`flex min-h-[52px] items-center justify-between gap-3 rounded-sm border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                                selected
                                  ? 'border-[#171613] bg-[#171613] text-white'
                                  : 'border-[#dfd7ca] bg-[#f4f0e9] text-[#39352d] hover:border-[#171613]/50 hover:bg-white'
                              }`}
                            >
                              <span>{COVERAGE_LABELS[option]}</span>
                              {selected && (
                                <Check className="h-4 w-4 shrink-0 text-[#edbd69]" aria-hidden="true" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 4 && (
                    <div>
                      <h3 className="text-xl font-extrabold tracking-[-0.02em] text-[#171613]">
                        Qual é a frequência ou escala estimada da sua demanda?
                      </h3>
                      <p className="mt-1.5 text-sm text-[#5e574c]">
                        Dimensionamos diárias pontuais, projetos consultivos, pacotes mensais ou operação dedicada 24/7.
                      </p>

                      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {VOLUME_OPTIONS.map((option) => {
                          const selected = answers.fleetVolume === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, fleetVolume: option }))
                              }
                              className={`flex min-h-[52px] items-center justify-between gap-3 rounded-sm border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                                selected
                                  ? 'border-[#171613] bg-[#171613] text-white'
                                  : 'border-[#dfd7ca] bg-[#f4f0e9] text-[#39352d] hover:border-[#171613]/50 hover:bg-white'
                              }`}
                            >
                              <span>{VOLUME_LABELS[option]}</span>
                              {selected && (
                                <Check className="h-4 w-4 shrink-0 text-[#edbd69]" aria-hidden="true" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#eae3d8] pt-6">
                    <button
                      type="button"
                      onClick={handleBack}
                      disabled={step === 1}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-sm border border-[#dfd7ca] bg-white px-4 py-2 text-sm font-bold text-[#4c473e] whitespace-nowrap transition-colors hover:border-[#171613] hover:text-[#171613] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Voltar
                    </button>

                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={!canContinue}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-sm bg-[#171613] px-6 py-2.5 text-sm font-bold text-white whitespace-nowrap transition-colors hover:bg-[#edbd69] hover:text-[#171613] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {step === 4 ? 'Gerar recomendação' : 'Continuar'}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                <div data-testid="diagnostic-result" className="mt-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#73501f]">
                      {result.protocolCode} · {result.priorityLevel}
                    </span>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5e574c] hover:text-[#171613]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Refazer diagnóstico
                    </button>
                  </div>

                  <h3 className="mt-3 text-2xl font-extrabold tracking-[-0.02em] text-[#171613]">
                    {result.planTitle}
                  </h3>

                  <p className="mt-2 font-mono text-xs font-bold tabular-nums text-[#4c473e]">
                    SLA sugerido: {result.targetSla}
                  </p>

                  <div className="mt-5 border-t border-[#eae3d8] pt-5">
                    <p className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#6b6357] uppercase">
                      Recursos recomendados
                    </p>
                    <p className="mt-1.5 text-sm font-bold text-[#171613]">
                      {result.technologies.join(' · ')}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#eae3d8] pt-5">
                    <p className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#6b6357] uppercase">
                      Escopo operacional previsto
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-[#4c473e]">
                      {result.deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span aria-hidden="true" className="mt-2 h-[2px] w-3 shrink-0 bg-[#e4ac52]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-7 flex flex-col gap-3 border-t border-[#eae3d8] pt-6 sm:flex-row sm:flex-wrap sm:items-center">
                    <button
                      type="button"
                      onClick={() => onApplyRecommendationToQuote(result)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm bg-[#edbd69] px-6 py-3 text-sm font-bold text-[#171613] whitespace-nowrap transition-colors hover:bg-[#e4ac52]"
                    >
                      Aplicar no orçamento
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <a
                      href={buildWhatsAppUrl(
                        `Olá, Caveira Pronta Resposta! Fiz o diagnóstico no site:\n${result.summaryText}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-[#dfd7ca] bg-[#f4f0e9] px-5 py-3 text-sm font-bold text-[#171613] whitespace-nowrap transition-colors hover:border-[#171613]"
                    >
                      <WhatsAppIcon className="h-[18px] w-[18px] text-[#73501f]" />
                      Enviar no WhatsApp
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
