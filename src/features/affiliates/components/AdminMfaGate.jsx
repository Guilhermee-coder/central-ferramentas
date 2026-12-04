import { useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import "../../settings/settings.css";

function requireData(result) { if (result.error) throw result.error; return result.data; }
export default function AdminMfaGate({onVerified}) {
  const [factor,setFactor]=useState(null);
  const [code,setCode]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function prepare() {
    setBusy(true);setMessage("");
    try {
      const factors=requireData(await supabase.auth.mfa.listFactors());
      const existing=factors.totp?.[0];
      if(existing) {setFactor({id:existing.id});return;}
      const data=requireData(await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:`Central administrativa ${Date.now()}`}));
      const qr=data.totp.qr_code;
      setFactor({id:data.id,qr:typeof qr==="string" && qr.startsWith("data:image/svg+xml;utf-8,") ? "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(qr.slice(qr.indexOf(",")+1)) : null,newFactor:true});
    } catch {setMessage("Não foi possível preparar a autenticação. Confira sua sessão e os fatores cadastrados.");} finally {setBusy(false);}
  }
  async function verify(e) {
    e.preventDefault();setBusy(true);setMessage("");
    try {
      requireData(await supabase.auth.mfa.challengeAndVerify({factorId:factor.id,code}));
      const assurance=requireData(await supabase.auth.mfa.getAuthenticatorAssuranceLevel());
      if(assurance.currentLevel!=="aal2") throw new Error("mfa_required");
      setFactor(null);setCode("");onVerified();
    } catch {setCode("");setMessage("Não foi possível verificar o código. Confira o autenticador e tente novamente.");} finally {setBusy(false);}
  }
  return <section className="affiliate__panel settings-panel"><h2>Verificação administrativa</h2>
    <p>Confirme a autenticação em dois fatores para consultar os dados administrativos.</p>
    {message && <p role="alert">{message}</p>}
    {!factor && <button type="button" className="affiliate__button" disabled={busy} onClick={prepare}>Confirmar ou configurar 2FA</button>}
    {factor && <form className="settings-form" onSubmit={verify}>
      {factor.qr && <><p>Escaneie o QR no seu aplicativo autenticador. Não compartilhe o QR nem os códigos.</p><img className="settings-qr" src={factor.qr} alt="QR do autenticador"/></>}
      {factor.newFactor && !factor.qr && <p>Não foi possível exibir o QR. Não compartilhe informações do autenticador; confira o cadastro antes de continuar.</p>}
      <label>Código do autenticador<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value)}/></label>
      <button className="affiliate__button" disabled={busy}>Verificar e acessar</button>
    </form>}
  </section>;
}
