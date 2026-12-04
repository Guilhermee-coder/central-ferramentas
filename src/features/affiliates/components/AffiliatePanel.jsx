
import { useState } from "react";

import { AFFILIATES_CONFIG } from "../config";

import {
  buildReferralLink,
  formatCents,
} from "../core/referral.mjs";

import { useAffiliateIdentity } from "../hooks/useAffiliateIdentity";
import { useAffiliateDashboard } from "../hooks/useAffiliateDashboard";

import "../styles/affiliates.css";

const COMMISSION_LABELS = Object.freeze({
  pending: "Em análise",
  available: "Liberada",
  paid: "Paga",
  reversed: "Cancelada",
});

// --------------------------------------------------
// COMPONENTES DE INTERFACE
// --------------------------------------------------

function SectionHeading({
  eyebrow,
  title,
  detail,
  action,
}) {
  return (
    <div className="affiliate__section-heading">
      <div>
        {eyebrow && (
          <span className="affiliate__eyebrow">
            {eyebrow}
          </span>
        )}

        <h2>{title}</h2>

        {detail && <p>{detail}</p>}
      </div>

      {action}
    </div>
  );
}

function Notice({
  title,
  children,
  variant = "muted",
  onRetry,
}) {
  return (
    <div
      className={`affiliate__notice affiliate__notice--${variant}`}
      role={variant === "error" ? "alert" : "status"}
    >
      <div>
        <strong>{title}</strong>
        <p>{children}</p>
      </div>

      {onRetry && (
        <button
          type="button"
          className="affiliate__button affiliate__button--outline"
          onClick={onRetry}
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  help,
  loading,
}) {
  return (
    <article
      className="affiliate__metric"
      aria-busy={loading}
    >
      <span className="affiliate__metric-label">
        {label}
      </span>

      <strong className="affiliate__metric-value">
        {loading ? "—" : value}
      </strong>

      <p>{help}</p>
    </article>
  );
}

// --------------------------------------------------
// LINK DE DIVULGAÇÃO
// --------------------------------------------------

function LinkSection({
  referralCode,
  disabled,
}) {
  const [feedback, setFeedback] = useState("");

  const url = buildReferralLink(
    import.meta.env.DEV ? window.location.origin + "/" : AFFILIATES_CONFIG.publicSiteUrl,
    referralCode
  );

  async function handleCopy() {
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);

      setFeedback(
        "Link copiado para a área de transferência."
      );
    } catch {
      setFeedback(
        "Não foi possível copiar automaticamente. Selecione e copie o endereço."
      );
    }
  }

  return (
    <section
      className="affiliate__panel"
      aria-labelledby="affiliate-link-title"
    >
      <SectionHeading
        eyebrow="DIVULGAÇÃO"
        title="Seu link exclusivo"
        detail="O código identifica qual parceiro apresentou a plataforma."
      />

      <div className="affiliate__link-layout">
        <div className="affiliate__link-field">
          <label
            id="affiliate-link-title"
            htmlFor="affiliate-referral-url"
          >
            Endereço de indicação
          </label>

          <input
            id="affiliate-referral-url"
            type="text"
            readOnly
            value={AFFILIATES_CONFIG.publicSharingEnabled || import.meta.env.DEV ? (url ?? "") : ""}
            placeholder="Link disponível após validação"
            onFocus={(event) => {
              event.target.select();
            }}
          />
        </div>

        <button
          type="button"
          className="affiliate__button affiliate__button--primary"
          onClick={handleCopy}
          disabled={disabled || !url || (!AFFILIATES_CONFIG.publicSharingEnabled && !import.meta.env.DEV)}
        >
          Copiar link
        </button>
      </div>

      {feedback && (
        <p
          className="affiliate__inline-feedback"
          role="status"
        >
          {feedback}
        </p>
      )}

      {!AFFILIATES_CONFIG.publicSharingEnabled && (
        <div className="affiliate__testing-note">
          <span
            className="affiliate__testing-dot"
            aria-hidden="true"
          />

          <span>
            <strong>Ambiente de validação.</strong>{" "}
            O rastreamento ainda está em testes.
            Não divulgue publicamente até concluirmos
            a auditoria do fluxo de indicação.
          </span>
        </div>
      )}
    </section>
  );
}

// --------------------------------------------------
// HISTÓRICO DE COMISSÕES
// --------------------------------------------------

function CommissionTable({
  rows,
  loading,
}) {
  if (loading) {
    return (
      <p
        className="affiliate__empty"
        role="status"
      >
        Carregando movimentações…
      </p>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="affiliate__empty">
        <strong>
          Sem movimentações registradas
        </strong>

        <p>
          Quando houver pagamentos válidos e
          comissões confirmadas, o histórico
          aparecerá aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="affiliate__table-scroll">
      <table className="affiliate__table">
        <thead>
          <tr>
            <th scope="col">Movimentação</th>
            <th scope="col">Data</th>
            <th scope="col">Situação</th>
            <th scope="col">Valor</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((item) => (
            <tr key={item.id}>
              <td>
                {item.billing_cycle === 1
                  ? "Primeira assinatura"
                  : "Primeira renovação"}
              </td>

              <td>
                {new Date(
                  item.created_at
                ).toLocaleDateString("pt-BR")}
              </td>

              <td>
                <span
                  className={`affiliate__commission-status affiliate__commission-status--${item.status}`}
                >
                  {COMMISSION_LABELS[item.status] ??
                    "Em análise"}
                </span>
              </td>

              <td className="affiliate__amount">
                {formatCents(item.amount_cents)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// --------------------------------------------------
// DASHBOARD AUTORIZADO
// --------------------------------------------------

function Dashboard({ affiliate }) {
  const {
    overview,
    commissions,
    loading,
    error,
    refresh,
  } = useAffiliateDashboard(
    affiliate.user_id
  );

  const paused =
    affiliate.status !== "active";

  const metrics = [
    {
      label: "Indicações registradas",
      value: Number(
        overview.referrals_total || 0
      ).toLocaleString("pt-BR"),
      help: "Contas atribuídas ao seu link",
    },
    {
      label: "Em análise",
      value: formatCents(
        overview.pending_cents
      ),
      help: "Ainda não são valores liberados",
    },
    {
      label: "Disponível",
      value: formatCents(
        overview.available_cents
      ),
      help: "Saldo registrado no sistema",
    },
    {
      label: "Já pagas",
      value: formatCents(
        overview.paid_cents
      ),
      help: "Histórico de transferências confirmadas",
    },
  ];

  return (
    <div
      className="affiliate"
      aria-label="Painel privado de parceiros"
    >
      <header className="affiliate__hero">
        <div className="affiliate__hero-content">
          <span className="affiliate__eyebrow affiliate__eyebrow--light">
            CENTRAL DE FERRAMENTAS /
            PROGRAMA DE PARCEIROS
          </span>

          <h1>
            Seu trabalho gera oportunidades.
          </h1>

          <p>
            Acompanhe suas indicações e a situação
            das comissões em um painel exclusivo.
          </p>

          <div className="affiliate__hero-meta">
            <span
              className={`affiliate__hero-status ${
                paused
                  ? "affiliate__hero-status--paused"
                  : ""
              }`}
            >
              <span aria-hidden="true" />

              {paused
                ? "Parceria pausada"
                : "Parceria ativa"}
            </span>

            <span className="affiliate__hero-code">
              CÓDIGO
              <strong>
                {affiliate.referral_code}
              </strong>
            </span>
          </div>
        </div>

        <div
          className="affiliate__hero-visual"
          aria-hidden="true"
        >
          <div className="affiliate__visual-ring" />

          <div className="affiliate__visual-center">
            25
            <span>%</span>
            <small>
              POR ETAPA ELEGÍVEL
            </small>
          </div>
        </div>
      </header>

      <section
        className="affiliate__stats"
        aria-label="Indicadores do parceiro"
      >
        {metrics.map((metric) => (
          <MetricCard
            key={metric.label}
            {...metric}
            loading={loading}
          />
        ))}
      </section>

      {error && (
        <Notice
          variant="error"
          title="Não foi possível atualizar os indicadores."
          onRetry={refresh}
        >
          {error} Seus dados anteriores serão
          mantidos até o próximo carregamento.
        </Notice>
      )}

      <div className="affiliate__columns">
        <LinkSection
          referralCode={affiliate.referral_code}
          disabled={paused}
        />

        <aside
          className="affiliate__panel affiliate__rules"
          aria-labelledby="affiliate-rules-title"
        >
          <SectionHeading
            eyebrow="TRANSPARÊNCIA"
            title="Como a comissão funciona"
          />

          <h3
            id="affiliate-rules-title"
            className="affiliate__visually-hidden"
          >
            Regras de comissão
          </h3>

          <div className="affiliate__rule">
            <strong>01</strong>

            <div>
              <b>Primeira assinatura paga</b>
              <span>
                25% do valor elegível e
                efetivamente confirmado.
              </span>
            </div>
          </div>

          <div className="affiliate__rule">
            <strong>02</strong>

            <div>
              <b>Primeira renovação paga</b>
              <span>
                Mais 25% se a renovação for
                aprovada.
              </span>
            </div>
          </div>

          <p>
            A regra prevista é manter a comissão em análise por pelo menos 7 dias. Cadastro ou clique isolado não gera
            comissão. Reembolsos e cancelamentos
            seguem as regras do programa.
          </p>
        </aside>
      </div>

      <section
        className="affiliate__panel affiliate__history"
        aria-labelledby="affiliate-history-heading"
      >
        <SectionHeading
          eyebrow="ACOMPANHAMENTO"
          title="Histórico de comissões"
          detail="Últimas 15 movimentações registradas no Supabase."
          action={
            <button
              type="button"
              className="affiliate__button affiliate__button--outline"
              onClick={refresh}
              disabled={loading}
            >
              Atualizar dados
            </button>
          }
        />

        <div
          id="affiliate-history-heading"
          className="affiliate__visually-hidden"
        >
          Histórico de comissões
        </div>

        <CommissionTable
          rows={commissions}
          loading={loading}
        />
      </section>

      <p className="affiliate__footer-note">
        Painel em desenvolvimento. Solicitações
        de saque, confirmações de pagamento
        e regras jurídicas serão adicionadas
        depois da validação com o responsável legal.
      </p>
    </div>
  );
}

// --------------------------------------------------
// CONTROLE DE ACESSO AO PAINEL
// --------------------------------------------------

export default function AffiliatePanel() {
  const {
    loading,
    error,
    authenticated,
    affiliate,
  } = useAffiliateIdentity();

  if (loading) {
    return (
      <div
        className="affiliate affiliate__loading"
        role="status"
      >
        Verificando seu acesso ao programa…
      </div>
    );
  }

  if (error) {
    return (
      <div className="affiliate">
        <Notice
          variant="error"
          title="Falha de conexão"
        >
          {error} Atualize a página para
          tentar novamente.
        </Notice>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="affiliate">
        <Notice title="Entre na sua conta">
          É necessário fazer login para acessar
          o programa de parceiros.
        </Notice>
      </div>
    );
  }

  if (!affiliate) {
    return (
      <div className="affiliate">
        <Notice title="Acesso por convite">
          Esta área está disponível somente
          para contas autorizadas.
        </Notice>
      </div>
    );
  }

  return (
    <Dashboard affiliate={affiliate} />
  );
}
