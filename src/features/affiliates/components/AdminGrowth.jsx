import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import "./admin-growth.css";

const series = [["new_users", "Usuários", "#285eb8"], ["new_partners", "Parceiros", "#087d72"], ["new_referrals", "Indicações", "#8055b1"]];
const fmt = new Intl.NumberFormat("pt-BR");
const shortDate = value => value.slice(8,10) + "/" + value.slice(5,7);
export default function AdminGrowth({ revision }) {
  const [days,setDays] = useState(7);
  const [metric,setMetric] = useState("new_users");
  const [data,setData] = useState({ rows:null, error:false, at:null });
  useEffect(()=>{
    let alive=true, seq=0;
    setData({rows:null,error:false,at:null});
    async function load(){
      const id=++seq;
      try {
        const result=await supabase.rpc("admin_daily_growth",{p_days:days});
        if(result.error || !Array.isArray(result.data) || result.data.length!==days) throw new Error("analytics_unavailable");
        if(alive && seq===id) setData({rows:result.data,error:false,at:new Date()});
      } catch { if(alive && seq===id) setData({rows:null,error:true,at:null}); }
    }
    void load();
    const timer=setInterval(()=>{if(!document.hidden) void load();},30000);
    return ()=>{alive=false;clearInterval(timer);};
  },[days,revision]);
  const rows=data.rows;
  const selected=series.find(([key])=>key===metric);
  const peak=rows ? Math.max(1,...rows.map(row=>Number(row[metric]))) : 1;
  return <section className="affiliate__panel admin-growth" aria-label="Crescimento da plataforma">
    <div className="growth-heading"><div><h2>Crescimento da plataforma</h2><p>Novos registros por dia · horário da Bahia</p></div><label>Período<select value={days} onChange={e=>{setData({rows:null,error:false,at:null});setDays(Number(e.target.value));}}><option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option></select></label></div>
    {data.error ? <p role="alert">Estatísticas indisponíveis. Confira a migração 07 e a sessão administrativa.</p> : !rows ? <p role="status">Carregando estatísticas…</p> : <>
      <div className="growth-totals">{series.map(([key,label,color])=><button type="button" key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}><span className="growth-dot" style={{background:color}}/><span>{label}</span><strong>{fmt.format(rows.reduce((sum,row)=>sum+Number(row[key]),0))}</strong></button>)}</div>
      <h3>{selected[1]} por dia</h3>
      <div className="growth-scroll"><div className="growth-bars" style={{gridTemplateColumns:`repeat(${rows.length}, minmax(38px, 1fr))`}} role="img" aria-label={`Gráfico de ${selected[1].toLowerCase()} por dia. Dados completos na tabela abaixo.`}>
      {rows.map(row=><div className="growth-column" key={row.day}><span className="growth-value">{fmt.format(Number(row[metric]))}</span><div className="growth-track"><div className="growth-bar" style={{height:`${Number(row[metric])/peak*100}%`,background:selected[2]}}/></div><span className="growth-date">{shortDate(row.day)}</span></div>)}
      </div></div>
      <details><summary>Ver dados por dia</summary><div className="affiliate__table-scroll"><table className="affiliate__table"><thead><tr><th>Data</th>{series.map(([key,label])=><th key={key}>{label}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.day}><td>{shortDate(row.day)}</td>{series.map(([key])=><td key={key}>{fmt.format(Number(row[key]))}</td>)}</tr>)}</tbody></table></div></details>
      <p className="growth-note">Inclui registros de teste ainda existentes. O dia atual pode estar incompleto. Atualização a cada 30 segundos com a aba aberta · {data.at?.toLocaleTimeString("pt-BR")}</p>
    </>}
  </section>;
}
