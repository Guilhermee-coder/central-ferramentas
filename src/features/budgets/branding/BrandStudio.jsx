
/**
 * CENTRAL DE FERRAMENTAS — Brand Studio v1
 * Configuração de identidade visual para documentos Premium.
 * A prévia do documento é atualizada imediatamente pelo App.
 */

import { useRef, useState } from "react";

import {
  BRAND_PALETTES,
  BRAND_TEMPLATES,
  prepareLogoImage,
} from "./usePremiumBranding";

import "./brand-studio.css";

export default function BrandStudio({ branding }) {
  const {
    access,
    profile,
    updateProfile,
    resetProfile,
    saveProfile,
    saving,
    feedback,
    refresh,
  } = branding;

  const fileRef = useRef(null);

  const [localError, setLocalError] = useState("");
  const [uploading, setUploading] = useState(false);

  const disabled =
    !access.premium ||
    access.loading ||
    saving ||
    uploading;

  // ==========================================================
  // PROCESSAR LOGOTIPO
  // ==========================================================

  async function handleLogo(event) {
    const file = event.currentTarget.files?.[0];

    event.currentTarget.value = "";

    if (!file) return;

    setLocalError("");
    setUploading(true);

    try {
      const logoDataUrl = await prepareLogoImage(file);

      updateProfile({
        logoDataUrl,
      });
    } catch (error) {
      setLocalError(
        error?.message ||
          "Não foi possível processar a imagem.",
      );
    } finally {
      setUploading(false);
    }
  }

  // ==========================================================
  // SALVAR IDENTIDADE VISUAL
  // ==========================================================

  async function handleSave(event) {
    event.preventDefault();

    setLocalError("");

    try {
      await saveProfile();
    } catch (error) {
      setLocalError(
        error?.message ||
          "Não foi possível salvar.",
      );
    }
  }

  // ==========================================================
  // INTERFACE
  // ==========================================================

  return (
    <section
      className="cf-brand-studio"
      aria-labelledby="cf-brand-title"
    >
      <div className="cf-brand-studio__intro">
        <div>
          <span className="cf-brand-studio__eyebrow">
            PERSONALIZAÇÃO PREMIUM
          </span>

          <h2 id="cf-brand-title">
            Sua marca em cada proposta.
          </h2>

          <p>
            Escolha o estilo do documento, inclua
            seu logotipo e salve seus dados
            comerciais uma única vez.
          </p>
        </div>

        <span
          className={
            `cf-brand-studio__badge${
              access.premium ? " is-active" : ""
            }`
          }
        >
          {access.loading
            ? "Verificando acesso"
            : access.premium
              ? "Premium ativo"
              : "Premium necessário"}
        </span>
      </div>

      {/* ====================================================
          INFORMAÇÕES DE ACESSO
         ==================================================== */}

      {access.error && (
        <p
          className="cf-brand-studio__alert"
          role="alert"
        >
          {access.error}
        </p>
      )}

      {!access.loading && !access.premium && (
        <div className="cf-brand-studio__locked">
          <div>
            <strong>
              Identidade visual profissional
            </strong>

            <p>
              Disponível para contas Premium ativas.
              Você continua podendo gerar o PDF
              padrão gratuitamente.
            </p>
          </div>

          <a href="/?pagina=planos">
            Conhecer o Premium
          </a>

          <button
            type="button"
            className="cf-brand-studio__quiet"
            onClick={() => void refresh()}
          >
            Atualizar acesso
          </button>
        </div>
      )}

      {/* ====================================================
          FORMULÁRIO PREMIUM
         ==================================================== */}

      <form onSubmit={handleSave}>
        <fieldset
          disabled={disabled}
          className="cf-brand-studio__fieldset"
        >
          {/* ================================================
              01. MODELOS DE DOCUMENTO
             ================================================ */}

          <div className="cf-brand-studio__section-heading">
            <span>01</span>

            <div>
              <h3>Modelo de documento</h3>

              <p>
                Três propostas visuais prontas
                para impressão A4.
              </p>
            </div>
          </div>

          <div className="cf-brand-studio__templates">
            {Object.entries(BRAND_TEMPLATES).map(
              ([id, label]) => (
                <label
                  key={id}
                  className={
                    `cf-brand-studio__template ${
                      profile.template === id
                        ? "is-selected"
                        : ""
                    }`
                  }
                >
                  <input
                    type="radio"
                    name="cf-template"
                    checked={profile.template === id}
                    onChange={() =>
                      updateProfile({
                        template: id,
                      })
                    }
                  />

                  <span
                    className={
                      `cf-brand-studio__template-preview ` +
                      `cf-brand-studio__template-preview--${id}`
                    }
                    aria-hidden="true"
                  >
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>

                  <strong>{label}</strong>

                  <small>
                    {id === "executive"
                      ? "Estruturado e formal"
                      : id === "editorial"
                        ? "Moderno e marcante"
                        : "Leve e elegante"}
                  </small>
                </label>
              ),
            )}
          </div>

          {/* ================================================
              02. PALETAS DE CORES
             ================================================ */}

          <div className="cf-brand-studio__section-heading">
            <span>02</span>

            <div>
              <h3>Cor da identidade</h3>

              <p>
                Paletas profissionais com boa
                leitura na impressão.
              </p>
            </div>
          </div>

          <div className="cf-brand-studio__palettes">
            {Object.entries(BRAND_PALETTES).map(
              ([id, item]) => (
                <label
                  key={id}
                  className={
                    `cf-brand-studio__palette ${
                      profile.palette === id
                        ? "is-selected"
                        : ""
                    }`
                  }
                >
                  <input
                    type="radio"
                    name="cf-palette"
                    checked={profile.palette === id}
                    onChange={() =>
                      updateProfile({
                        palette: id,
                      })
                    }
                  />

                  <span
                    style={{
                      backgroundColor: item.color,
                    }}
                    aria-hidden="true"
                  />

                  {item.label}
                </label>
              ),
            )}
          </div>

          {/* ================================================
              03. LOGOTIPO E INFORMAÇÕES
             ================================================ */}

          <div className="cf-brand-studio__section-heading">
            <span>03</span>

            <div>
              <h3>Logotipo e informações</h3>

              <p>
                O logotipo será otimizado no
                navegador antes de ser salvo.
              </p>
            </div>
          </div>

          <div className="cf-brand-studio__profile-grid">
            {/* ============================================
                LOGOTIPO
               ============================================ */}

            <div className="cf-brand-studio__logo-box">
              <div className="cf-brand-studio__logo-preview">
                {profile.logoDataUrl ? (
                  <img
                    src={profile.logoDataUrl}
                    alt="Prévia do logotipo da empresa"
                  />
                ) : (
                  <span>
                    SEU LOGOTIPO
                  </span>
                )}
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="cf-brand-studio__sr-only"
                onChange={handleLogo}
              />

              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  fileRef.current?.click()
                }
              >
                Enviar logotipo
              </button>

              {profile.logoDataUrl && (
                <button
                  type="button"
                  className="cf-brand-studio__quiet"
                  disabled={disabled}
                  onClick={() =>
                    updateProfile({
                      logoDataUrl: "",
                    })
                  }
                >
                  Remover logotipo
                </button>
              )}

              <small>
                PNG, JPG ou WebP · Até 3 MB
                na entrada
              </small>
            </div>

            {/* ============================================
                DADOS COMERCIAIS
               ============================================ */}

            <div className="cf-brand-studio__fields">
              <label>
                Nome comercial

                <input
                  value={profile.businessName}
                  maxLength={90}
                  placeholder="Ex.: Melyven Digital"
                  onChange={(event) =>
                    updateProfile({
                      businessName:
                        event.target.value,
                    })
                  }
                />
              </label>

              <label>
                WhatsApp ou telefone

                <input
                  value={profile.phone}
                  maxLength={45}
                  placeholder="Ex.: (71) 99999-9999"
                  onChange={(event) =>
                    updateProfile({
                      phone:
                        event.target.value,
                    })
                  }
                />
              </label>

              <label>
                E-mail profissional

                <input
                  value={profile.email}
                  maxLength={110}
                  type="email"
                  placeholder="Ex.: contato@empresa.com"
                  onChange={(event) =>
                    updateProfile({
                      email:
                        event.target.value,
                    })
                  }
                />
              </label>

              <label>
                Localização / endereço comercial

                <input
                  value={profile.address}
                  maxLength={180}
                  placeholder="Ex.: Salvador — BA"
                  onChange={(event) =>
                    updateProfile({
                      address:
                        event.target.value,
                    })
                  }
                />
              </label>

              <label className="cf-brand-studio__wide">
                Frase da empresa

                <input
                  value={profile.tagline}
                  maxLength={140}
                  placeholder="Ex.: Soluções feitas para o seu negócio"
                  onChange={(event) =>
                    updateProfile({
                      tagline:
                        event.target.value,
                    })
                  }
                />
              </label>
            </div>
          </div>
        </fieldset>

        {/* ==================================================
            AÇÕES
           ================================================== */}

        <div className="cf-brand-studio__footer">
          <div>
            <strong>
              Veja a prévia acima
            </strong>

            <small>
              As alterações aparecem no orçamento
              antes de salvar.
            </small>
          </div>

          <div className="cf-brand-studio__buttons">
            <button
              type="button"
              className="cf-brand-studio__reset"
              disabled={disabled}
              onClick={resetProfile}
            >
              Restaurar padrão
            </button>

            <button
              type="submit"
              className="cf-brand-studio__save"
              disabled={disabled}
            >
              {saving
                ? "Salvando…"
                : "Salvar identidade na nuvem"}
            </button>
          </div>
        </div>

        {/* ==================================================
            MENSAGENS
           ================================================== */}

        {localError && (
          <p
            className="cf-brand-studio__alert"
            role="alert"
          >
            {localError}
          </p>
        )}

        {feedback && (
          <p
            className="cf-brand-studio__success"
            role="status"
          >
            {feedback}
          </p>
        )}
      </form>
    </section>
  );
}
