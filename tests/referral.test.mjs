
import test from "node:test";
import assert from "node:assert/strict";

import {
  ATTRIBUTION_TTL_MS,
  buildReferralLink,
  clearPendingReferral,
  extractReferralFromUrl,
  FINAL_REGISTRATION_RESULTS,
  formatCents,
  normalizeReferralCode,
  readPendingReferral,
  saveFirstTouch,
} from "../src/features/affiliates/core/referral.mjs";

function createStorage() {
  const values = new Map();

  return {
    getItem: (key) => values.get(key) ?? null,

    setItem: (key, value) => {
      values.set(key, value);
    },

    removeItem: (key) => {
      values.delete(key);
    },
  };
}

test("normalizes valid partner codes", () => {
  assert.equal(
    normalizeReferralCode(" parceiro01 "),
    "PARCEIRO01"
  );

  assert.equal(
    normalizeReferralCode("abc"),
    null
  );

  assert.equal(
    normalizeReferralCode("AAAA<script>"),
    null
  );

  assert.equal(
    normalizeReferralCode(null),
    null
  );
});

test(
  "extracts referral and preserves unrelated query params",
  () => {
    const result = extractReferralFromUrl(
      "https://tools.example/?ref=parceiro01&utm_source=teste#topo"
    );

    assert.deepEqual(result, {
      code: "PARCEIRO01",
      hadReferralParameter: true,
      cleanedPath: "/?utm_source=teste#topo",
    });
  }
);

test(
  "first-touch attribution cannot be overwritten by a second partner",
  () => {
    const storage = createStorage();

    saveFirstTouch(
      storage,
      "PARCEIRO01",
      1000
    );

    saveFirstTouch(
      storage,
      "PARCEIRO02",
      2000
    );

    assert.equal(
      readPendingReferral(
        storage,
        3000
      ).code,
      "PARCEIRO01"
    );
  }
);

test(
  "expired first-touch is replaced by the next valid visit",
  () => {
    const storage = createStorage();

    saveFirstTouch(
      storage,
      "PARCEIRO01",
      1000
    );

    const now =
      1000 + ATTRIBUTION_TTL_MS + 1;

    assert.equal(
      readPendingReferral(storage, now),
      null
    );

    assert.equal(
      saveFirstTouch(
        storage,
        "PARCEIRO02",
        now
      ).code,
      "PARCEIRO02"
    );
  }
);

test("tampered storage is discarded", () => {
  const storage = createStorage();

  storage.setItem(
    "central:affiliate:first-touch:v1",
    "{invalid-json"
  );

  assert.equal(
    readPendingReferral(storage),
    null
  );
});

test(
  "removing attribution prevents future reads",
  () => {
    const storage = createStorage();

    saveFirstTouch(
      storage,
      "PARCEIRO01",
      1000
    );

    clearPendingReferral(storage);

    assert.equal(
      readPendingReferral(storage, 2000),
      null
    );
  }
);

test(
  "referral link uses public origin, not localhost",
  () => {
    assert.equal(
      buildReferralLink(
        "https://central.example/",
        "parceiro01"
      ),
      "https://central.example/?ref=PARCEIRO01"
    );

    assert.equal(
      buildReferralLink(
        "https://central.example/",
        "invalid code"
      ),
      null
    );
  }
);

test(
  "final and retryable registration results are distinct",
  () => {
    assert.equal(
      FINAL_REGISTRATION_RESULTS.has(
        "registered"
      ),
      true
    );

    assert.equal(
      FINAL_REGISTRATION_RESULTS.has(
        "account_too_old"
      ),
      true
    );

    assert.equal(
      FINAL_REGISTRATION_RESULTS.has(
        "not_authenticated"
      ),
      false
    );
  }
);

test(
  "currency amounts are formatted from integer cents",
  () => {
    assert.equal(
      formatCents(1490),
      "R$ 14,90"
    );

    assert.equal(
      formatCents(NaN),
      "R$ 0,00"
    );
  }
);
