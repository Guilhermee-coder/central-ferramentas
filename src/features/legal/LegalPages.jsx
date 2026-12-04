import { useEffect, useState } from 'react';
import './legal.css';

const SUPPORT_EMAIL = 'suportecentraldeferramentas@gmail.com';

function SupportContact() {
  const [copyStatus, setCopyStatus] = useState('');
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}&su=${encodeURIComponent('Suporte - Central de Ferramentas')}`;
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopyStatus('E-mail copiado!');
    } catch {
      setCopyStatus('Selecione o endereço abaixo e copie manualmente.');
    }
  }
  return <div className="cf-support-contact">
    <a className="cf-support-button" href={gmailUrl} target="_blank" rel="noopener noreferrer">Enviar e-mail pelo Gmail</a>
    <button type="button" className="cf-support-copy" onClick={copyEmail}>Copiar e-mail</button>
    <span className="cf-support-address">{SUPPORT_EMAIL}</span>
    <span className="cf-support-status" role="status">{copyStatus}</span>
  </div>;
}

const pages = [
  ['termos', 'Termos de uso'],
  ['privacidade', 'Privacidade'],
  ['reembolso', 'Cancelamento e reembolso'],
  ['suporte', 'Suporte'],
];

export default function LegalPages() {
  const page = new URLSearchParams(window.location.search).get('pagina');
  const title = pages.find(([id]) => id === page)?.[1] || 'Informações';
  useEffect(() => {
    document.title = `${title} | Central de Ferramentas`;
  }, [title]);
  return <div className="cf-legal">
    <header className="cf-legal-header"><a href="/">Central de Ferramentas</a><a href="/home">Voltar às ferramentas</a></header>
    <div className="cf-legal-layout">
      <nav aria-label="Informações da plataforma" className="cf-legal-nav">
        {pages.map(([id, label]) => <a key={id} href={`/?pagina=${id}`} aria-current={page === id ? 'page' : undefined}>{label}</a>)}
      </nav>
      <main className="cf-legal-content">
        <p className="cf-legal-eyebrow">INFORMAÇÕES DA PLATAFORMA</p>
        <h1>{title}</h1>
        <p className="cf-legal-notice">Versão preliminar para revisão. A contratação paga permanece desativada. A identificação do responsável e as condições finais ainda precisam ser confirmados antes do lançamento.</p>
        {page === 'termos' && <>
          <section><h2>1. Sobre a plataforma</h2><p>A Central de Ferramentas reúne recursos de produtividade, como orçamentos, planilha de custos, calculadora e imagens para PDF. A exportação PDF utiliza o recurso de impressão do navegador.</p></section>
          <section><h2>2. Contas e uso responsável</h2><p>Proteja suas credenciais. Utilize informações que você esteja autorizado a inserir, respeite os direitos de terceiros e não tente contornar os controles de segurança. Confira os cálculos e documentos antes de utilizá-los profissionalmente.</p></section>
          <section><h2>3. Recursos gratuitos e Premium</h2><p>O plano gratuito oferece as ferramentas principais e dez tentativas mensais de exportação PDF pela plataforma, compartilhadas entre as ferramentas, mediante login. Recursos Premium incluem personalização, biblioteca de itens e armazenamento em nuvem. A contratação paga está desativada.</p></section>
          <section><h2>4. Direitos e atendimento</h2><p>Estes termos não afastam direitos previstos na legislação aplicável. Consulte as páginas de privacidade e suporte para informações adicionais ou entre em contato pelo e-mail abaixo. A identificação do responsável e as condições comerciais serão revisadas antes da abertura de cobranças.</p><SupportContact /></section>
        </>}
        {page === 'privacidade' && <>
          <section><h2>1. Dados tratados</h2><p>O sistema utiliza dados de cadastro e autenticação, identificadores de conta, registros de uso de PDF e indicações. Quando você utiliza recursos de armazenamento em nuvem, os dados dos orçamentos, da identidade visual e da biblioteca podem ser armazenados no Supabase.</p></section>
          <section><h2>2. Finalidades e serviços</h2><p>Esses dados podem ser necessários para autenticação, funcionamento das ferramentas, segurança, controle de acesso e atribuição de indicações. O código utiliza Supabase, hospedagem Cloudflare, proteção Turnstile e login opcional com Google. A contratação paga não está disponível nesta versão.</p></section>
          <section><h2>3. Armazenamento no navegador</h2><p>O navegador pode guardar orçamentos, planilhas, sessão de acesso e códigos de indicação. O código de indicação tem janela de atribuição de até 14 dias. Limpar os dados do navegador pode apagar trabalhos mantidos apenas localmente.</p></section>
          <section><h2>4. Seus direitos</h2><p>A LGPD prevê direitos como confirmação de tratamento, acesso, correção e, quando aplicável, eliminação e portabilidade dos dados. Para solicitar informações ou exercer seus direitos, utilize o e-mail de atendimento abaixo. A identificação do controlador, as bases legais, os prazos de retenção e eventuais transferências internacionais precisam ser confirmados pelo responsável antes da publicação definitiva.</p><SupportContact /></section>
        </>}
        {page === 'reembolso' && <>
          <section><h2>Contratação indisponível</h2><p>Esta versão não aceita novas contratações pagas. A forma de renovação, o processo de cancelamento e os procedimentos de atendimento ainda estão em revisão.</p></section>
          <section><h2>Direito de arrependimento</h2><p>Quando aplicável às contratações a distância, o artigo 49 do Código de Defesa do Consumidor prevê prazo de sete dias para desistência. Outros direitos previstos em lei permanecem preservados.</p></section>
          <section><h2>Solicitações</h2><p>Entre em contato pelo e-mail abaixo para dúvidas sobre cancelamento e reembolso. O procedimento final será revisado pelo responsável antes de qualquer cobrança real.</p><SupportContact /></section>
        </>}
        {page === 'suporte' && <>
          <section><h2>Como podemos ajudar?</h2><p>Envie suas dúvidas, sugestões ou relatos de problemas por e-mail. O botão abre o Gmail em outra aba. Se você utiliza outro serviço de e-mail, copie nosso endereço e envie sua mensagem por lá. O envio é confirmado por você no seu serviço de e-mail.</p><SupportContact /><p>Informe qual ferramenta utilizou e descreva o problema. Não inclua documentos de clientes nem informações confidenciais.</p></section>
          <section><h2>Ajuda com as ferramentas</h2><details><summary>Como gerar um PDF?</summary><p>Utilize o botão de exportação da ferramenta e escolha a opção de salvar como PDF na janela de impressão do navegador.</p></details><details><summary>Como acessar minha conta?</summary><p>Retorne à plataforma e utilize a opção de login. Se necessário, utilize o procedimento de recuperação de conta disponível no serviço de autenticação.</p></details><details><summary>Como contratar o Premium?</summary><p>A contratação paga está temporariamente indisponível.</p></details></section>
          <section><h2>Segurança</h2><p>Não compartilhe senhas, códigos de autenticação ou dados completos de cartão em pedidos de suporte.</p></section>
        </>}
      </main>
    </div>
    <footer className="cf-legal-footer">Central de Ferramentas · Informações em revisão</footer>
  </div>;
}
