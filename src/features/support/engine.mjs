import { TOPICS, TOPIC_BY_ID, STARTERS } from './knowledge.mjs';
export const MAX_INPUT = 300;
const STOP = new Set('a o os as um uma uns umas de da do das dos em no na nos nas para pra por com sem e ou que qual quais como meu minha meus minhas eu voce voces me se isto isso esse essa esta este tem quero queria preciso pode poderia fazer faço consigo site plataforma'.split(' '));
const ALIASES = new Map(Object.entries({orcamentos:'orcamento',propostas:'proposta',pdfs:'pdf',planilhas:'planilha',fotos:'foto',imagens:'imagem',afiliados:'afiliado',parceiros:'parceiro',comissoes:'comissao',indicacoes:'indicacao',modelos:'modelo',cores:'cor',gratis:'gratuito',logar:'login',loguei:'login',email:'email',gmai:'email',zap:'contato',cll:'celular',cel:'celular',baixei:'baixar',baixando:'baixar',baixou:'baixar',pagto:'pagamento',pct:'porcentagem',porcentagens:'porcentagem',erros:'erro',senhas:'senha',salvei:'salvar',salvando:'salvar',cadastrei:'cadastro',cadastrando:'cadastro',infinito:'ilimitado',ilimitados:'ilimitado',limites:'limite',tentativa:'tentativas',pago:'pagamento',paguei:'pagamento',pagar:'pagamento',travou:'travando',travamento:'travando'}));
export function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/e[ -]mail/g,'email').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}
function words(value) { return normalize(value).split(' ').filter(Boolean).filter(t=>!STOP.has(t)).map(t=>ALIASES.get(t)??t); }
function withinOne(a,b) {
  if(a===b)return true;
  if(Math.abs(a.length-b.length)>1 || Math.min(a.length,b.length)<5)return false;
  let i=0,j=0,edits=0;
  while(i<a.length&&j<b.length){ if(a[i]===b[j]){i++;j++;continue;} if(++edits>1)return false; if(a.length>=b.length)i++; if(b.length>=a.length)j++; }
  return edits+(a.length-i)+(b.length-j)<=1;
}
const indexed = TOPICS.map(t=>({...t, indexedPhrases:t.phrases.map(p=>({raw:normalize(p),tokens:words(p)})), keys:[...new Set(t.words.flatMap(words))]}));
function score(query,tokens,topic) {
  let best=0;
  for(const p of topic.indexedPhrases){
    if((' '+query+' ').includes(' '+p.raw+' '))best=Math.max(best,20+Math.min(10,p.raw.split(" ").length*2));
    else if(p.tokens.length>=2){
      const hits=p.tokens.filter(k=>tokens.includes(k)).length;
      if(hits===p.tokens.length)best=Math.max(best,10+Math.min(6,hits*2));
      else if(hits===p.tokens.length-1 && p.tokens.every(k=>tokens.some(w=>withinOne(w,k))))best=Math.max(best,8+Math.min(4,hits*2));
    }
  }
  const exact=topic.keys.filter(k=>tokens.includes(k)).length;
  const fuzzy=topic.keys.filter(k=>!tokens.includes(k)&&tokens.some(w=>withinOne(w,k))).length;
  return best+Math.min(7,exact*3)+Math.min(2,fuzzy*2);
}
export function containsSensitive(value) {
  const text=String(value??'');
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)
    || /(?:\d[ .()-]*){11,}/.test(text)
    || /\b(?:sk_(?:live|test)_|sb_secret_|eyJ[A-Za-z0-9_-]{12,})/i.test(text)
    || /\b(?:minha senha|meu token|meu c[oó]digo|meu cpf|senha|token|api key|cpf)\s*[:=]\s*\S/i.test(text);
}
function answer(id){const t=TOPIC_BY_ID.get(id);return {kind:'answer',id:t.id,text:t.answer,actions:t.actions,suggestions:t.related};}
export function respond(input, previousId=null) {
  const raw=String(input??'').trim();
  if(!raw)return {kind:'empty',text:'Digite uma dúvida ou escolha um assunto abaixo.',actions:[],suggestions:STARTERS};
  if(containsSensitive(raw))return {kind:'private',text:'Por segurança, não inclua informações pessoais, credenciais ou números de documentos aqui. Reformule sua dúvida sem esses dados. Se precisar tratar de uma situação específica da sua conta, use o suporte oficial.',actions:['support'],suggestions:['security','human']};
  const q=normalize(raw.slice(0,MAX_INPUT));
  if(/^(oi|ola|opa|e ai|bom dia|boa tarde|boa noite|oi tudo bem|ola tudo bem)[ ]*$/.test(q))return {kind:'greeting',text:'Olá! Posso explicar as ferramentas, a conta, os PDFs, os planos e o programa de parceiros. O que você gostaria de saber?',actions:[],suggestions:STARTERS};
  if(/^(obrigad[oa]|valeu|vlw|obg|agradecido|resolveu|deu certo|funcionou|show|beleza|ok|perfeito|entendi)( muito)?$/.test(q))return {kind:'thanks',text:'Que bom! Se precisar de mais alguma orientação, escolha um assunto ou escreva outra pergunta.',actions:[],suggestions:STARTERS};
  if(/^(nao|ainda nao|nao resolveu|nao funcionou|continua|continua com erro|mesmo erro)$/.test(q)&&previousId)return {kind:'followup',text:'Entendi que o problema continua. O próximo passo é falar com o atendimento, informando a ferramenta e a mensagem de erro. Não envie informações confidenciais.',actions:['support','email'],suggestions:['human']};
  if(/^(quanto custa|qual o valor|quanto e|quanto por mes)$/.test(q))return answer('premium');
  if(/^(e o limite|qual o limite|quantos por mes|e a cota)$/.test(q)&&['pdf','images','pdf-error','free','quota'].includes(previousId))return answer('quota');
  if(/^(e quanto|quanto ganho|qual a porcentagem)$/.test(q)&&['partners','referral','commission','withdraw'].includes(previousId))return answer('commission');
  const tokens=[...new Set(words(q))];
  const ranked=indexed.map(t=>({id:t.id,score:score(q,tokens,t)})).sort((a,b)=>b.score-a.score);
  const [first,second]=ranked;
  if(first.score>=6 && first.score-second.score>=2)return answer(first.id);
  if(first.score>=3){const suggestions=ranked.filter(t=>t.score>=3&&t.score>=first.score-4).slice(0,4).map(t=>t.id);return {kind:'clarify',text:'Encontrei alguns assuntos que podem ajudar. Qual destas opções corresponde melhor à sua dúvida?',actions:[],suggestions};}
  return {kind:'unknown',text:'Ainda não encontrei uma resposta confiável para essa pergunta. Posso orientar sobre a Central de Ferramentas, mas não consultar a internet ou sua conta. Tente descrever qual ferramenta está usando e o que deseja fazer, ou fale com o suporte.',actions:['support'],suggestions:STARTERS};
}
export function topicResponse(id){return TOPIC_BY_ID.has(id)?answer(id):respond('');}
