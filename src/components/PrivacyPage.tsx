import type { MouseEvent } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { BRAND_INFO } from '../data/siteData';

interface PrivacyPageProps {
  onNavigate: (path: string, hash?: string) => void;
}

export function PrivacyPage({ onNavigate }: PrivacyPageProps) {
  const handleBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate('/', '#inicio');
  };

  return (
    <article className="bg-[#171613] py-14 text-white sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-8">
        <a
          href="/"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#b5ac9e] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para o site
        </a>

        <div className="mt-6 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#edbd69]">
          <Lock className="h-4 w-4" aria-hidden="true" />
          <span>Conformidade LGPD · Lei nº 13.709/2018</span>
        </div>

        <h1 className="font-display mt-3 text-4xl font-extrabold uppercase text-white sm:text-5xl">
          Sigilo operacional e política de privacidade
        </h1>

        <p className="mt-4 text-base leading-relaxed text-[#b5ac9e]">
          Na <strong className="text-white">{BRAND_INFO.name} — Consultoria em Segurança Pessoal e Empresarial</strong>,
          entendemos que agendas de executivos, famosos e turistas, escopos de consultoria, apurações
          de auditoria e investigação interna, rotas e perfis de carga são informações altamente
          sensíveis. Esta página detalha como protegemos cada dado informado neste site.
        </p>

        <div className="mt-10 space-y-8 border-t border-white/[0.09] pt-8 text-sm leading-relaxed text-[#dfd7ca] sm:text-base">
          <section>
            <h2 className="text-lg font-extrabold text-white">1. Finalidade exclusiva dos dados</h2>
            <p className="mt-2">
              As informações preenchidas nos formulários de proposta comercial, diagnóstico
              operacional ou acionamento urgente 24h (nome, empresa, telefone, e-mail e detalhes de
              rota) são utilizadas exclusivamente para elaboração de propostas, dimensionamento de
              SLA e atendimento operacional da sua solicitação.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-white">
              2. Confidencialidade operacional, agendas VIP, auditorias e NDA
            </h2>
            <p className="mt-2">
              Nenhum dado de passageiro, itinerário executivo ou turístico, auditoria interna,
              consultoria, origem, destino ou placa é compartilhado com terceiros fora do estrito
              escopo da operação autorizada pelo contratante (como forças policiais ou gerenciadora de
              risco formalmente indicada). Contratos corporativos e atendimentos VIP incluem opção de
              Termo de Confidencialidade (NDA) específico.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-white">
              3. Armazenamento e direitos do titular
            </h2>
            <p className="mt-2">
              O protocolo gerado neste site fica registrado localmente no navegador apenas para
              facilitar sua retomada de contato. Para remover essa cópia, use “Apagar cópia local” ao lado da última proposta na seção de contato. Você pode solicitar a exclusão ou atualização de
              qualquer dado comercial a qualquer momento diretamente pelo canal oficial{' '}
              <a
                href={`mailto:${BRAND_INFO.email}`}
                className="font-semibold text-[#edbd69] underline underline-offset-4 hover:text-white"
              >
                {BRAND_INFO.email}
              </a>{' '}
              ou pelo telefone{' '}
              <a
                href={`tel:+${BRAND_INFO.phoneE164}`}
                className="font-mono font-semibold text-white"
              >
                {BRAND_INFO.phoneDisplay}
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </article>
  );
}
