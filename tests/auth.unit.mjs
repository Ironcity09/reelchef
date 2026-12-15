import { test } from "node:test";
import assert from "node:assert/strict";
import { authMessage, configurationError } from "../app/auth.ts";

test("Unvollständige oder ungeeignete Konfiguration vor dem Login erkennen", () => {
  const url = "https://example.supabase.co";
  assert.match(configurationError(url, "sb_publishable_"), /incomplete_key/);
  assert.match(configurationError(url, "sb_secret_test"), /invalid_api_key/);
  assert.match(configurationError("", ""), /missing_config/);
  assert.match(
    configurationError(url + "/auth/v1", "sb_publishable_test"),
    /invalid_url/,
  );
  assert.equal(configurationError(url, "sb_publishable_a-B_9"), "");
});

test("Keine fremden Fehlermeldungen oder unbekannten Codes anzeigen", () => {
  assert.match(authMessage(new TypeError("fetch failed")), /network_error/);
  assert.match(
    authMessage({ code: "email_not_confirmed" }),
    /email_not_confirmed/,
  );
  assert.doesNotMatch(
    authMessage({ code: "private", message: "private", status: 500 }),
    /private/,
  );
  assert.match(
    authMessage({ message: "Invalid login credentials", status: 400 }),
    /invalid_credentials/,
  );
  assert.match(authMessage({ status: 401 }), /HTTP 401/);
});
