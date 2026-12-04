import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { formatCents } from "../core/referral.mjs";
import "../styles/affiliates.css";
import "./founder-admin.css";
import AdminSettings from "../../settings/AdminSettings";
import { AdminUsers, AdminPartnerHistory } from "./AdminDirectory";
import AdminMfaGate from "./AdminMfaGate";
import AdminGrowth from "./AdminGrowth";

const empty = { loading:true, rows:[], counts:null, role:null, mfaRequired:false, error:"", at:null };
export default function AffiliateAdminPage() {
  const [state,setState] = useState(empty);
  const [revision,setRevision] = useState(0);
  const [tab,setTab] = useState("overview");
  const [filter,setFilter] = useState("");
  const [partner,setPartner] = useState(null);
  useEffect(() => {
    let alive = true, seq = 0;
    async function load() {
      const id = ++seq;
      try {
        const roleResult = await supabase.rpc("my_admin_role");
        if (roleResult.error || !["founder","administrator"].includes(roleResult.data)) throw new Error("restricted");
        const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assurance.error) throw assurance.error;
        if (assurance.data.currentLevel !== "aal2") {
          if (alive && id === seq) setState({...empty,loading:false,role:roleResult.data,mfaRequired:true});
          return;
        }
        const [partners,counts] = await Promise.all([supabase.rpc("affiliate_admin_overview"),supabase.rpc("admin_platform_counts")]);
        if (partners.error || counts.error) throw new Error("restricted");
        if (alive && id === seq) setState({loading:false,rows:partners.data ?? [],counts:counts.data?.[0] ?? null,role:roleResult.data,mfaRequired:false,error:"",at:new Date()});
      } catch {
        if (alive && id === seq) setState({...empty,loading:false,error:"Área restrita ou dados indisponíveis. Confira a sessão e a migração administrativa."});
      }
    }
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); },15000);
    const {data} = supabase.auth.onAuthStateChange((event) => {
      if (alive && ["SIGNED_OUT","SIGNED_IN","USER_UPDATED"].includes(event)) {
        if (event === "SIGNED_OUT") { setTab("overview"); setPartner(null); setFilter(""); }
        ++seq; setState(empty); setTimeout(() => { if (alive) void load(); },0);
      }
    });
    return () => { alive = false; clearInterval(timer); data.subscription.unsubscribe(); };
  },[revision]);
  const tabs = [["overview","Visão geral"], ["partners","Parceiros"], ["finance","Financeiro"], ...(state.role === "founder" ? [["users","Usuários"],["settings","Configurações e segurança"]] : [])];
  const filtered = state.rows.filter(row=>row.referral_code.toLowerCase().includes(filter.trim().toLowerCase()));
  const total = key => state.rows.reduce((acc,row) => acc + Number(row[key] ?? 0),0);
  return <main className="affiliate founder-admin">
    <header className="founder-header"><a href="/home">← Voltar à plataforma</a><div className="founder-heading"><div><p className="founder-eyebrow">CENTRAL DE FERRAMENTAS / ADMINISTRAÇÃO</p><h1>Central administrativa</h1>{state.role && <p className="founder-role">{state.role === "founder" ? "Fundador e administrador" : "Administrador"} · Acesso de consulta</p>}</div><button className="affiliate__button affiliate__button--outline" onClick={() => setRevision(v => v+1)}>Atualizar dados</button></div></header>
    {state.loading ? <p role="status">Verificando autorização…</p> : state.error ? <p role="alert">{state.error}</p> : state.mfaRequired ? <AdminMfaGate onVerified={()=>setRevision(v=>v+1)}/> : <>
      <p className="founder-status">Consulta automática a cada 15 segundos com a aba aberta · Última leitura: {state.at?.toLocaleTimeString("pt-BR")}</p>
      <nav className="admin-tabs" aria-label="Áreas administrativas">{tabs.map(([id,label])=><button type="button" key={id} aria-current={tab===id?"page":undefined} onClick={()=>setTab(id)}>{label}</button>)}</nav>
      {tab === "overview" && <><section className="founder-grid" aria-label="Indicadores da plataforma">
        {[["Contas cadastradas",state.counts?.users_total],["Parceiros",state.counts?.partners_total],["Indicações",state.counts?.referrals_total],["Comissões em análise",formatCents(total("pending_cents"))],["Comissões disponíveis",formatCents(total("available_cents"))],["Comissões pagas",formatCents(total("paid_cents"))]].map(([label,value])=><article className="founder-stat" key={label}><span>{label}</span><strong>{value ?? "—"}</strong></article>)}
      </section><AdminGrowth revision={revision}/></>}
      {tab === "finance" && <section className="affiliate__panel"><h2>Financeiro da plataforma</h2><p>Faturamento bruto, taxas, reembolsos e receita líquida: indisponíveis até existir um registro de pagamentos confirmados pelo provedor. Cortesias Premium não contam como receita.</p><p>Não há cobranças, saques ou repasses nesta tela. Os valores de comissão abaixo refletem apenas registros existentes no banco, inclusive eventuais testes.</p><p>Consulte os registros dos parceiros na aba Parceiros.</p></section>}
      {tab === "partners" && <><section className="affiliate__panel"><h2>Parceiros cadastrados</h2><label className="admin-search">Pesquisar código<input value={filter} maxLength={24} onChange={e=>setFilter(e.target.value)} placeholder="Código do parceiro"/></label>{filtered.length === 0 ? <p>Nenhum parceiro encontrado.</p> : <div className="affiliate__table-scroll"><table className="affiliate__table"><thead><tr><th>Código</th><th>Situação</th><th>Indicações</th><th>Em análise</th><th>Disponível</th><th>Pago</th>{state.role === "founder" && <th>Detalhes</th>}</tr></thead><tbody>{filtered.map(row => <tr key={row.referral_code}><td>{row.referral_code}</td><td>{row.status === "active" ? "Ativo" : "Pausado"}</td><td>{row.referrals_total}</td><td>{formatCents(row.pending_cents)}</td><td>{formatCents(row.available_cents)}</td><td>{formatCents(row.paid_cents)}</td>{state.role === "founder" && <td><button type="button" className="affiliate__button affiliate__button--outline" onClick={()=>setPartner(row.referral_code)}>Ver histórico</button></td>}</tr>)}</tbody></table></div>}</section>{state.role === "founder" && partner && <AdminPartnerHistory key={partner} code={partner}/>}</>}
      {state.role === "founder" && tab === "users" && <AdminUsers />}
      {state.role === "founder" && tab === "settings" && <AdminSettings />}
    </>}
  </main>;
}
