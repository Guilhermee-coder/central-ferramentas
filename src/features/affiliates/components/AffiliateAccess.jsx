
import { useAffiliateIdentity } from "../hooks/useAffiliateIdentity";

/**
 * Entrada visual para o painel de parceiros.
 * As permissões reais são verificadas pelo Supabase.
 */
export default function AffiliateAccess({
  active = false,
  onOpen,
}) {
  const { affiliate } = useAffiliateIdentity();

  if (!affiliate) return null;

  return (
    <button
      type="button"
      className={`nav-item ${
        active ? "nav-item--active" : ""
      }`}
      onClick={onOpen}
      aria-current={active ? "page" : undefined}
    >
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="8" cy="8" r="3" />

        <path
          d="M2.5 20a5.5 5.5 0 0 1 11 0"
        />

        <path d="M16 8h6M19 5v6M16 18h6" />
      </svg>

      <span>Área de parceiros</span>

      {active && (
        <span
          className="nav-indicator"
          aria-hidden="true"
        />
      )}
    </button>
  );
}
