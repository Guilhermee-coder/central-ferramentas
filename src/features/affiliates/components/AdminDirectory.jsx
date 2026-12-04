import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { formatCents } from "../core/referral.mjs";

const PAGE=25;
const date = value => value ? new Date(value).toLocaleString("pt-BR") : "—";
function usePage(rpc,params,offset,revision){
  const [state,setState]=useState({loading:true,rows:[],error:""});
  const key=JSON.stringify(params);
  useEffect(()=>{
    let alive=true,seq=0;
    async function load(){
      const id=++seq;
      setState({loading:true,rows:[],error:""});
      try{
        const {data,error}=await supabase.rpc(rpc,{...JSON.parse(key),p_offset:offset});
        if(error)throw error;
        if(alive && id===seq)setState({loading:false,rows:data??[],error:""});
      }catch(error){
        if(alive && id===seq)setState({loading:false,rows:[],error:error?.code==="42501"?"Apenas o fundador com 2FA verificado pode consultar esta área. Confirme o 2FA em Configurações.":"Não foi possível consultar os dados. Confira a migração 05 e a conexão."});
      }
    }
    void load();
    const {data}=supabase.auth.onAuthStateChange(event=>{
      if(["SIGNED_OUT","SIGNED_IN","TOKEN_REFRESHED","MFA_CHALLENGE_VERIFIED"].includes(event)){
        ++seq;setState({loading:true,rows:[],error:""});setTimeout(()=>{if(alive)void load();},0);
      }
    });
    return ()=>{alive=false;data.subscription.unsubscribe();};
  },[rpc,key,offset,revision]);
  return state;
}
function Pager({offset,setOffset,hasNext,loading}){return <div className="admin-pager"><button type="button" className="affiliate__button affiliate__button--outline" disabled={offset===0||loading} onClick={()=>setOffset(v=>Math.max(0,v-PAGE))}>Anterior</button><span>Página {Math.floor(offset/PAGE)+1}</span><button type="button" className="affiliate__button affiliate__button--outline" disabled={!hasNext||loading} onClick={()=>setOffset(v=>v+PAGE)}>Próxima</button></div>;}
export function AdminUsers(){
  const [draft,setDraft]=useState("");const [search,setSearch]=useState("");const [offset,setOffset]=useState(0);const [revision,setRevision]=useState(0);
  const {rows,loading,error}=usePage("admin_user_directory",{p_search:search},offset,revision);
  return <section className="affiliate__panel"><h2>Usuários</h2><p>Consulta protegida por 2FA. E-mails mascarados; Premium inclui acessos de cortesia. Nenhuma alteração de conta nesta tela.</p>
  <form className="admin-search" onSubmit={e=>{e.preventDefault();setOffset(0);setSearch(draft.trim());setRevision(v=>v+1);}}><label>Buscar por e-mail ou ID<input value={draft} maxLength={120} onChange={e=>setDraft(e.target.value)} placeholder="Pesquisar conta" /></label><button className="affiliate__button">Pesquisar</button></form>
  {loading?<p role="status">Consultando…</p>:error?<p role="alert">{error}</p>:rows.length===0?<p>Nenhuma conta encontrada.</p>:<div className="affiliate__table-scroll"><table className="affiliate__table"><thead><tr><th>Conta</th><th>Cadastro</th><th>Plano</th><th>Parceiro</th></tr></thead><tbody>{rows.slice(0,PAGE).map(r=><tr key={r.account_id}><td>{r.email_masked}<small className="admin-id">{r.account_id}</small></td><td>{date(r.registered_at)}</td><td>{r.is_premium?"Premium":"Free"}</td><td>{r.is_partner?"Sim":"Não"}</td></tr>)}</tbody></table></div>}
  {!error&&<Pager offset={offset} setOffset={setOffset} hasNext={rows.length>PAGE} loading={loading}/>}</section>;
}
export function AdminPartnerHistory({code}){
  const [offset,setOffset]=useState(0);const [revision,setRevision]=useState(0);
  const {rows,loading,error}=usePage("admin_partner_referrals",{p_code:code},offset,revision);
  return <section className="affiliate__panel"><h2>Indicações de {code}</h2><p>Histórico de registros, inclusive testes. Não representa saldo bancário nem autoriza repasses.</p><button type="button" className="affiliate__button affiliate__button--outline" onClick={()=>setRevision(v=>v+1)}>Atualizar histórico</button>
  {loading?<p role="status">Consultando…</p>:error?<p role="alert">{error}</p>:rows.length===0?<p>Nenhuma indicação registrada.</p>:<div className="affiliate__table-scroll"><table className="affiliate__table"><thead><tr><th>Registro</th><th>Em análise</th><th>Disponível</th><th>Pago</th><th>Estornado</th></tr></thead><tbody>{rows.slice(0,PAGE).map(r=><tr key={r.referral_id}><td>{date(r.registered_at)}</td>{["pending_cents","available_cents","paid_cents","reversed_cents"].map(k=><td key={k}>{formatCents(r[k])}</td>)}</tr>)}</tbody></table></div>}
  {!error&&<Pager offset={offset} setOffset={setOffset} hasNext={rows.length>PAGE} loading={loading}/>}</section>;
}
