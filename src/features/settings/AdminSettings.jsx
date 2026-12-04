import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import "./settings.css";

function requireData(result) { if (result.error) throw result.error; return result.data; }
function errorText(error) {
  if (error?.code === "40001") return "Outra alteração foi salva. Recarregue as configurações antes de tentar novamente.";
  if (error?.code === "42501") return "Acesso negado. Confirme sua conta de fundador e a autenticação em dois fatores.";
  if (["PGRST202","42883"].includes(error?.code)) return "A migração de configurações ainda não foi aplicada neste Supabase.";
  if (error?.code === "22023") return "Domínio ou aviso inválido.";
  return "Não foi possível concluir a operação. Confira sua sessão, conexão ou configuração de MFA.";
}
export default function AdminSettings() {
  const [settings,setSettings] = useState(null);
  const [history,setHistory] = useState([]);
  const [aal,setAal] = useState(null);
  const [factor,setFactor] = useState(null);
  const [code,setCode] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  async function read() {
    const [s,h,a] = await Promise.all([supabase.rpc("admin_read_settings"),supabase.rpc("admin_settings_history"),supabase.auth.mfa.getAuthenticatorAssuranceLevel()]);
    return {settings:requireData(s)?.[0],history:requireData(h) ?? [],aal:requireData(a)?.currentLevel};
  }
  function apply(data) {setSettings(data.settings ?? null);setHistory(data.history);setAal(data.aal);}
  useEffect(() => {
    let alive=true;
    read().then(data=>{if(alive)apply(data);}).catch(error=>{if(alive)setMessage(errorText(error));});
    return ()=>{alive=false;};
  },[]);
  async function run(action) {
    setBusy(true);setMessage("");
    try {await action();} catch(error) {setMessage(errorText(error));} finally {setBusy(false);}
  }
  function prepareMfa() {void run(async()=>{
    const factors=requireData(await supabase.auth.mfa.listFactors());
    const existing=factors.totp?.[0];
    if(existing){setFactor({id:existing.id});return;}
    const data=requireData(await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:`Central administrativa ${Date.now()}`}));
    const qr=data.totp.qr_code;
    setFactor({id:data.id,qr:typeof qr==="string" && qr.startsWith("data:image/svg+xml;utf-8,") ? "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(qr.slice(qr.indexOf(",")+1)) : null});
  });}
  function verify(event){event.preventDefault();void run(async()=>{
    requireData(await supabase.auth.mfa.challengeAndVerify({factorId:factor.id,code}));
    setCode("");setFactor(null);
    const status=requireData(await supabase.auth.mfa.getAuthenticatorAssuranceLevel());
    setAal(status.currentLevel);setMessage("Verificação concluída.");
  });}
  function save(event){event.preventDefault();void run(async()=>{
    const revision=requireData(await supabase.rpc("admin_update_settings",{p_domain:settings.intended_domain,p_announcement:settings.announcement,p_revision:settings.revision}));
    setSettings(old=>({...old,revision}));
    try {apply(await read());setMessage("Configurações salvas.");} catch {setMessage("Configurações salvas. Recarregue para conferir o histórico.");}
  });}
  return <section className="affiliate__panel settings-panel"><h2>Configurações da plataforma</h2>
    <p>O domínio é uma referência de planejamento. Não muda DNS, links de parceiros, autenticação nem redirecionamentos. O aviso é exibido na área de trabalho.</p>
    {message && <p role="status" className="settings-feedback">{message}</p>}
    <button type="button" className="affiliate__button affiliate__button--outline" disabled={busy} onClick={()=>{void run(async()=>apply(await read()));}}>Recarregar configurações</button>
    {settings && <>
      <p><strong>Segurança:</strong> {aal==="aal2" ? "Sessão verificada em dois fatores" : "Confirme a autenticação em dois fatores para salvar."}</p>
      {aal!=="aal2" && !factor && <button type="button" className="affiliate__button" disabled={busy} onClick={prepareMfa}>Configurar ou confirmar 2FA</button>}
      {factor && <form onSubmit={verify} className="settings-form">
        {factor.qr && <><p>Escaneie o QR com seu aplicativo autenticador. Não compartilhe este QR nem os códigos.</p><img className="settings-qr" src={factor.qr} alt="QR de configuração do autenticador" /></>}
        <label>Código do autenticador<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event=>setCode(event.target.value)} /></label>
        <button className="affiliate__button" disabled={busy}>Confirmar código</button>
      </form>}
      <form className="settings-form" onSubmit={save}>
        <label>Domínio pretendido (sem https://)<input required maxLength={253} value={settings.intended_domain} onChange={event=>setSettings(old=>({...old,intended_domain:event.target.value}))}/></label>
        <label>Aviso público (opcional)<textarea rows={3} maxLength={240} value={settings.announcement} onChange={event=>setSettings(old=>({...old,announcement:event.target.value}))}/></label>
        <small>{settings.announcement.length}/240 caracteres. Apague o texto e salve para retirar o aviso.</small>
        <button className="affiliate__button" disabled={busy || aal!=="aal2"}>Salvar configurações</button>
      </form>
      <h3>Histórico de alterações</h3>
      {history.length===0 ? <p>Nenhuma alteração registrada.</p> : <ul className="settings-history">{history.map(row=><li key={row.id}><strong>{new Date(row.changed_at).toLocaleString("pt-BR")}</strong><span>Domínio: {row.previous_values.intended_domain} → {row.new_values.intended_domain}</span><span>Aviso: {row.previous_values.announcement || "(vazio)"} → {row.new_values.announcement || "(vazio)"}</span></li>)}</ul>}
    </>}
  </section>;
}
