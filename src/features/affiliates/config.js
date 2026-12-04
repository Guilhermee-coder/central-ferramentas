
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Affiliate Public Configuration
 * Version: 1.0.0
 * ============================================================
 *
 * Configurações públicas do programa de afiliados.
 *
 * IMPORTANTE:
 *
 * Este arquivo é incluído no JavaScript do navegador.
 *
 * Nenhuma informação nele pode ser considerada
 * autorização para:
 *
 * - Criar comissões.
 * - Liberar pagamentos.
 * - Solicitar saques sem validação.
 * - Modificar registros financeiros.
 *
 * Essas decisões devem ser tomadas no servidor.
 *
 * ============================================================
 */

export const AFFILIATES_CONFIG = Object.freeze({
  /**
   * Domínio oficial da plataforma.
   *
   * Não utilizar localhost ou URLs provisórias
   * nos links públicos de indicação.
   */
  publicSiteUrl:
    "https://centralferramentas.online/",

  /**
   * Percentual informativo.
   *
   * A comissão real precisa ser calculada
   * e confirmada pelo backend.
   */
  commissionRate: 0.25,

  /**
   * Primeira assinatura paga e
   * primeira renovação paga.
   */
  commissionCycles: 2,

  /**
   * Permanecer desativado até a conclusão
   * dos testes de comissões, reembolsos
   * e solicitações de saque.
   */
  publicSharingEnabled: false,
});
