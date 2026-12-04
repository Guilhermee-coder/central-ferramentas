import { supabase } from "./lib/supabaseClient";
import PlatformAnnouncement from "./features/settings/PlatformAnnouncement";
import AuthPanel from "./components/AuthPanel";
import AffiliatePanel, { AffiliateAccess } from "./components/AffiliatePanel";
import ReferralTracker from "./components/ReferralTracker";
import CloudBudgetManager from "./features/budgets/components/CloudBudgetManager";
import ProductServiceLibrary from "./features/budgets/components/ProductServiceLibrary";
import { usePdfQuota } from "./features/exports/usePdfQuota";
import PdfQuotaBanner from "./features/exports/PdfQuotaBanner";
import BrandStudio from "./features/budgets/branding/BrandStudio";
import { BRAND_PALETTES, normalizeBrandProfile, usePremiumBranding } from "./features/budgets/branding/usePremiumBranding";
import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import "./features/exports/print-guard.css";
import { exportPreparedPdf } from "./features/exports/exportFlow.mjs";
/*
 * Central de Ferramentas V3 — autenticação integrada via AuthPanel.
 * Orçamentos e planilhas permanecem salvos localmente.
 * Exportação PDF por arquivo gerado localmente.
 */


const MENU = [
    { id: "inicio", label: "Visão geral", icon: "home" },
    { id: "orcamentos", label: "Orçamentos", icon: "file" },
    { id: "planilhas", label: "Planilhas", icon: "table" },
    { id: "calculadora", label: "Calculadora", icon: "percent" },
    { id: "imagens", label: "Imagens para PDF", icon: "image" },
];
const CATALOGO = [
    {
        id: "orcamentos",
        number: "01",
        category: "Documentos",
        title: "Orçamentos",
        description: "Propostas bem apresentadas, com itens, valores e condições.",
        icon: "file",
        detail: "Download em PDF",
    },
    {
        id: "planilhas",
        number: "02",
        category: "Organização",
        title: "Planilha de custos",
        description: "Uma tabela prática para organizar quantidades e despesas.",
        icon: "table",
        detail: "Exportação CSV",
    },
    {
        id: "calculadora",
        number: "03",
        category: "Cálculos",
        title: "Porcentagens",
        description: "Descontos, acréscimos e cálculo de percentuais.",
        icon: "percent",
        detail: "Resultado imediato",
    },
    {
        id: "imagens",
        number: "04",
        category: "Documentos",
        title: "Imagens para PDF",
        description: "Reúna fotos e imagens em um único documento.",
        icon: "image",
        detail: "Download em PDF",
    },
];
const iconPaths = {
    home: (<>

      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>

      <path d="M9 21v-8h6v8"/>

    </>),
    file: (<>

      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>

      <path d="M13 2v7h7M8 13h8M8 17h8"/>

    </>),
    table: (<>

      <rect x="3" y="4" width="18" height="16" rx="2"/>

      <path d="M3 10h18M9 10v10M15 10v10"/>

    </>),
    percent: (<>

      <circle cx="6" cy="6" r="2"/>

      <circle cx="18" cy="18" r="2"/>

      <path d="M4 20 20 4"/>

    </>),
    image: (<>

      <rect x="3" y="3" width="18" height="18" rx="2"/>

      <circle cx="8.5" cy="8.5" r="1.5"/>

      <path d="m21 15-5-5L5 21"/>

    </>),
    search: (<>

      <circle cx="11" cy="11" r="7"/>

      <path d="m16 16 5 5"/>

    </>),
    arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
    plus: <path d="M12 5v14M5 12h14"/>,
    trash: (<>

      <path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6M10 10v7m4-7v7"/>

    </>),
    download: (<>

      <path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>

    </>),
    print: (<>

      <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>

      <path d="M6 14h12v8H6z"/>

    </>),
    menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
    up: <path d="M12 19V5m-6 6 6-6 6 6"/>,
    down: <path d="M12 5v14m-6-6 6 6 6-6"/>,
    check: <path d="m4 12 5 5L20 6"/>,
};
function Icon({ name, size = 19, ...props }) {
    return (<svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>

      {iconPaths[name] || iconPaths.file}

    </svg>);
}
const brl = (value) => new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
}).format(Number.isFinite(Number(value)) ? Number(value) : 0);
const n = (value) => Math.max(0, Number(value) || 0);
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const isoToday = () => {
    const date = new Date();
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
    ].join("-");
};
const ptDate = (date) => {
    if (!date)
        return "—";
    const [year, month, day] = date.split("-");
    return year && month && day
        ? `${day}/${month}/${year}`
        : date;
};
const initialQuote = {
    company: "",
    customer: "",
    title: "Proposta de serviços",
    number: "001",
    date: isoToday(),
    valid: "15",
    notes: "Valores sujeitos à aprovação. Prazos a combinar.",
    discount: "0",
    lines: [
        {
            id: "q1",
            description: "Serviço ou produto",
            quantity: "1",
            price: "0",
        },
    ],
};
/* =========================================
   FORMATOS DE ORÇAMENTO NA NUVEM

   A versão é gravada junto com os dados para que
   futuras alterações no formulário não corrompam
   os orçamentos antigos.
========================================= */
const QUOTE_SNAPSHOT_SCHEMA = "central-ferramentas/quote";
const QUOTE_SNAPSHOT_VERSION = 1;
const MAX_CLOUD_QUOTE_LINES = 200;

function normalizeCloudQuote(candidate) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
        throw new Error("O orçamento salvo não contém dados válidos.");
    }

    // Apenas as propriedades usadas no formulário são restauradas.
    // Assim, conteúdo inesperado no JSON não altera o estado do app.
    const fields = ["company", "customer", "title", "number", "date", "valid", "notes", "discount"];
    const cleaned = {};

    for (const field of fields) {
        if (typeof candidate[field] !== "string") {
            throw new Error(`O campo ${field} do orçamento salvo é inválido.`);
        }
        cleaned[field] = candidate[field];
    }

    if (!Array.isArray(candidate.lines) ||
        candidate.lines.length < 1 ||
        candidate.lines.length > MAX_CLOUD_QUOTE_LINES) {
        throw new Error("A quantidade de itens do orçamento salvo é inválida.");
    }

    const seenIds = new Set();
    cleaned.lines = candidate.lines.map((line, index) => {
        if (!line || typeof line !== "object" || Array.isArray(line) ||
            typeof line.description !== "string" ||
            typeof line.quantity !== "string" ||
            typeof line.price !== "string") {
            throw new Error(`O item ${index + 1} do orçamento salvo é inválido.`);
        }

        // IDs únicos mantêm estáveis os componentes React ao restaurar.
        let id = typeof line.id === "string" && line.id.length <= 80
            ? line.id
            : "";
        if (!id || seenIds.has(id)) id = uid();
        seenIds.add(id);

        return {
            id,
            description: line.description,
            quantity: line.quantity,
            price: line.price,
        };
    });

    return cleaned;
}

function createCloudQuoteSnapshot(currentQuote) {
    return {
        schema: QUOTE_SNAPSHOT_SCHEMA,
        version: QUOTE_SNAPSHOT_VERSION,
        quote: normalizeCloudQuote(currentQuote),
    };
}

function readCloudQuoteSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object" ||
        snapshot.schema !== QUOTE_SNAPSHOT_SCHEMA ||
        snapshot.version !== QUOTE_SNAPSHOT_VERSION) {
        throw new Error("Formato de orçamento não reconhecido. Nenhum dado foi alterado.");
    }
    return normalizeCloudQuote(snapshot.quote);
}

const initialRows = [
    { id: "s1", name: "", quantity: "1", price: "0" },
    { id: "s2", name: "", quantity: "1", price: "0" },
];
function readSaved(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value && typeof value === "object"
            ? value
            : fallback;
    }
    catch {
        return fallback;
    }
}
function Button({ children, icon, variant = "primary", ...props }) {
    return (<button className={`button button--${variant}`} {...props}>

      {icon && <Icon name={icon} size={17}/>}

      {children}

    </button>);
}
function Field({ label, hint, ...props }) {
    return (<label className="field">

      <span>{label}</span>

      <input {...props}/>

      {hint && <small>{hint}</small>}

    </label>);
}
function PageHeading({ eyebrow, title, description, actions, }) {
    return (<div className="page-heading">

      <div>

        <p className="eyebrow">{eyebrow}</p>

        <h1>{title}</h1>

        <p className="page-description">{description}</p>

      </div>

      {actions && (<div className="page-actions">{actions}</div>)}

    </div>);
}
/* =========================================

   DOCUMENTO PROFISSIONAL

========================================= */
function QuoteDocument({ quote, total, subtotal, discount, brand = null }) {
    const visual = brand ? normalizeBrandProfile(brand) : null;
    const brandName = visual?.businessName || quote.company || "Sua empresa";
    const brandAccent = visual ? BRAND_PALETTES[visual.palette]?.color : undefined;
    const docClassName = visual
        ? `document-paper cf-doc cf-doc--${visual.template}`
        : "document-paper";
    return (<article className={docClassName}
        style={visual ? { "--cf-doc-accent": brandAccent } : undefined}
        aria-label="Prévia da proposta comercial">
       
      <div className="paper-topline"/>

      <div className="paper-head">

        <div className="paper-brand">

          {visual?.logoDataUrl
            ? <img className="cf-doc__logo" src={visual.logoDataUrl}
                alt={`Logotipo de ${brandName}`}/>
            : <span className="paper-brand-mark">{brandName.slice(0, 1).toUpperCase()}</span>}

          <div className="cf-doc__business">
            <strong>{brandName}</strong>
            <small>PROPOSTA COMERCIAL</small>
            {visual?.tagline && <span className="cf-doc__tagline">{visual.tagline}</span>}
          </div>

        </div>

        <div className="paper-id">

          <span>DOCUMENTO</span>

          <strong>#{quote.number || "001"}</strong>

        </div>

      </div>

      <div className="paper-title-block">

        <p>PROPOSTA / SERVIÇOS</p>

        <h2>{quote.title || "Proposta de serviços"}</h2>

      </div>

      <div className="paper-meta">

        <div>

          <span>PREPARADO PARA</span>

          <strong>

            {quote.customer || "Nome do cliente"}

          </strong>

        </div>

        <div>

          <span>DATA DE EMISSÃO</span>

          <strong>{ptDate(quote.date)}</strong>

        </div>

        <div>

          <span>VALIDADE</span>

          <strong>{n(quote.valid)} dias</strong>

        </div>

      </div>

      <table className="paper-table">

        <thead>

          <tr>

            <th>DESCRIÇÃO</th>

            <th>QTD.</th>

            <th>VALOR UNIT.</th>

            <th>TOTAL</th>

          </tr>

        </thead>

        <tbody>

          {quote.lines.map((line, index) => (<tr key={line.id}>

              <td>

                <span className="paper-index">

                  {String(index + 1).padStart(2, "0")}

                </span>{" "}

                {line.description || "Item sem descrição"}

              </td>

              <td>{n(line.quantity)}</td>

              <td>{brl(n(line.price))}</td>

              <td>

                {brl(n(line.quantity) * n(line.price))}

              </td>

            </tr>))}

        </tbody>

      </table>

      <div className="paper-summary">

        <div className="paper-summary-spacer"/>

        <div className="paper-totals">

          <div>

            <span>Subtotal</span>

            <strong>{brl(subtotal)}</strong>

          </div>

          <div>

            <span>Desconto</span>

            <strong>− {brl(discount)}</strong>

          </div>

          <div className="paper-grand-total">

            <span>Total da proposta</span>

            <strong>{brl(total)}</strong>

          </div>

        </div>

      </div>

      <div className="paper-notes">

        <span>CONDIÇÕES E OBSERVAÇÕES</span>

        <p>

          {quote.notes ||
            "Nenhuma observação adicionada."}

        </p>

      </div>

      <div className="paper-footer">

        <span>{brandName}</span>

        <span>

          Proposta #{quote.number || "001"} ·{" "}

          {ptDate(quote.date)}

        </span>

      </div>

      {visual && (visual.phone || visual.email || visual.address) && (
        <div className="cf-doc__contact">
          {visual.phone && <span>{visual.phone}</span>}
          {visual.email && <span>{visual.email}</span>}
          {visual.address && <span>{visual.address}</span>}
        </div>
      )}

    </article>);
}
/* =========================================

   PÁGINA INICIAL

========================================= */
function Home({ open, setQuery, query, filter, setFilter, inputRef }) {
    const filtered = CATALOGO.filter((item) =>
        (filter === "Todos" || item.category === filter) &&
        `${item.title} ${item.description} ${item.category}`.toLowerCase().includes(query.toLowerCase())
    );
    const shortcuts = [
        { id: "orcamentos", title: "Criar orçamento", description: "Prepare uma proposta profissional", icon: "file" },
        { id: "planilhas", title: "Organizar custos", description: "Registre itens e despesas", icon: "table" },
        { id: "imagens", title: "Converter imagens", description: "Reúna suas imagens em PDF", icon: "image" },
    ];
    return (
        <div className="pro-home">
            <section className="home-intro pro-welcome" aria-labelledby="welcome-title">
                <div className="intro-copy">
                    <p className="eyebrow"><span className="eyebrow-line" /> SEU ESPAÇO DE TRABALHO</p>
                    <h1 id="welcome-title">As ferramentas certas.<br /><em>No mesmo lugar.</em></h1>
                    <p>Do primeiro cálculo ao documento final. Organize, produza e entregue seu trabalho em um único lugar.</p>
                    <button type="button" className="intro-link" onClick={() => open("orcamentos")}>
                        Criar um orçamento <Icon name="arrow" size={19} />
                    </button>
                </div>
                <div className="pro-quick" aria-label="Ações rápidas">
                    <div className="pro-quick-title"><span>Acesso rápido</span><span>01 — 03</span></div>
                    {shortcuts.map((item) => (
                        <button type="button" className="pro-quick-link" key={item.id} onClick={() => open(item.id)}>
                            <span className="pro-quick-icon"><Icon name={item.icon} size={19} /></span>
                            <span className="pro-quick-copy"><strong>{item.title}</strong><small>{item.description}</small></span>
                            <Icon name="arrow" size={17} />
                        </button>
                    ))}
                </div>
            </section>
            <section className="catalog" aria-labelledby="catalog-title">
                <div className="section-head">
                    <div><p className="eyebrow">BIBLIOTECA DE FERRAMENTAS</p><h2 id="catalog-title">Escolha o que precisa fazer.</h2></div>
                    <span aria-live="polite">{filtered.length} de {CATALOGO.length} ferramentas</span>
                </div>
                <div className="catalog-toolbar">
                    <div className="tabs" role="group" aria-label="Filtrar ferramentas">
                        {["Todos", "Documentos", "Organização", "Cálculos"].map((option) => (
                            <button type="button" key={option} aria-pressed={filter === option} className={filter === option ? "active" : ""} onClick={() => setFilter(option)}>{option}</button>
                        ))}
                    </div>
                    <label className="search-box">
                        <Icon name="search" size={17} />
                        <input ref={inputRef} aria-label="Buscar ferramenta" placeholder="Buscar ferramenta" value={query} onChange={(event) => setQuery(event.target.value)} />
                        <kbd>/</kbd>
                    </label>
                </div>
                <div className="tool-list">
                    {filtered.map((item) => (
                        <button type="button" key={item.id} className="tool-row pro-tool" onClick={() => open(item.id)}>
                            <span className="pro-tool-head"><span className="tool-glyph"><Icon name={item.icon} size={23} /></span><span className="pro-tool-category">{item.category}</span><span className="tool-number">{item.number}</span></span>
                            <span className="tool-text"><strong>{item.title}</strong><small>{item.description}</small></span>
                            <span className="pro-tool-footer"><span className="tool-type">{item.detail}</span><span className="tool-action">Abrir <Icon name="arrow" size={18} /></span></span>
                        </button>
                    ))}
                    {!filtered.length && <div className="empty-state">Nenhuma ferramenta corresponde à pesquisa. Tente outro termo.</div>}
                </div>
                <div className="catalog-foot"><span>SEM INSTALAÇÃO</span><span>SEUS RASCUNHOS FICAM NESTE NAVEGADOR</span><span>FEITO PARA DESKTOP E CELULAR</span></div>
            </section>
        </div>
    );
}
/* =========================================

   GERADOR DE ORÇAMENTOS

========================================= */
function QuoteTool({ quote, setQuote, total, subtotal, discount, print, brand, quotaPanel, exportDisabled }) {
    const set = (key, value) => setQuote((old) => ({
        ...old,
        [key]: value,
    }));
    const editLine = (id, key, value) => setQuote((old) => ({
        ...old,
        lines: old.lines.map((line) => line.id === id
            ? { ...line, [key]: value }
            : line),
    }));
    const addLine = () => setQuote((old) => ({
        ...old,
        lines: [
            ...old.lines,
            {
                id: uid(),
                description: "",
                quantity: "1",
                price: "0",
            },
        ],
    }));
    const removeLine = (id) => setQuote((old) => ({
        ...old,
        lines: old.lines.length === 1
            ? old.lines
            : old.lines.filter((line) => line.id !== id),
    }));
    return (<>

      <PageHeading eyebrow="DOCUMENTOS / 01" title="Um orçamento que representa seu trabalho." description="Preencha os dados, confira a composição e exporte uma proposta limpa e pronta para apresentar." actions={<Button icon="download" disabled={exportDisabled} onClick={print}>

            Exportar em PDF

          </Button>}/>

      {quotaPanel}

      <div className="workspace-grid">

        <section className="editor" aria-label="Editar orçamento">

          <div className="editor-head">

            <div>

              <span className="step-label">ETAPA 01</span>

              <h2>Informações da proposta</h2>

            </div>

            <span className="saved-indicator">

              <Icon name="check" size={14}/>

              Rascunho local

            </span>

          </div>

          <div className="editor-body">

            <div className="form-grid two">

              <Field label="Empresa ou profissional" placeholder="Ex.: Atelier Silva" value={quote.company} onChange={(e) => set("company", e.target.value)}/>

              <Field label="Cliente" placeholder="Ex.: Maria Oliveira" value={quote.customer} onChange={(e) => set("customer", e.target.value)}/>

            </div>

            <Field label="Título da proposta" value={quote.title} maxLength={80} onChange={(e) => set("title", e.target.value)}/>

            <div className="form-grid three">

              <Field label="Número" value={quote.number} onChange={(e) => set("number", e.target.value)}/>

              <Field label="Data" type="date" value={quote.date} onChange={(e) => set("date", e.target.value)}/>

              <Field label="Validade (dias)" type="number" min="0" value={quote.valid} onChange={(e) => set("valid", e.target.value)}/>

            </div>

            <div className="divider-label">

              <span>ETAPA 02</span>

              <strong>Produtos e serviços</strong>

            </div>

            <div className="editor-lines">

              {quote.lines.map((line, index) => (<div className="line-edit" key={line.id}>

                  <div className="line-label">

                    <span>

                      ITEM{" "}

                      {String(index + 1).padStart(2, "0")}

                    </span>

                    <button aria-label={`Remover item ${index + 1}`} onClick={() => removeLine(line.id)} disabled={quote.lines.length === 1}>

                      <Icon name="trash" size={16}/>

                    </button>

                  </div>

                  <Field label="Descrição" placeholder="Descreva o serviço ou produto" value={line.description} onChange={(e) => editLine(line.id, "description", e.target.value)}/>

                  <div className="form-grid two">

                    <Field label="Quantidade" type="number" min="0" step="0.01" value={line.quantity} onChange={(e) => editLine(line.id, "quantity", e.target.value)}/>

                    <Field label="Valor unitário (R$)" type="number" min="0" step="0.01" value={line.price} onChange={(e) => editLine(line.id, "price", e.target.value)}/>

                  </div>

                </div>))}

            </div>

            <Button variant="outline" icon="plus" onClick={addLine}>

              Adicionar item

            </Button>

            <div className="divider-label">

              <span>ETAPA 03</span>

              <strong>Acabamento</strong>

            </div>

            <Field label="Desconto (R$)" type="number" min="0" step="0.01" value={quote.discount} onChange={(e) => set("discount", e.target.value)}/>

            <label className="field">

              <span>Condições e observações</span>

              <textarea rows="3" value={quote.notes} onChange={(e) => set("notes", e.target.value)}/>

            </label>

            <div className="editor-total">

              <span>TOTAL DA PROPOSTA</span>

              <strong>{brl(total)}</strong>

            </div>

            <Button icon="download" disabled={exportDisabled} onClick={print}>

              Salvar como PDF

            </Button>

            <p className="micro-note">

              O arquivo PDF é preparado no navegador e enviado para download após a autorização da cota.

            </p>

          </div>

        </section>

        <section className="preview-panel" aria-label="Prévia do documento">

          <div className="preview-heading">

            <div>

              <span className="step-label">

                VISUALIZAÇÃO

              </span>

              <h2>Prévia do documento</h2>

            </div>

            <span>A4</span>

          </div>

          <div className="preview-stage">

            <QuoteDocument quote={quote} total={total} subtotal={subtotal} discount={discount} brand={brand}/>

          </div>

        </section>

      </div>

    </>);
}
/* =========================================

   PLANILHA DE CUSTOS

========================================= */
function SheetTool({ rows, setRows }) {
    const update = (id, key, value) => setRows((old) => old.map((row) => row.id === id
        ? { ...row, [key]: value }
        : row));
    const total = rows.reduce((sum, row) => sum + n(row.quantity) * n(row.price), 0);
    const exportCsv = () => {
        const safe = (value) => {
            let text = String(value ?? "");
            const first = text.trimStart().charAt(0);
            if (["=", "+", "-", "@"].includes(first)) {
                text = "'" + text;
            }
            return '"' + text.replace(/"/g, '""') + '"';
        };
        const lines = [
            "Item;Quantidade;Valor unitário;Total",
            ...rows.map((r) => [
                r.name,
                n(r.quantity),
                n(r.price).toFixed(2),
                (n(r.quantity) * n(r.price)).toFixed(2),
            ]
                .map(safe)
                .join(";")),
            `TOTAL;;;${total.toFixed(2)}`,
        ];
        const blob = new Blob(["\ufeff", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "planilha-custos.csv";
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
    };
    return (<>

      <PageHeading eyebrow="ORGANIZAÇÃO / 02" title="Os números, sob controle." description="Monte uma planilha simples de itens e custos. Ela é salva no navegador e pode ser exportada para Excel ou Google Sheets." actions={<Button icon="download" onClick={exportCsv}>

            Exportar CSV

          </Button>}/>

      <div className="sheet-layout">

        <div className="sheet-main">

          <div className="section-strip">

            <span>PLANILHA / CUSTOS</span>

            <span>{rows.length} itens</span>

          </div>

          <div className="sheet-scroll">

            <table className="sheet-table">

              <thead>

                <tr>

                  <th>#</th>

                  <th>Descrição do item</th>

                  <th>Quantidade</th>

                  <th>Valor un. (R$)</th>

                  <th>Subtotal</th>

                  <th aria-label="Excluir"/>

                </tr>

              </thead>

              <tbody>

                {rows.map((row, index) => (<tr key={row.id}>

                    <td className="sheet-index">

                      {String(index + 1).padStart(2, "0")}

                    </td>

                    <td>

                      <input aria-label={`Descrição ${index + 1}`} placeholder="Nome do item" value={row.name} onChange={(e) => update(row.id, "name", e.target.value)}/>

                    </td>

                    <td>

                      <input aria-label={`Quantidade ${index + 1}`} type="number" min="0" step="0.01" value={row.quantity} onChange={(e) => update(row.id, "quantity", e.target.value)}/>

                    </td>

                    <td>

                      <input aria-label={`Valor ${index + 1}`} type="number" min="0" step="0.01" value={row.price} onChange={(e) => update(row.id, "price", e.target.value)}/>

                    </td>

                    <td className="sheet-money">

                      {brl(n(row.quantity) * n(row.price))}

                    </td>

                    <td>

                      <button className="icon-button" aria-label={`Excluir linha ${index + 1}`} onClick={() => setRows((old) => old.filter((r) => r.id !== row.id))}>

                        <Icon name="trash" size={16}/>

                      </button>

                    </td>

                  </tr>))}

              </tbody>

            </table>

          </div>

          <div className="sheet-bottom">

            <Button variant="outline" icon="plus" onClick={() => setRows((old) => [
            ...old,
            {
                id: uid(),
                name: "",
                quantity: "1",
                price: "0",
            },
        ])}>

              Nova linha

            </Button>

            <div>

              <small>TOTAL GERAL</small>

              <strong>{brl(total)}</strong>

            </div>

          </div>

        </div>

        <aside className="sheet-aside">

          <p className="eyebrow">COMO FUNCIONA</p>

          <h3>Preencha. Calcule. Exporte.</h3>

          <p>

            Os valores são recalculados em tempo real.

            Ao exportar, você recebe um arquivo CSV

            que pode abrir em programas de planilha.

          </p>

          <div className="aside-hairline"/>

          <small>

            Os dados ficam salvos apenas neste navegador.

            Para guardar uma cópia, exporte seu arquivo.

          </small>

        </aside>

      </div>

    </>);
}
/* =========================================

   CALCULADORA

========================================= */
function CalculatorTool() {
    const [mode, setMode] = useState("discount");
    const [value, setValue] = useState("250");
    const [rate, setRate] = useState("12");
    const base = n(value);
    const p = n(rate);
    const portion = (base * p) / 100;
    const result = mode === "discount"
        ? base - portion
        : mode === "add"
            ? base + portion
            : portion;
    const explanation = mode === "discount"
        ? `Subtraindo ${p}% de ${brl(base)}.`
        : mode === "add"
            ? `Adicionando ${p}% a ${brl(base)}.`
            : `Calculando ${p}% de ${brl(base)}.`;
    return (<>

      <PageHeading eyebrow="CÁLCULOS / 03" title="Respostas claras, sem etapas extras." description="Calcule descontos, acréscimos ou uma porcentagem de qualquer valor. Os resultados são atualizados imediatamente."/>

      <div className="calc-shell">

        <div className="calc-left">

          <p className="step-label">TIPO DE CÁLCULO</p>

          <div className="calc-modes">

            {[
            ["discount", "Desconto"],
            ["add", "Acréscimo"],
            ["part", "Percentual de um valor"],
        ].map(([id, label]) => (<button key={id} className={mode === id ? "selected" : ""} onClick={() => setMode(id)}>

                {label}

              </button>))}

          </div>

          <div className="form-grid two">

            <Field label="Valor base (R$)" type="number" min="0" step="0.01" value={value} onChange={(e) => setValue(e.target.value)}/>

            <Field label="Porcentagem (%)" type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)}/>

          </div>

          <div className="calc-explanation">

            {explanation}

          </div>

        </div>

        <div className="calc-result">

          <span>RESULTADO</span>

          <strong>{brl(result)}</strong>

          <div>

            <span>Valor base</span>

            <b>{brl(base)}</b>

          </div>

          <div>

            <span>

              {mode === "part"
            ? "Parcela calculada"
            : "Variação"}

            </span>

            <b>{brl(portion)}</b>

          </div>

          <p>Cálculo local · Sem envio de dados</p>

        </div>

      </div>

    </>);
}
/* =========================================

   IMAGENS PARA PDF

========================================= */
function ImageTool({ images, setImages, print, quotaPanel, exportDisabled }) {
    const input = useRef(null);
    const addFiles = (event) => {
        const files = [
            ...(event.target.files || []),
        ]
            .filter((file) => file.type.startsWith("image/"))
            .slice(0, Math.max(0, 20 - images.length));
        setImages((old) => [
            ...old,
            ...files.map((file) => ({
                id: uid(),
                name: file.name,
                url: URL.createObjectURL(file),
            })),
        ]);
        event.target.value = "";
    };
    const remove = (id) => {
        const file = images.find((item) => item.id === id);
        if (file) {
            URL.revokeObjectURL(file.url);
        }
        setImages((old) => old.filter((item) => item.id !== id));
    };
    const move = (id, direction) => setImages((old) => {
        const copy = [...old];
        const from = copy.findIndex((item) => item.id === id);
        const to = from + direction;
        if (to < 0 || to >= copy.length) {
            return old;
        }
        [copy[from], copy[to]] = [
            copy[to],
            copy[from],
        ];
        return copy;
    });
    return (<>

      <PageHeading eyebrow="DOCUMENTOS / 04" title="Suas imagens, em um só PDF." description="Selecione imagens, ajuste a ordem das páginas e gere um documento pelo navegador. Nenhuma imagem é enviada para um servidor." actions={<Button icon="download" disabled={exportDisabled || !images.length} onClick={print}>

            Gerar PDF

          </Button>}/>

      {quotaPanel}

      <div className="image-workspace">

        <div className="upload-area">

          <div className="upload-glyph">

            <Icon name="image" size={29}/>

          </div>

          <h2>Adicione suas imagens</h2>

          <p>

            JPG, PNG e outros formatos aceitos

            pelo navegador. Até 20 imagens por documento.

          </p>

          <input ref={input} className="sr-only" type="file" accept="image/*" multiple onChange={addFiles}/>

          <Button variant="outline" icon="plus" onClick={() => input.current?.click()}>

            Escolher imagens

          </Button>

        </div>

        <div className="image-side">

          <div className="section-strip">

            <span>PÁGINAS DO DOCUMENTO</span>

            <span>{images.length} / 20</span>

          </div>

          {images.length === 0 ? (<div className="image-empty">

              Suas páginas aparecerão aqui,

              na ordem em que serão exportadas.

            </div>) : (<div className="image-list">

              {images.map((item, index) => (<div className="image-row" key={item.id}>

                  <img src={item.url} alt=""/>

                  <div>

                    <small>

                      PÁGINA {index + 1}

                    </small>

                    <strong title={item.name}>

                      {item.name}

                    </strong>

                  </div>

                  <div className="image-controls">

                    <button aria-label={`Subir ${item.name}`} disabled={index === 0} onClick={() => move(item.id, -1)}>

                      <Icon name="up" size={17}/>

                    </button>

                    <button aria-label={`Descer ${item.name}`} disabled={index === images.length - 1} onClick={() => move(item.id, 1)}>

                      <Icon name="down" size={17}/>

                    </button>

                    <button aria-label={`Remover ${item.name}`} onClick={() => remove(item.id)}>

                      <Icon name="trash" size={17}/>

                    </button>

                  </div>

                </div>))}

            </div>)}

        </div>

      </div>

      <p className="micro-note below-note">

        O documento A4 será enviado diretamente para download.

        As imagens selecionadas não ficam salvas

        após fechar a página.

      </p>

    </>);
}
/* =========================================

   APLICAÇÃO PRINCIPAL

========================================= */
export default function App() {
    const [page, setPage] = useState("inicio");
    const [drawer, setDrawer] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("Todos");
    const [quote, setQuote] = useState(() => readSaved("central-quote-v3", initialQuote));
    const branding = usePremiumBranding();
    const quota = usePdfQuota(branding.access.userId);
    const [adminAccess, setAdminAccess] = useState(null);
    useEffect(() => {
        let active = true;
        let revision = 0;
        let timer;
        async function checkAdmin() {
            const current = ++revision;
            setAdminAccess(null);
            try {
                const { data: authData, error: authError } = await supabase.auth.getUser();
                if (authError || !authData?.user || !active || current !== revision) return;
                const { data: role, error } = await supabase.rpc("my_admin_role");
                if (!active || current !== revision) return;
                if (error) {
                    console.warn("Falha na consulta da permissão administrativa:", error.code);
                    return;
                }
                if (["founder", "administrator"].includes(role)) {
                    setAdminAccess({ userId: authData.user.id, role });
                }
            } catch (error) {
                if (active && current === revision) console.warn("Não foi possível consultar a permissão administrativa.");
            }
        }
        void checkAdmin();
        const { data } = supabase.auth.onAuthStateChange((event) => {
            if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) {
                ++revision;
                setAdminAccess(null);
                clearTimeout(timer);
                if (event !== "SIGNED_OUT") timer = setTimeout(() => { if (active) void checkAdmin(); }, 0);
            }
        });
        return () => {
            active = false;
            ++revision;
            clearTimeout(timer);
            data.subscription.unsubscribe();
        };
    }, []);

    const [pdfNotice, setPdfNotice] = useState("");
    const [pdfPrinting, setPdfPrinting] = useState(false);
    const pdfPrintLock = useRef(false);
    const [rows, setRows] = useState(() => readSaved("central-sheet-v3", initialRows));
    const [images, setImages] = useState([]);
    const imageRef = useRef([]);
    const searchRef = useRef(null);
    useEffect(() => {
        try {
            localStorage.setItem("central-quote-v3", JSON.stringify(quote));
        }
        catch {
            // Armazenamento bloqueado.
        }
    }, [quote]);
    useEffect(() => {
        try {
            localStorage.setItem("central-sheet-v3", JSON.stringify(rows));
        }
        catch {
            // Armazenamento bloqueado.
        }
    }, [rows]);
    useEffect(() => {
        imageRef.current = images;
    }, [images]);
    useEffect(() => () => imageRef.current.forEach((item) => URL.revokeObjectURL(item.url)), []);
    useEffect(() => {
        const handle = (event) => {
            if (event.key !== "/" ||
                event.ctrlKey ||
                event.altKey ||
                event.metaKey ||
                ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
                return;
            }
            if (page === "inicio") {
                event.preventDefault();
                searchRef.current?.focus();
            }
        };
        window.addEventListener("keydown", handle);
        return () => window.removeEventListener("keydown", handle);
    }, [page]);
    const subtotal = useMemo(() => (quote.lines || []).reduce((acc, line) => acc +
        n(line.quantity) * n(line.price), 0), [quote.lines]);
    const discount = Math.min(subtotal, n(quote.discount));
    const total = Math.max(0, subtotal - discount);
    const navigate = (id) => {
        setPage(id);
        setDrawer(false);
        window.scrollTo({
            top: 0,
            behavior: "instant",
        });
    };
    // O gerador já usa `quote` como fonte única dos campos e da prévia.
    // A biblioteca Premium captura esse estado e o restaura sem recriar
    // campos nem alterar o fluxo de impressão em PDF.
    const captureCurrentQuote = () => createCloudQuoteSnapshot(quote);
    const restoreSavedQuote = (snapshot) => {
        const restoredQuote = readCloudQuoteSnapshot(snapshot);
        setQuote(restoredQuote);
        navigate("orcamentos");
    };
    const exportDisabled = pdfPrinting || quota.loading || branding.access.loading || !branding.access.userId || (quota.usage && !quota.usage.premium && quota.usage.remaining <= 0);
    const printWithQuota = async (kind) => {
        if (pdfPrintLock.current) return;
        pdfPrintLock.current = true;
        setPdfPrinting(true);
        setPdfNotice("");
        try {
            const userId = branding.access.userId;
            if (!userId) throw new Error("Entre na sua conta para exportar PDFs.");
            const usage = await quota.refresh();
            if (!usage || (!usage.premium && usage.remaining <= 0)) {
                setPdfNotice("Sua cota gratuita acabou ou não pôde ser consultada.");
                return;
            }
            const { prepareQuotePdf, prepareImagesPdf, downloadPdf } = await import("./features/exports/directPdf.mjs");
            const ok = await exportPreparedPdf({
                prepare: () => kind === "quote"
                    ? prepareQuotePdf({quote, subtotal, total, discount, brand: usage.premium && branding.access.userId === userId && branding.printProfile ? normalizeBrandProfile(branding.printProfile) : null})
                    : prepareImagesPdf(images),
                authorize: async () => {
                    const { data, error } = await supabase.auth.getSession();
                    if (error || data.session?.user?.id !== userId) throw new Error("Sua sessão mudou. Entre novamente.");
                    return quota.consume(kind);
                },
                deliver: blob => downloadPdf(blob, kind === "quote" ? "orcamento.pdf" : "imagens.pdf"),
            });
            setPdfNotice(ok ? "PDF preparado e enviado para download. Confira os downloads do navegador." : "Você atingiu o limite de PDFs deste mês.");
        } catch (error) {
            console.error("[pdf-quota] Falha na exportação:", error);
            setPdfNotice(error instanceof Error ? error.message : "Não foi possível exportar o PDF.");
        } finally {
            pdfPrintLock.current = false;
            setPdfPrinting(false);
        }
    };
    const printQuote = () => printWithQuota("quote");
    const printImages = () => { if (images.length) return printWithQuota("images"); };
    const quotaPanel = (
        <PdfQuotaBanner
            signedIn={Boolean(branding.access.userId)}
            usage={quota.usage}
            loading={quota.loading || branding.access.loading}
            error={quota.error}
            notice={pdfNotice}
            printing={pdfPrinting}
        />
    );
    const selected = page === "parceiros" ? "Área de parceiros" : (MENU.find((item) => item.id === page)?.label || "Visão geral");
    return (<>
      <ReferralTracker />

      <div className={`app-shell${sidebarCollapsed ? " pro-sidebar-collapsed" : ""}`}>

        <aside id="cf-main-sidebar" className={`sidebar ${drawer ? "sidebar--open" : ""}`}>

          <button className="brand" onClick={() => navigate("inicio")} aria-label="Página inicial">

            <span className="brand-symbol">

              f<span>.</span>

            </span>

            <span className="brand-name">

              ferramentas

              <small>ESPAÇO DE TRABALHO</small>

            </span>

          </button>

          <div className="sidebar-group">

            <p className="nav-label">ESPAÇO</p>
          
<a
  href="/plans"
  className="nav-item"
  aria-label="Ver planos e assinaturas"
>
  <span className="plans-nav-symbol" aria-hidden="true">
    R$
  </span>

  <span>Planos e Premium</span>
</a>

            <nav aria-label="Navegação principal">

              {MENU.map((item) => (<button key={item.id} onClick={() => navigate(item.id)} title={item.label} aria-current={page === item.id ? "page" : undefined} className={`nav-item ${page === item.id
                ? "nav-item--active"
                : ""}`}>

                  <Icon name={item.icon} size={18}/>

                  <span>{item.label}</span>

                  {page === item.id && (<span className="nav-indicator"/>)}

                </button>))}
              <AffiliateAccess active={page === "parceiros"} onOpen={() => navigate("parceiros")} />
              {adminAccess?.userId && (
                <a className="nav-item" href="/?pagina=admin-afiliados">
                  <Icon name="home" size={18}/><span>Central administrativa</span>
                </a>
              )}


            </nav>

          </div>

          <div className="sidebar-bottom">

            <span className="sidebar-version">

              PROJETO / V4

            </span>

          </div>

        </aside>

        {drawer && (<button className="drawer-overlay" onClick={() => setDrawer(false)} aria-label="Fechar navegação"/>)}

        <div className="app-content">

          <header className="app-topbar">

            <div className="topbar-left">
              <button type="button" className="pro-sidebar-toggle" aria-label={sidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"} aria-expanded={!sidebarCollapsed} aria-controls="cf-main-sidebar" title={sidebarCollapsed ? "Expandir menu" : "Recolher menu"} onClick={() => setSidebarCollapsed((value) => !value)}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>{sidebarCollapsed ? <path d="m13 9 3 3-3 3"/> : <path d="m16 9-3 3 3 3"/>}</svg>
              </button>

              <button className="mobile-menu" aria-label="Abrir menu" aria-expanded={drawer} aria-controls="cf-main-sidebar" onClick={() => setDrawer(true)}>

                <Icon name="menu"/>

              </button>

              <span className="breadcrumb">

                Plataforma <span>/</span>{" "}

                {selected}

              </span>

            </div>

            <div className="topbar-right">

              <span className="topbar-tag">

                ESPAÇO DE TRABALHO

              </span>

              <AuthPanel />

            </div>

          </header>

          <main className="content-inner">
            <PlatformAnnouncement />

            {page === "inicio" && (<Home open={navigate} query={search} setQuery={setSearch} filter={filter} setFilter={setFilter} inputRef={searchRef}/>)}

            {page === "orcamentos" && (<>
              <QuoteTool quote={quote} setQuote={setQuote} total={total} subtotal={subtotal}
                discount={discount} print={printQuote} brand={branding.printProfile} quotaPanel={quotaPanel} exportDisabled={exportDisabled}/>
              <ProductServiceLibrary
                access={branding.access}
                onAddToBudget={(item) => {
                  setQuote((current) => ({
                    ...current,
                    lines: [
                      ...(Array.isArray(current.lines) ? current.lines : []),
                      {
                        id: uid(),
                        description: item.description
                          ? `${item.name} — ${item.description}`
                          : item.name,
                        quantity: "1",
                        price: (item.price_cents / 100).toFixed(2),
                      },
                    ],
                  }));
                }}
              />
              <BrandStudio branding={branding}/>
              <CloudBudgetManager captureBudget={captureCurrentQuote} restoreBudget={restoreSavedQuote}/>
            </>)}

            {page === "planilhas" && (<SheetTool rows={rows} setRows={setRows}/>)}

            {page === "calculadora" && (<CalculatorTool />)}

            {page === "imagens" && (<ImageTool images={images} setImages={setImages} print={printImages} quotaPanel={quotaPanel} exportDisabled={exportDisabled}/>)}
            {page === "parceiros" && (<AffiliatePanel />)}

          </main>

          <footer className="app-footer">

            <span><a href="/">Central de Ferramentas</a></span>

            <span>

              <a href="/?pagina=termos">Termos</a> · <a href="/?pagina=privacidade">Privacidade</a> · <a href="/?pagina=reembolso">Reembolso</a> · <a href="/?pagina=suporte">Suporte</a>

            </span>

          </footer>

        </div>

      </div>

    </>);
}
