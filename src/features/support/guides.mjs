import { TOPICS, TOPIC_BY_ID } from './knowledge.mjs';
import { normalize, containsSensitive, respond } from './engine.mjs';

export const CATEGORIES = Object.freeze([
  { id:'tools', title:'Ferramentas e documentos', description:'Orçamentos, PDFs, planilhas e cálculos', icon:'file', topics:['tools','budget','pdf','pdf-error','quota','images','sheet','calculator','local'] },
  { id:'account', title:'Minha conta e segurança', description:'Login, cadastro e privacidade', icon:'user', topics:['login','signup','password','login-error','security','privacy'] },
  { id:'premium', title:'Planos e Premium', description:'Recursos, pagamentos e cancelamento', icon:'star', topics:['free','premium','billing','premium-error','brand','cloud','catalog','refund'] },
  { id:'partners', title:'Programa de parceiros', description:'Indicações, comissões e regras', icon:'people', topics:['partners','referral','commission','withdraw'] },
  { id:'technical', title:'Suporte técnico', description:'Erros, compatibilidade e atendimento', icon:'tool', topics:['site-error','mobile','terms','human'] },
]);

// Each guide is deterministic, does not query accounts, and has a bounded path.
export const GUIDES = Object.freeze({
  'pdf-error': {title:'Resolver um problema de PDF', steps:[
    {title:'Verifique o acesso', text:'Confirme que está conectado à conta correta e que a ferramenta indica disponibilidade de exportação. Se a cota estiver esgotada, não tente exportar novamente.', options:[['ok','Tenho acesso à exportação'],['quota','Minha cota acabou'],['login-error','Não consigo entrar']]},
    {title:'Confira a janela de impressão', text:'Se já solicitou a exportação, veja se apareceu a janela de impressão. Caso apareça, selecione Salvar como PDF e confira a prévia e o tamanho do papel. Evite solicitar novas exportações repetidamente.', options:[['ok','A janela abriu'],['browser','A janela não abriu'],['preview','O documento está cortado ou vazio']]},
    {title:'Salve o arquivo', text:'Na janela de impressão, escolha Salvar como PDF e confirme o destino. Verifique se o arquivo foi criado na pasta selecionada.', options:[['done','Consegui salvar'],['human','Ainda não consegui']]},
  ]},
  'login-error': {title:'Recuperar acesso à conta',steps:[
    {title:'Identifique o método de acesso',text:'Qual método você utiliza normalmente para entrar na Central de Ferramentas?',options:[['google','Continuar com Google'],['password','E-mail e senha'],['signup','Ainda não tenho conta']]},
    {title:'Teste o acesso novamente',text:'Verifique sua conexão e utilize o mesmo método usado no cadastro. Nunca informe senha ou código de autenticação neste chat.',options:[['done','Consegui entrar'],['human','O erro continua']]},
  ]},
  'premium-error': {title:'Verificar o acesso Premium',steps:[
    {title:'Confira a conta',text:'Confirme que está conectado à mesma conta em que o Premium foi liberado. O assistente não consegue consultar sua assinatura.',options:[['ok','Estou na conta correta'],['login','Preciso entrar na conta correta']]},
    {title:'Atualize a situação',text:'Abra a página de Planos e utilize a opção de atualizar a situação da assinatura, se disponível. Não faça outra compra para tentar resolver.',options:[['done','O Premium apareceu'],['human','Ainda está bloqueado']]},
  ]},
  'site-error': {title:'Resolver erros de carregamento',steps:[
    {title:'Proteja seus trabalhos',text:'Se houver um rascunho aberto, preserve uma cópia antes de fechar a página ou limpar dados do navegador.',options:[['ok','Já protegi meu trabalho'],['local','Preciso entender os rascunhos']]},
    {title:'Verifique o navegador',text:'Confira a conexão, atualize a página e, se necessário, abra o site em outro navegador atualizado. Não limpe dados do site sem ter uma cópia dos trabalhos.',options:[['done','O site voltou a funcionar'],['human','O problema permanece']]},
  ]},
  'referral': {title:'Verificar um link de indicação',steps:[
    {title:'Confira o endereço',text:'Abra o painel de parceiros e copie o link oficial completo. Não altere o código ou os parâmetros do endereço.',options:[['ok','Copiei o link oficial'],['partners','Não encontro meu painel']]},
    {title:'Confira a indicação',text:'O painel registra indicações elegíveis após o fluxo de cadastro. Uma visita isolada não garante uma indicação. Não use contas próprias para gerar comissões.',options:[['done','Entendi'],['human','Minha indicação não aparece']]},
  ]},
});

const BRANCHES = {
  browser:{text:'Confirme se o navegador permite abrir a janela de impressão e se está atualizado. Se o problema persistir, fale com o suporte sem repetir várias solicitações de PDF.',actions:['support'],suggestions:['mobile','human']},
  preview:{text:'Confira a prévia, a escala, as margens e o formato do papel. Se o conteúdo continuar ausente, informe ao suporte qual ferramenta está usando e o navegador. Não envie documentos de clientes.',actions:['support'],suggestions:['human']},
  google:{text:'Use Continuar com Google e selecione a mesma conta utilizada no cadastro. Caso o navegador solicite autorização, confira se está no site oficial. Volte ao teste de acesso depois.',actions:['home'],suggestions:[]},
};
export function guideStep(id,index=0){
  const guide=Object.hasOwn(GUIDES,id)?GUIDES[id]:null;
  if(!guide||!Number.isInteger(index)||index<0||index>=guide.steps.length)return null;
  const step=guide.steps[index];
  return {kind:'guide',id,text:step.text,title:step.title,guide:{id,index,total:guide.steps.length,title:guide.title},choices:step.options.map(([value,label])=>({value,label})),actions:[],suggestions:[]};
}
export function advanceGuide(id,index,choice){
  const current=guideStep(id,index);
  if(!current?.choices.some(c=>c.value===choice))return null;
  if(choice==='done')return {kind:'resolved',text:'Ótimo. Este guia foi concluído. Se precisar, você pode consultar outro assunto na central de ajuda.',actions:[],suggestions:['tools','human']};
  if(choice==='ok')return guideStep(id,index+1);
  if(choice==='human')return {kind:'handoff',text:'O próximo passo é o atendimento humano por e-mail. Informe o problema e quais etapas já tentou. Não envie credenciais ou informações pessoais desnecessárias.',actions:['email','support'],suggestions:[]};
  if(Object.hasOwn(BRANCHES,choice)){
    const next=choice==='google'?guideStep(id,index+1):null;
    return {...BRANCHES[choice],kind:'guide-branch', ...(next?{nextGuide:{id,index:index+1}}:{})};
  }
  const topic=TOPIC_BY_ID.get(choice);
  return topic?{kind:'answer',id:topic.id,title:topic.title,text:topic.answer,actions:topic.actions,suggestions:topic.related}:null;
}
export function searchArticles(query){
  if(containsSensitive(query))return [];
  const normalized=normalize(query).slice(0,120);
  const tokens=normalized.split(' ').filter(t=>t.length>2&&!['como','para','com','que','uma','meu','minha','dos','das'].includes(t));
  if(!tokens.length)return [];
  return TOPICS.map(t=>{
    const title=normalize(t.title), phrases=normalize(t.phrases.join(' ')), keys=normalize(t.words.join(' '));
    let score=title.includes(normalized)?18:0;
    for(const token of new Set(tokens))score+=(title.includes(token)?5:0)+(keys.includes(token)?3:0)+(phrases.includes(token)?2:0);
    return {topic:t,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,8).map(x=>x.topic);
}
export function contextualResponse(text,previous){
  const response=respond(text,previous);
  if(response.kind==='followup'&&Object.hasOwn(GUIDES,previous))return guideStep(previous);
  if(response.kind==='answer'&&Object.hasOwn(GUIDES,response.id))return {...response,offerGuide:response.id};
  return response;
}
