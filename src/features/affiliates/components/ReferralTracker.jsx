
/**
 * ============================================================
 * CENTRAL DE FERRAMENTAS
 * Referral Tracker
 * Version: 3.1.0
 * ============================================================
 *
 * Attribution workflow:
 *
 * 1. Read referral code from URL.
 * 2. Save first valid referral.
 * 3. Request Turnstile verification.
 * 4. Receive server-issued attribution receipt.
 * 5. Wait for authenticated user.
 * 6. Claim receipt through the Edge Function.
 * 7. Clear completed attribution state.
 *
 * Important:
 * This component never creates commissions.
 * Financial records require verified payments.
 * ============================================================
 */

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  claimAttribution,
  getAuthenticatedUser,
  onAuthenticationChange,
  startAttribution,
} from "../data/affiliateRepository";

import {
  clearPendingReferral,
  extractReferralFromUrl,
  readPendingReferral,
  saveFirstTouch,
} from "../core/referral.mjs";

import TurnstileChallenge from "./TurnstileChallenge";

// ------------------------------------------------------------
// CONFIGURATION
// ------------------------------------------------------------

const RECEIPT_STORAGE_KEY =
  "central:affiliate:receipt:v1";

const RECEIPT_PATTERN = /^[a-f0-9]{64}$/;

const FINAL_STATUSES = new Set([
  "registered",
  "already_registered",
  "already_used",
  "expired",
  "invalid_receipt",
  "account_preexisting",
  "self_referral",
  "affiliate_inactive",
]);

// ------------------------------------------------------------
// STORAGE UTILITIES
// ------------------------------------------------------------

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function clearStoredReceipt(storage) {
  try {
    storage?.removeItem(
      RECEIPT_STORAGE_KEY,
    );
  } catch {
    // Local storage may be unavailable.
  }
}

function readStoredReceipt(storage, code) {
  if (!storage || !code) {
    return null;
  }

  try {
    const raw = storage.getItem(
      RECEIPT_STORAGE_KEY,
    );

    if (!raw) {
      return null;
    }

    const value = JSON.parse(raw);

    const expiration =
      Date.parse(value?.expiresAt);

    const isValid =
      value?.version === 1 &&
      value?.code === code &&
      typeof value?.receipt === "string" &&
      RECEIPT_PATTERN.test(value.receipt) &&
      Number.isFinite(expiration) &&
      expiration > Date.now();

    if (!isValid) {
      clearStoredReceipt(storage);
      return null;
    }

    return {
      code: value.code,
      receipt: value.receipt,
      expiresAt: value.expiresAt,
    };
  } catch {
    clearStoredReceipt(storage);
    return null;
  }
}

function saveStoredReceipt(
  storage,
  code,
  issuedReceipt,
) {
  if (!storage) {
    throw new Error(
      "Armazenamento do navegador indisponível.",
    );
  }

  const value = {
    version: 1,
    code,
    receipt: issuedReceipt.receipt,
    expiresAt: issuedReceipt.expiresAt,
  };

  storage.setItem(
    RECEIPT_STORAGE_KEY,
    JSON.stringify(value),
  );

  return value;
}

// ------------------------------------------------------------
// MAIN COMPONENT
// ------------------------------------------------------------

export default function ReferralTracker() {
  const [needsChallenge, setNeedsChallenge] =
    useState(false);

  const [claimError, setClaimError] =
    useState("");

  const mountedRef = useRef(false);
  const issuingRef = useRef(false);
  const processRef = useRef(null);

  // ----------------------------------------------------------
  // INITIALIZE ATTRIBUTION TRACKING
  // ----------------------------------------------------------

  useEffect(() => {
    mountedRef.current = true;

    let disposed = false;
    let processing = false;
    let rerunRequested = false;

    const storage = getStorage();

    if (!storage) {
      console.warn(
        "[affiliates] Browser storage unavailable.",
      );

      return () => {
        disposed = true;
        mountedRef.current = false;
      };
    }

    // --------------------------------------------------------
    // CAPTURE REFERRAL FROM URL
    // --------------------------------------------------------

    const visit = extractReferralFromUrl(
      window.location.href,
    );

    if (visit.hadReferralParameter) {
      if (visit.code) {
        saveFirstTouch(
          storage,
          visit.code,
        );
      }

      window.history.replaceState(
        window.history.state,
        "",
        visit.cleanedPath,
      );
    }

    // --------------------------------------------------------
    // PROCESS EXISTING ATTRIBUTION
    // --------------------------------------------------------

    async function processPendingAttribution() {
      if (disposed) {
        return;
      }

      if (processing) {
        rerunRequested = true;
        return;
      }

      processing = true;

      try {
        const pending =
          readPendingReferral(storage);

        if (!pending) {
          clearStoredReceipt(storage);

          if (!disposed) {
            setNeedsChallenge(false);
            setClaimError("");
          }

          return;
        }

        // A receipt is issued only after Turnstile.
        const receipt = readStoredReceipt(
          storage,
          pending.code,
        );

        if (!receipt) {
          if (!disposed) {
            setNeedsChallenge(true);
          }

          return;
        }

        if (!disposed) {
          setNeedsChallenge(false);
        }

        // No session is a normal state.
        const user =
          await getAuthenticatedUser();

        if (disposed || !user) {
          return;
        }

        // ----------------------------------------------------
        // REDEEM THE RECEIPT
        // ----------------------------------------------------

        const status = await claimAttribution(
          receipt.receipt,
        );

        if (disposed) {
          return;
        }

        if (status === "not_authenticated") {
          return;
        }

        if (FINAL_STATUSES.has(status)) {
          clearPendingReferral(storage);
          clearStoredReceipt(storage);

          setNeedsChallenge(false);
          setClaimError("");

          if (import.meta.env.DEV) {
            console.info(
              "[affiliates] Attribution completed:",
              status,
            );
          }

          return;
        }

        console.warn(
          "[affiliates] Unexpected claim status:",
          status,
        );

        setClaimError(
          "Não foi possível concluir a indicação. Tente novamente.",
        );
      } catch (error) {
        if (!disposed) {
          console.warn(
            "[affiliates] Temporary attribution failure:",
            error,
          );

          setClaimError(
            "A conexão com o servidor falhou. Sua indicação continua pendente.",
          );
        }
      } finally {
        processing = false;

        if (!disposed && rerunRequested) {
          rerunRequested = false;

          queueMicrotask(() => {
            if (!disposed) {
              void processPendingAttribution();
            }
          });
        }
      }
    }

    processRef.current =
      processPendingAttribution;

    // --------------------------------------------------------
    // AUTHENTICATION EVENTS
    // --------------------------------------------------------

    const unsubscribe =
      onAuthenticationChange((event) => {
        if (
          event === "INITIAL_SESSION" ||
          event === "SIGNED_IN" ||
          event === "TOKEN_REFRESHED"
        ) {
          // Run Supabase operations outside the
          // authentication event callback.
          queueMicrotask(() => {
            if (!disposed) {
              void processPendingAttribution();
            }
          });
        }
      });

    void processPendingAttribution();

    // --------------------------------------------------------
    // CLEANUP
    // --------------------------------------------------------

    return () => {
      disposed = true;
      mountedRef.current = false;
      processRef.current = null;

      unsubscribe();
    };
  }, []);

  // ----------------------------------------------------------
  // HANDLE SUCCESSFUL TURNSTILE VERIFICATION
  // ----------------------------------------------------------

  async function handleVerified(turnstileToken) {
    if (issuingRef.current) {
      return;
    }

    issuingRef.current = true;
    setClaimError("");

    try {
      const storage = getStorage();

      if (!storage) {
        throw new Error(
          "O navegador bloqueou o armazenamento local.",
        );
      }

      const pending =
        readPendingReferral(storage);

      if (!pending) {
        if (mountedRef.current) {
          setNeedsChallenge(false);
        }

        return;
      }

      let receipt = readStoredReceipt(
        storage,
        pending.code,
      );

      if (!receipt) {
        const issued = await startAttribution(
          pending.code,
          turnstileToken,
        );

        receipt = saveStoredReceipt(
          storage,
          pending.code,
          issued,
        );
      }

      if (!receipt) {
        throw new Error(
          "Não foi possível salvar o comprovante.",
        );
      }

      if (mountedRef.current) {
        setNeedsChallenge(false);

        // Claim now if user is already signed in,
        // otherwise wait for a future sign-in event.
        queueMicrotask(() => {
          processRef.current?.();
        });
      }
    } catch (error) {
      console.error(
        "[affiliates] Receipt issuance failed:",
        error,
      );

      throw error;
    } finally {
      issuingRef.current = false;
    }
  }

  // ----------------------------------------------------------
  // MANUAL CLAIM RETRY
  // ----------------------------------------------------------

  function handleClaimRetry() {
    setClaimError("");

    processRef.current?.();
  }

  // ----------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------

  return (
    <>
      {needsChallenge && (
        <TurnstileChallenge
          onVerified={handleVerified}
        />
      )}

      {!needsChallenge && claimError && (
        <div
          className="affiliate-turnstile-alert"
          role="alert"
        >
          <span>{claimError}</span>

          <button
            type="button"
            onClick={handleClaimRetry}
          >
            Tentar novamente
          </button>
        </div>
      )}
    </>
  );
}
