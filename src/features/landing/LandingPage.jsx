import { useEffect } from "react";
import "./landing.css";

const tools = [
  { title: "Orçamentos", desc: "Crie propostas com serviços, valores e condições. Organize os itens e prepare o documento para impressão em PDF.", icon: "file", tag: "Documentos" },
  { title: "Planilha de custos", desc: "Registre despesas, quantidades e preços em uma tabela prática, com exportação CSV.", icon: "table", tag: "Organização" },
  { title: "Porcentagens", desc: "Calcule descontos, acréscimos e percentuais sem complicação.", icon: "percent", tag: "Cálculos" },
  { title: "Imagens para PDF", desc: "Reúna fotos e imagens em um único documento pronto para impressão.", icon: "image", tag: "Documentos" },
];
function Icon({ name, size = 22 }) {
  const paths = {
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></>,
    table: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 10v10"/></>,
    percent: <><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M19 5 5 19"/></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/></>,
    arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
function Brand() { return <a className="cfl-brand" href="/" aria-label="Central de Ferramentas — início"><span className="cfl-mark" aria-hidden="true">f<span>.</span></span><span>ferramentas<small>CENTRAL DE FERRAMENTAS</small></span></a>; }
function ProductPreview() {
  return <div className="cfl-preview" aria-label="Ilustração da área de trabalho">
    <div className="cfl-preview-top"><span>Central de Ferramentas</span><span>Exemplo de interface</span></div>
    <div className="cfl-preview-body">
      <div className="cfl-preview-nav"><strong>Espaço de trabalho</strong>{tools.map((tool,i)=><div className={i===0?"cfl-preview-active":""} key={tool.icon}><Icon name={tool.icon} size={15}/><span>{tool.title}</span></div>)}</div>
      <div className="cfl-preview-main"><span className="cfl-overline">DOCUMENTOS / ORÇAMENTOS</span><h2>Proposta de serviços</h2><div className="cfl-preview-paper"><strong>Orçamento</strong><small>Exemplo ilustrativo</small><div className="cfl-preview-rule"/><div className="cfl-preview-table"><span>Descrição</span><span>Valor</span><span>Serviço A</span><span>R$ 150,00</span><span>Serviço B</span><span>R$ 80,00</span></div><div className="cfl-preview-total"><span>Total</span><strong>R$ 230,00</strong></div></div></div>
    </div>
  </div>;
}
export default function LandingPage() {
  // Se o visitante clicar antes do rastreador montar, conserva a indicação no destino.
  const ref = new URLSearchParams(window.location.search).get("ref");
  const destination = (path) => ref ? `${path}?${new URLSearchParams({ref})}` : path;
  useEffect(() => { document.title = "Central de Ferramentas | Seu trabalho em um só lugar"; }, []);
  return <div className="cfl-page">
    <header className="cfl-header"><div className="cfl-container cfl-header-inner"><Brand/><nav aria-label="Menu de apresentação"><a href="#ferramentas">Ferramentas</a><a href={destination("/plans")}>Planos</a><a href="/?pagina=suporte">Suporte</a></nav><a className="cfl-button cfl-primary" href={destination("/home")}>Abrir plataforma <Icon name="arrow" size={17}/></a></div></header>
    <main>
      <section className="cfl-hero cfl-container" aria-labelledby="cfl-title">
        <div className="cfl-hero-copy"><p className="cfl-overline">CENTRAL DE FERRAMENTAS</p><h1 id="cfl-title">Seu trabalho.<br/><em>Em um só lugar.</em></h1><p>Crie orçamentos, organize custos, calcule valores e prepare documentos em uma plataforma feita para simplificar o seu dia a dia.</p><div className="cfl-actions"><a href={destination("/home")} className="cfl-button cfl-primary">Começar gratuitamente <Icon name="arrow" size={19}/></a><a href={destination("/plans")} className="cfl-button cfl-secondary">Conhecer os planos</a></div><div className="cfl-proof"><Icon name="check" size={17}/> Direto no navegador, sem instalar programas.</div></div>
        <ProductPreview/>
      </section>
      <section id="ferramentas" className="cfl-tools cfl-container" aria-labelledby="cfl-tools-title"><div className="cfl-section-heading"><div><p className="cfl-overline">PRODUTIVIDADE NA PRÁTICA</p><h2 id="cfl-tools-title">O essencial para o seu dia.</h2></div><p>Quatro ferramentas em uma área de trabalho, com acesso rápido e organização simples.</p></div><div className="cfl-tool-grid">{tools.map(tool=><article className="cfl-tool" key={tool.icon}><span className="cfl-tool-icon"><Icon name={tool.icon}/></span><p className="cfl-tag">{tool.tag}</p><h3>{tool.title}</h3><p>{tool.desc}</p></article>)}</div><a className="cfl-text-link" href={destination("/home")}>Explorar todas as ferramentas <Icon name="arrow" size={18}/></a></section>
      <section className="cfl-container cfl-next"><div><p className="cfl-overline">UM ESPAÇO PARA PRODUZIR</p><h2>Menos complicação.<br/>Mais foco no trabalho.</h2><p>Comece com os recursos gratuitos e conheça os recursos Premium e seu status na página de planos.</p></div><a href={destination("/home")} className="cfl-button cfl-light">Acessar ferramentas <Icon name="arrow" size={18}/></a></section>
    </main>
    <footer className="cfl-footer cfl-container"><Brand/><p>© {new Date().getFullYear()} Central de Ferramentas</p><nav aria-label="Informações legais"><a href="/?pagina=termos">Termos</a><a href="/?pagina=privacidade">Privacidade</a><a href="/?pagina=reembolso">Reembolso</a><a href="/?pagina=suporte">Suporte</a></nav></footer>
  </div>;
}
