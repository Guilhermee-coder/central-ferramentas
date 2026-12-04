
import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  getAffiliateOverview,
  getRecentCommissions,
} from "../data/affiliateRepository";

const EMPTY_OVERVIEW = Object.freeze({
  referrals_total: 0,
  pending_cents: 0,
  available_cents: 0,
  paid_cents: 0,
});

export function useAffiliateDashboard(
  affiliateId
) {
  const [refreshKey, setRefreshKey] =
    useState(0);

  const [state, setState] = useState({
    loading: Boolean(affiliateId),
    overview: EMPTY_OVERVIEW,
    commissions: [],
    error: null,
  });

  const refresh = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!affiliateId) {
      setState({
        loading: false,
        overview: EMPTY_OVERVIEW,
        commissions: [],
        error: null,
      });

      return;
    }

    let active = true;

    setState((previous) => ({
      ...previous,
      loading: true,
      error: null,
    }));

    async function load() {
      try {
        const [
          overview,
          commissions,
        ] = await Promise.all([
          getAffiliateOverview(),
          getRecentCommissions(),
        ]);

        if (!active) return;

        setState({
          loading: false,
          overview:
            overview ?? EMPTY_OVERVIEW,
          commissions,
          error: null,
        });
      } catch (error) {
        if (!active) return;

        console.error(
          "[affiliates] Dashboard request failed",
          error
        );

        setState((previous) => ({
          ...previous,
          loading: false,
          error:
            "Não foi possível carregar os indicadores. Tente novamente.",
        }));
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [affiliateId, refreshKey]);

  return {
    ...state,
    refresh,
  };
}
