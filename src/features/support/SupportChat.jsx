import { useEffect, useId, useRef, useState } from 'react';
import { ACTIONS, STARTERS, SUPPORT_EMAIL, TOPIC_BY_ID } from './knowledge.mjs';
import { MAX_INPUT, containsSensitive, topicResponse } from './engine.mjs';
import { CATEGORIES, GUIDES, guideStep, advanceGuide, searchArticles, contextualResponse } from './guides.mjs';
import './support-chat.css';

const ICONS = {
  file:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></>,
  user:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  star:<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>,
  people:<><circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v1"/></>,
  tool:<><path d="M4 12v-2a8 8 0 0 1 16 0v2M4 12h3v7H4a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zm16 0h-3v7h3a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2zM17 19c0 2-2 3-5 3"/></>,
  search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  chevron:<path d="m9 6 6 6-6 6"/>,
  back:<path d="m15 6-6 6 6 6"/>,
  chat: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/><path d="M9 11.5h.01M12.5 11.5h.01M16 11.5h.01" strokeWidth="2.5"/></>,
  close:<path d="m6 6 12 12M18 6 6 18"/>,
  send:<><path d="m22 2-7 20-4-9-9-4 20-7z"/><path d="M22 2 11 13"/></>,
  bot:<><rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 7V3m-2 0h4M1 12h3m16 0h3M9 12h.01M15 12h.01M9 16h6"/></>,
  reset:<><path d="M3 12a9 9 0 1 1 2.6 6.4M3 12V5m0 7h7"/></>,
  shield:<><path d="m12 22 1-.5c4-2.2 7-5.2 7-9.5V5l-8-3-8 3v7c0 4.3 3 7.3 7 9.5z"/><path d="m9 12 2 2 4-4"/></>,
  arrow:<path d="M7 17 17 7M7 7h10v10"/>,
  thumb:<><path d="M7 10v10H3V10zm0 9h10a2 2 0 0 0 2-1.6l2-7A2 2 0 0 0 19 8h-5l1-4c.2-1-1-2-2-2l-6 8"/></>,
};
function Icon({name,size=20}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>;}
const greeting = {id:0,role:'assistant',text:'Olá! Sou o assistente virtual da Central de Ferramentas. Posso ajudar com orçamentos, PDFs, conta, planos e parceiros. Escolha um assunto ou escreva sua dúvida.',actions:[],suggestions:STARTERS};
const MAX_MESSAGES = 60;
function ActionLinks({actions}) {
  if(!actions?.length)return null;
  return <div className="cf-help-actions">{actions.map(key=>ACTIONS[key]).filter(Boolean).map(action=><a key={action.href} href={action.href} {...(action.external?{target:'_blank',rel:'noopener noreferrer'}:{})}>{action.label}<Icon name="arrow" size={13}/></a>)}</div>;
}
export default function SupportChat() {
  const [open,setOpen]=useState(false);
  const [view,setView]=useState('home');
  const [category,setCategory]=useState(null);
  const [search,setSearch]=useState('');
  const [messages,setMessages]=useState([greeting]);
  const [draft,setDraft]=useState('');
  const [feedback,setFeedback]=useState({});
  const [copied,setCopied]=useState('');
  const counter=useRef(1);
  const previous=useRef(null);
  const launcher=useRef(null);
  const input=useRef(null);
  const end=useRef(null);
  const heading=useRef(null);
  const panelId=useId();
  const headingId=useId();
  const latest=messages.at(-1);
  const filtered=search.trim()?searchArticles(search):[];
  const activeCategory=CATEGORIES.find(c=>c.id===category);
  useEffect(()=>{if(open){if(view==='chat')input.current?.focus();else heading.current?.focus();}},[open,view]);
  useEffect(()=>{if(open&&view==='chat'){end.current?.scrollIntoView({block:'nearest',behavior:'instant'});}},[open,view,messages]);
  function close(){setOpen(false);requestAnimationFrame(()=>launcher.current?.focus());}
  function reset(){previous.current=null;setMessages([greeting]);setFeedback({});setDraft('');setCopied('');setSearch('');setCategory(null);setView('home');}
  function append(response,userText){
    if(!response)return;
    if(response.id)previous.current=response.id;
    const user=userText?{id:counter.current++,role:'user',text:response.kind==='private'?'[Informação confidencial omitida]':userText}:null;
    const bot={...response,id:counter.current++,role:'assistant',topicId:response.id};
    setMessages(old=>[...old,...(user?[user]:[]),bot].slice(-MAX_MESSAGES));
    setDraft('');setCopied('');setView('chat');
  }
  function send(event){event.preventDefault();const text=draft.trim();if(!text)return;append(contextualResponse(text,previous.current),text);}
  function select(id){const t=TOPIC_BY_ID.get(id);if(t){const response=topicResponse(id);append({...response,title:t.title,offerGuide:GUIDES[id]?id:undefined},t.title);}}
  function choose(message,choice){if(message.id!==latest?.id)return;append(advanceGuide(message.guide.id,message.guide.index,choice.value),choice.label);}
  function rate(id,value){if(feedback[id])return;setFeedback(old=>({...old,[id]:value}));if(value==='no'){
    const msg=messages.find(m=>m.id===id);const guide=msg?.topicId&&guideStep(msg.topicId);
    append(guide||{kind:'handoff',text:'A resposta não resolveu? Envie mais detalhes sem dados pessoais ou fale com o atendimento humano.',actions:['support','email'],suggestions:['human']});
  }}
  async function copyEmail(){try{await navigator.clipboard.writeText(SUPPORT_EMAIL);setCopied('E-mail copiado.');}catch{setCopied(`Copie manualmente: ${SUPPORT_EMAIL}`);}}
  const articleList=(topics)=> <div className="cf-help-articles">{topics.map(t=><button type="button" key={t.id} onClick={()=>select(t.id)}><Icon name="file" size={17}/><span>{t.title}</span><Icon name="chevron" size={16}/></button>)}</div>;
  return <div className="cf-help" onKeyDown={e=>{if(open&&e.key==='Escape'){e.stopPropagation();close();}}}>
    {open&&<section id={panelId} className="cf-help-panel cf-help-pro" role="dialog" aria-modal="false" aria-labelledby={headingId}>
      <header className="cf-help-header">
        <div className="cf-help-avatar"><Icon name="chat" size={25}/></div>
        <div className="cf-help-heading"><h2 id={headingId}>Central de ajuda</h2><p>Central de Ferramentas</p></div>
        <button type="button" className="cf-help-icon" aria-label="Nova conversa" title="Nova conversa" onClick={reset}><Icon name="reset" size={19}/></button>
        <button type="button" className="cf-help-icon" aria-label="Fechar atendimento" title="Fechar" onClick={close}><Icon name="close" size={22}/></button>
      </header>
      <div className="cf-help-nav" aria-label="Navegação do atendimento">
        <button type="button" aria-pressed={view==='home'} onClick={()=>{setView('home');setCategory(null);}}><Icon name="file" size={16}/> Ajuda</button>
        <button type="button" aria-pressed={view==='chat'} onClick={()=>setView('chat')}><Icon name="chat" size={16}/> Conversa {messages.length>1&&<span className="cf-help-dot"/>}</button>
        <button type="button" aria-pressed={view==='contact'} onClick={()=>setView('contact')}><Icon name="tool" size={16}/> Contato</button>
      </div>
      {view==='home'&&<div className="cf-help-home cf-help-scroll">
        <div className="cf-help-intro"><span className="cf-help-eyebrow">CENTRAL DE ATENDIMENTO</span><h3 ref={heading} tabIndex={-1}>Como podemos ajudar?</h3><p>Encontre orientações sobre a plataforma ou converse com nosso assistente automático.</p></div>
        <button className="cf-help-primary" type="button" onClick={()=>setView('chat')}><Icon name="chat" size={21}/><span><strong>Conversar com o assistente</strong><small>Respostas automáticas sobre o site</small></span><Icon name="chevron" size={18}/></button>
        <label className="cf-help-search"><Icon name="search" size={18}/><input value={search} onChange={e=>{setSearch(e.target.value);setCategory(null);}} maxLength={120} placeholder="Buscar na central de ajuda" aria-label="Buscar artigos de ajuda"/>{search&&<button type="button" aria-label="Limpar busca" onClick={()=>setSearch('')}><Icon name="close" size={17}/></button>}</label>
        {search.trim()?<><h4>Resultados da busca</h4>{containsSensitive(search)?<p className="cf-help-empty">Não inclua dados pessoais ou credenciais na busca.</p>:filtered.length?articleList(filtered):<p className="cf-help-empty">Nenhum artigo encontrado. Tente outra palavra ou abra a conversa.</p>}</>:activeCategory?<><button type="button" className="cf-help-back" onClick={()=>setCategory(null)}><Icon name="back" size={15}/> Todos os assuntos</button><h4>{activeCategory.title}</h4>{articleList(activeCategory.topics.map(id=>TOPIC_BY_ID.get(id)).filter(Boolean))}</>:<><h4>Explore por assunto</h4><div className="cf-help-categories">{CATEGORIES.map(c=><button key={c.id} type="button" onClick={()=>setCategory(c.id)}><span className="cf-help-category-icon"><Icon name={c.icon} size={20}/></span><span><strong>{c.title}</strong><small>{c.description}</small></span><Icon name="chevron" size={17}/></button>)}</div></>}
      </div>}
      {view==='contact'&&<div className="cf-help-home cf-help-scroll"><div className="cf-help-intro"><span className="cf-help-eyebrow">ATENDIMENTO HUMANO</span><h3 ref={heading} tabIndex={-1}>Fale com a equipe</h3><p>O contato é realizado por e-mail. Este chat não encaminha mensagens automaticamente nem informa o prazo de resposta.</p></div><div className="cf-help-contact"><Icon name="tool" size={26}/><strong>Suporte oficial</strong><span>{SUPPORT_EMAIL}</span><ActionLinks actions={['email','support']}/><button type="button" className="cf-help-outline" onClick={copyEmail}>Copiar endereço de e-mail</button>{copied&&<p role="status">{copied}</p>}</div><h4>O que incluir no e-mail</h4><ol className="cf-help-checklist"><li>Qual ferramenta você está utilizando.</li><li>O que aconteceu e o que esperava que acontecesse.</li><li>Seu navegador e as etapas que tentou.</li></ol><p className="cf-help-empty">Não envie senhas, códigos de segurança ou documentos de clientes.</p></div>}
      {view==='chat'&&<>
      <div className="cf-help-notice"><Icon name="shield" size={16}/><span>Assistente automático · Conversa local, sem acesso à sua conta. Não envie dados pessoais.</span></div>
      <div className="cf-help-log" role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversa">
        {messages.map(message=><div key={message.id} className={`cf-help-message cf-help-message--${message.role}`}>
          {message.role==='assistant'&&<div className="cf-help-mini-avatar"><Icon name="bot" size={17}/></div>}
          <div className="cf-help-message-body">
            <span className="cf-help-speaker">{message.role==='assistant'?'Assistente automático':'Você'}</span>
            <div className="cf-help-bubble">
              {message.guide&&<div className="cf-help-step"><span>{message.guide.title}</span><small>Etapa {message.guide.index+1} de {message.guide.total}</small><div className="cf-help-progress"><i style={{width:`${(message.guide.index+1)/message.guide.total*100}%`}}/></div></div>}
              {message.title&&<strong className="cf-help-answer-title">{message.title}</strong>}{message.text}<ActionLinks actions={message.actions}/>
              {message.id===latest?.id&&message.offerGuide&&<button type="button" className="cf-help-guide-button" onClick={()=>append(guideStep(message.offerGuide),'Iniciar diagnóstico')}>Iniciar diagnóstico <Icon name="chevron" size={16}/></button>}
              {message.id===latest?.id&&message.choices&&<div className="cf-help-choice-list">{message.choices.map(choice=><button type="button" key={choice.value} onClick={()=>choose(message,choice)}>{choice.label}<Icon name="chevron" size={15}/></button>)}</div>}
              {message.id===latest?.id&&message.nextGuide&&<button type="button" className="cf-help-guide-button" onClick={()=>append(guideStep(message.nextGuide.id,message.nextGuide.index),'Continuar')}>Continuar diagnóstico <Icon name="chevron" size={16}/></button>}
            </div>
            {message.id===latest?.id&&message.role==='assistant'&&message.kind==='answer'&&<div className="cf-help-feedback">{feedback[message.id]?<span>Obrigado pelo retorno.</span>:<><span>Esta orientação foi útil?</span><button type="button" onClick={()=>rate(message.id,'yes')}>Sim</button><button type="button" onClick={()=>rate(message.id,'no')}>Não</button></>}</div>}
          </div>
        </div>)}
        {latest?.suggestions?.length>0&&<div className="cf-help-suggestions"><span>ASSUNTOS SUGERIDOS</span><div>{latest.suggestions.map(id=>TOPIC_BY_ID.get(id)).filter(Boolean).map(t=><button type="button" key={t.id} onClick={()=>select(t.id)}>{t.title}</button>)}</div></div>}
        <div ref={end}/>
      </div>
      <div className="cf-help-bottom">
        <form className="cf-help-form" onSubmit={send}>
          <label className="cf-help-sr" htmlFor={`${panelId}-input`}>Sua pergunta</label>
          <textarea id={`${panelId}-input`} ref={input} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Escreva sua dúvida…" rows={2} maxLength={MAX_INPUT} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(e);}}}/>
          <button type="submit" className="cf-help-send" disabled={!draft.trim()} aria-label="Enviar pergunta"><Icon name="send" size={21}/></button>
        </form>
        <div className="cf-help-meta"><span>{draft.length}/{MAX_INPUT}</span><button type="button" onClick={()=>setView('contact')}>Atendimento humano</button></div>
      </div></>}
      {view!=='chat'&&<footer className="cf-help-footer"><Icon name="shield" size={14}/> Atendimento automático · <a href="/?pagina=privacidade">Privacidade</a></footer>}
    </section>}
    <button ref={launcher} type="button" className="cf-help-launcher" aria-label={open?'Fechar assistente virtual':'Abrir assistente virtual'} aria-expanded={open} aria-controls={open?panelId:undefined} onClick={()=>open?close():setOpen(true)}><Icon name={open?'close':'chat'} size={25}/><span>{open?'Fechar':'Ajuda'}</span></button>
  </div>;
}
