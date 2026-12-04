/**
 * CENTRAL DE FERRAMENTAS — Página de Planos v4.0
 *
 * Integração:
 * - Autenticação pelo Supabase existente.
 * - Leitura de assinaturas protegida por RLS.
 * - Contratação temporariamente desativada.
 * - Gerenciamento de pagamentos em atualização.
 *
 * A página NÃO ativa o Premium: apenas o webhook pode registrar
 * um período pago, e os recursos Premium devem ser protegidos
 * também no backend.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import "../styles/plans.css";
import { EMPTY_PREMIUM_ACCESS, getPremiumAccess } from "../data/premiumAccessRepository.js";

const PREMIUM_PRICE = "R$ 14,90";
const FREE_FEATURES = [
  "Orçamentos com exportação via impressão/PDF",
  "Planilha de custos com exportação CSV",
  "Calculadora de porcentagens",
  "Imagens reunidas em documento PDF",
  "10 tentativas de PDF por mês, compartilhadas entre as ferramentas",
];

const PREMIUM_ROADMAP = [
  { title: "PDFs sem cota mensal", detail: "Exportações pelos botões da plataforma, enquanto o acesso estiver ativo." },
  { title: "Trabalhos salvos na nuvem", detail: "Continue seus projetos em diferentes dispositivos." },
  { title: "Identidade visual nos documentos", detail: "Seu logotipo, suas cores e seus dados comerciais." },
  { title: "Biblioteca reutilizável", detail: "Guarde itens e serviços que utiliza com frequência." },
  { title: "Histórico e duplicação", detail: "Encontre, copie e adapte trabalhos anteriores." },
  { title: "Modelos de documentos", detail: "Mais opções de apresentação profissional." },
];

const COMPARISON = [
  { label: "Gerador de orçamentos", free: "Disponível", premium: "Disponível" },
  { label: "Planilha CSV e calculadora", free: "Disponível", premium: "Disponível" },
  { label: "Imagens para PDF", free: "Disponível", premium: "Disponível" },
  { label: "Tentativas de PDF por mês", free: "10 por conta", premium: "Sem cota mensal" },
  { label: "Salvar no navegador", free: "Disponível", premium: "Disponível" },
  { label: "Salvar e sincronizar na nuvem", free: "—", premium: "Em validação" },
  { label: "Logotipo e cores nos documentos", free: "—", premium: "Em validação" },
  { label: "Biblioteca de itens e modelos", free: "—", premium: "Em validação" },
  { label: "Histórico e duplicação", free: "—", premium: "Em validação" },
];

const FAQ = [
  {
    question: "Posso usar as ferramentas sem pagar?",
    answer: "Sim. As quatro ferramentas atuais continuam gratuitas. As exportações PDF pela plataforma exigem login e têm cota compartilhada de 10 tentativas mensais no plano gratuito. A geração de PDF utiliza o recurso de impressão do navegador, e a planilha exporta CSV.",
  },
  {
    question: "O Premium já está disponível para contratar?",
    answer: "Ainda não para pagamentos reais. A contratação está suspensa enquanto atualizamos o sistema de pagamentos e validamos os recursos exclusivos.",
  },
  {
    question: "O que acontece se eu cancelar a assinatura?",
    answer: "As condições de renovação e cancelamento serão publicadas antes da liberação de pagamentos. Não há contratação nova nesta versão.",
  },
  {
    question: "Vou perder meus trabalhos quando o Premium acabar?",
    answer: "Nossa meta é manter os trabalhos acessíveis para consulta e exportação mesmo após o vencimento, sem permitir novos salvamentos Premium. Essa regra será implementada e testada antes da cobrança real.",
  },
  {
    question: "Posso pedir reembolso?",
    answer: "Os direitos legais aplicáveis e o procedimento de solicitação serão detalhados nos Termos e na Política de Reembolso antes de ativarmos cobranças reais.",
  },
];

function Check({ muted = false }) {
  return (
    <svg className={muted ? "cfp-check cfp-check--muted" : "cfp-check"} width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

function Arrow({ external = false }) {
  return external ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 4h6v6M10 14 20 4M20 14v6H4V4h6" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12h16m-6-6 6 6-6 6" />
    </svg>
  );
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" }).format(date)
    : null;
}

function useBillingAccount() {
  const [state, setState] = useState({
    loading: true,
    user: null,
    access: EMPTY_PREMIUM_ACCESS,
    error: "",
  });

  const mountedRef = useRef(false);
  const sequenceRef = useRef(0);

  const refresh = useCallback(async () => {
    const sequence = ++sequenceRef.current;
    if (mountedRef.current) {
      setState((previous) => ({ ...previous, loading: true, error: "" }));
    }

    try {
      const { data: auth, error: authError } = await supabase.auth.getSession();
      if (authError) throw authError;

      const user = auth.session?.user ?? null;
      if (!user) {
        if (mountedRef.current && sequence === sequenceRef.current) {
          setState({ loading: false, user: null, access: EMPTY_PREMIUM_ACCESS, error: "" });
        }
        return;
      }

      const access = await getPremiumAccess(supabase);
      if (mountedRef.current && sequence === sequenceRef.current) {
        setState({ loading: false, user, access, error: "" });
      }
    } catch (error) {
      console.error("[plans] Billing status:", error);
      if (mountedRef.current && sequence === sequenceRef.current) {
        setState({
          loading: false,
          user: null,
          access: EMPTY_PREMIUM_ACCESS,
          error: "Não foi possível consultar sua assinatura. Tente atualizar o status.",
        });
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();

    // Evita chamadas assíncronas diretamente dentro do callback de autenticação.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT", "TOKEN_REFRESHED", "USER_UPDATED"].includes(event)) {
        window.setTimeout(() => {
          if (mountedRef.current) void refresh();
        }, 0);
      }
    });

    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      mountedRef.current = false;
      sequenceRef.current += 1;
      subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  return { ...state, refresh };
}

function PricingCard({ title, eyebrow, price, interval, description, badge, featured, children, action, footer }) {
  return (
    <article className={`cfp-card${featured ? " cfp-card--featured" : ""}`}>
      <div className="cfp-card__top">
        <div>
          <p className="cfp-card__eyebrow">{eyebrow}</p>
          <h3>{title}</h3>
        </div>
        {badge && <span className={`cfp-card__badge${featured ? " cfp-card__badge--featured" : ""}`}>{badge}</span>}
      </div>
      <p className="cfp-card__description">{description}</p>
      <div className="cfp-card__price">
        <strong>{price}</strong>
        {interval && <span>{interval}</span>}
      </div>
      <div className="cfp-card__action">{action}</div>
      <div className="cfp-card__features">{children}</div>
      {footer && <p className="cfp-card__footnote">{footer}</p>}
    </article>
  );
}

export default function PlansPage() {
  const billing = useBillingAccount();
  const [message, setMessage] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("checkout");
    if (result === "success") {
      setMessage("Você retornou do fluxo de pagamento. A liberação de acesso depende da confirmação do pagamento pelo servidor.");
    } else if (result === "cancel") {
      setMessage("O fluxo de pagamento foi encerrado. Nenhuma assinatura foi ativada por esse retorno.");
    }
    if (result === "success" || result === "cancel") {
      url.searchParams.delete("checkout");
      url.searchParams.delete("session_id");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, []);

  const premium = billing.access.is_active ? billing.access : null;
  const existingSubscription = billing.access.has_pending_subscription;
  const hasBillingHistory = billing.access.has_history;

  function premiumActionText() {
    if (billing.loading) return "Verificando assinatura…";
    if (premium) return "Seu Premium está ativo";
    if (existingSubscription) return "Assinatura já registrada";
    return "Contratação em preparação";
  }

  return (
    <div className="cfp-page">
      <div className="cfp-container">
        <header className="cfp-header">
          <a className="cfp-logo" href="/" aria-label="Voltar à Central de Ferramentas">
            <span className="cfp-logo__mark" aria-hidden="true">f<span>.</span></span>
            <span className="cfp-logo__text"><strong>ferramentas</strong><small>ESPAÇO DE TRABALHO</small></span>
          </a>
          <nav className="cfp-header__nav" aria-label="Navegação da página de planos">
            <a href="#comparar">Comparar planos</a>
            <a href="#duvidas">Perguntas frequentes</a>
            <a className="cfp-header__back" href="/home">Voltar à plataforma <Arrow /></a>
          </nav>
        </header>

        <main>
          <section className="cfp-hero" aria-labelledby="cfp-title">
            <div className="cfp-hero__copy">
              <p className="cfp-overline"><span className="cfp-overline__line" /> PLANOS / CENTRAL DE FERRAMENTAS</p>
              <h1 id="cfp-title">Uma forma mais organizada de <em>trabalhar.</em></h1>
              <p className="cfp-hero__description">Comece com as ferramentas gratuitas. O Premium está sendo preparado para quem precisa guardar projetos, padronizar documentos e ganhar tempo na rotina.</p>
              <div className="cfp-hero__meta"><span>Sem complicação</span><span>Preço mensal claro</span><span>Plataforma responsiva</span></div>
            </div>
            <div className="cfp-hero__aside" aria-hidden="true">
              <span className="cfp-hero__aside-label">PRODUTIVIDADE / 2026</span>
              <strong>01</strong>
              <span className="cfp-hero__aside-rule" />
              <p>Um lugar para criar,<br />organizar e entregar.</p>
            </div>
          </section>

          <section className="cfp-pricing" aria-labelledby="cfp-pricing-heading">
            <div className="cfp-section-heading">
              <div><p className="cfp-overline">ESCOLHA COM CLAREZA</p><h2 id="cfp-pricing-heading">Planos para cada etapa.</h2></div>
              <p>Os recursos Premium estão em validação. Nenhuma cobrança real está liberada nesta versão.</p>
            </div>

            {message && <div className="cfp-message" role="status"><span>{message}</span><button type="button" onClick={() => void billing.refresh()}>Atualizar status</button></div>}
            {billing.error && <div className="cfp-error" role="alert">{billing.error}<button type="button" onClick={() => void billing.refresh()}>Tentar novamente</button></div>}

            <div className="cfp-pricing__grid">
              <PricingCard eyebrow="01 / ACESSO ESSENCIAL" title="Gratuito" price="R$ 0" interval="para começar" description="Recursos objetivos para produzir documentos e organizar tarefas comuns." badge="Disponível" action={<a className="cfp-button cfp-button--outline" href="/home">Usar gratuitamente <Arrow /></a>} footer="Sem cobrança. Os arquivos continuam sob seu controle no navegador.">
                <h4>O que você já pode usar</h4>
                <ul>{FREE_FEATURES.map((item) => <li key={item}><Check /><span>{item}</span></li>)}</ul>
              </PricingCard>

              <PricingCard eyebrow="02 / MAIS PRODUTIVIDADE" title="Premium" price={PREMIUM_PRICE} interval="por mês" description="Pensado para transformar seus orçamentos e documentos em um fluxo de trabalho contínuo." badge="Recomendado" featured action={<button type="button" className="cfp-button cfp-button--primary" disabled>{premiumActionText()} {!premium && !existingSubscription && <Arrow />}</button>} footer="Recursos exclusivos em validação. Contratação desativada.">
                <h4>Recursos Premium em validação:</h4>
                <ul>{PREMIUM_ROADMAP.map((item) => <li key={item.title}><Check muted /><span><strong>{item.title}</strong><small>{item.detail}</small></span></li>)}</ul>
              </PricingCard>

              <PricingCard eyebrow="03 / EM ESTUDO" title="Equipes" price="Sob consulta" interval="plano futuro" description="Uma possível área de colaboração para pequenos negócios que trabalham em equipe." badge="Não disponível" action={<span className="cfp-button cfp-button--disabled" aria-disabled="true">Em planejamento</span>} footer="Ainda não existe contratação, lista de espera ou preço definido para este plano.">
                <h4>Possibilidades futuras</h4>
                <ul>
                  <li><Check muted /><span>Trabalhos compartilhados entre membros</span></li>
                  <li><Check muted /><span>Permissões por equipe</span></li>
                  <li><Check muted /><span>Organização de modelos comerciais</span></li>
                  <li><Check muted /><span>Painel de atividades da equipe</span></li>
                </ul>
              </PricingCard>
            </div>
          </section>

          <section className="cfp-account" aria-labelledby="cfp-account-title">
            <div className="cfp-account__copy">
              <p className="cfp-overline">SUA CONTA</p>
              <h2 id="cfp-account-title">Sua assinatura, sob controle.</h2>
              {billing.loading ? <p>Consultando seu acesso no Supabase…</p> : premium?.is_courtesy ? <p>Premium de cortesia ativo. O acesso é independente das cobranças.</p> : premium ? <p>Premium ativo até <strong>{formatDate(premium.paid_until)}</strong>. O acesso é reconhecido a partir dos dados confirmados pelo servidor.</p> : hasBillingHistory ? <p>Encontramos um histórico de assinatura nesta conta. O gerenciamento de pagamentos está em atualização.</p> : billing.user ? <p>Você está conectado e não possui uma assinatura Premium ativa nesta conta.</p> : <p>Entre na sua conta na plataforma para consultar os pagamentos e gerenciar as assinaturas existentes.</p>}
            </div>
            <div className="cfp-account__actions">
              <a href="/home" className="cfp-button cfp-button--outline">{billing.user ? "Voltar às ferramentas" : "Entrar ou criar conta"} <Arrow /></a>
              <button type="button" className="cfp-account__refresh" disabled={billing.loading} onClick={() => void billing.refresh()}>Atualizar situação da assinatura</button>
            </div>
          </section>

          <section id="comparar" className="cfp-comparison" aria-labelledby="cfp-comparison-title">
            <div className="cfp-section-heading"><div><p className="cfp-overline">RECURSOS</p><h2 id="cfp-comparison-title">Compare antes de decidir.</h2></div><p>Transparência sobre o que está disponível e o que ainda está sendo desenvolvido.</p></div>
            <div className="cfp-table-wrap"><table className="cfp-table"><thead><tr><th scope="col">Funcionalidade</th><th scope="col">Gratuito</th><th scope="col">Premium</th></tr></thead><tbody>{COMPARISON.map((item) => <tr key={item.label}><th scope="row">{item.label}</th><td>{item.free}</td><td>{item.premium}</td></tr>)}</tbody></table></div>
          </section>

          <section className="cfp-guidance" aria-labelledby="cfp-guidance-title"><div><p className="cfp-overline">COMO FUNCIONA</p><h2 id="cfp-guidance-title">Primeiro a utilidade. Depois a assinatura.</h2></div><p>O objetivo não é cobrar por recursos que ainda não existem. Vamos validar o salvamento em nuvem, a personalização dos documentos e a proteção das funcionalidades Premium antes de habilitar pagamentos reais.</p><a href="/home" className="cfp-guidance__link">Explorar ferramentas <Arrow /></a></section>

          <section id="duvidas" className="cfp-faq" aria-labelledby="cfp-faq-title"><div className="cfp-section-heading"><div><p className="cfp-overline">PERGUNTAS FREQUENTES</p><h2 id="cfp-faq-title">Tudo de forma clara.</h2></div></div><div className="cfp-faq__list">{FAQ.map((item) => <details key={item.question}><summary>{item.question}<span aria-hidden="true">+</span></summary><p>{item.answer}</p></details>)}</div></section>
        </main>

        <footer className="cfp-footer"><span>© {new Date().getFullYear()} Central de Ferramentas</span><span>Desenvolvido para facilitar o trabalho cotidiano.</span><span><a href="/?pagina=termos">Termos</a> · <a href="/?pagina=privacidade">Privacidade</a> · <a href="/?pagina=reembolso">Reembolso</a> · <a href="/?pagina=suporte">Suporte</a></span><a href="/">Voltar ao início</a></footer>
      </div>
    </div>
  );
}
