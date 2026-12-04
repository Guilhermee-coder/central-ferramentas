
import {
  useEffect,
  useState,
} from "react";

import {
  getAffiliateForUser,
  getAuthenticatedUser,
  onAuthenticationChange,
} from "../data/affiliateRepository";

const initialState = {
  loading: true,
  affiliate: null,
  authenticated: false,
  error: null,
};

export function useAffiliateIdentity() {
  const [state, setState] = useState(
    initialState
  );

  useEffect(() => {
    let disposed = false;
    let revision = 0;

    async function loadIdentity() {
      const currentRevision = ++revision;

      setState({
        loading: true,
        affiliate: null,
        authenticated: false,
        error: null,
      });

      try {
        const user =
          await getAuthenticatedUser();

        const affiliate = user
          ? await getAffiliateForUser(user.id)
          : null;

        if (
          disposed ||
          currentRevision !== revision
        ) {
          return;
        }

        setState({
          loading: false,
          affiliate,
          authenticated: Boolean(user),
          error: null,
        });
      } catch (error) {
        if (
          disposed ||
          currentRevision !== revision
        ) {
          return;
        }

        console.error(
          "[affiliates] Identity lookup failed",
          error
        );

        setState({
          loading: false,
          affiliate: null,
          authenticated: false,
          error:
            "Não foi possível verificar seu acesso.",
        });
      }
    }

    const unsubscribe =
      onAuthenticationChange(() => {
        queueMicrotask(() => {
          if (!disposed) {
            void loadIdentity();
          }
        });
      });

    void loadIdentity();

    return () => {
      disposed = true;
      revision++;
      unsubscribe();
    };
  }, []);

  return state;
}
