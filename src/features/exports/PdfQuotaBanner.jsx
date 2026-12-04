import "./pdf-quota.css";

function resetDate(value) {
  if (!value) return "no início do próximo mês";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "no início do próximo mês";
  return date.toLocaleDateString("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit" });
}

export default function PdfQuotaBanner({
  signedIn,
  usage,
  loading,
  error,
  notice,
  printing,
}) {
  const premium = usage?.premium === true;
  const remaining = usage?.remaining ?? 0;
  const exhausted = signedIn && !premium && !loading && usage && remaining <= 0;

  return (
    <section className="cf-pdf-quota" aria-label="Controle de exportações PDF">
      <div className="cf-pdf-quota__main">
        <span className="cf-pdf-quota__label">EXPORTAÇÃO EM PDF</span>
        <strong>
          {loading ? "Verificando sua conta…" :
            !signedIn ? "Entre na sua conta para exportar" :
            premium ? "Premium · PDFs sem cota mensal" :
            usage ? `${remaining} de 10 exportações restantes neste mês` :
            "Verificando sua cota de exportações"}
        </strong>
        <p>
          {premium ? "Sua assinatura ativa libera exportações pelos botões da plataforma." :
            !signedIn ? "Crie uma conta grátis para acompanhar suas 10 exportações mensais de PDF." :
            usage ? `Você usou ${usage.used}/10 neste mês. Nova cota em ${resetDate(usage.resetAt)}.` :
            "A cota é compartilhada entre orçamentos e imagens para PDF."}
        </p>
        <small>
          A cota é consumida após preparar o PDF e autorizar o download. O navegador não confirma se o arquivo foi salvo.
        </small>
      </div>
      <div className="cf-pdf-quota__side">
        {premium ? <span className="cf-pdf-quota__tag">ATIVO</span> :
          <a href="/plans">{exhausted ? "Liberar mais PDFs" : "Conhecer Premium"}</a>}
      </div>
      {printing && <p className="cf-pdf-quota__message" role="status">Preparando PDF…</p>}
      {(notice || error) && (
        <p className="cf-pdf-quota__message cf-pdf-quota__message--alert" role="alert">
          {notice || error}
        </p>
      )}
    </section>
  );
}
