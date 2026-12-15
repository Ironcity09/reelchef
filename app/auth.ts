const invalidKey =
  "API-Key ungültig. Publishable Key und Projekt prüfen (invalid_api_key).";
const network =
  "Supabase nicht erreichbar. Netzwerk und Projekt-URL prüfen (network_error).";

export function configurationError(url: string, key: string) {
  if (!url || !key)
    return "Supabase-URL oder Publishable Key fehlt (missing_config).";
  try {
    const u = new URL(url);
    if (
      u.origin !== url ||
      !(
        u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(u.hostname))
      )
    )
      return "Supabase-Projekt-URL prüfen (invalid_url).";
  } catch {
    return "Supabase-Projekt-URL prüfen (invalid_url).";
  }
  if (key === "sb_publishable_")
    return "Publishable Key unvollständig. Vollständigen Wert in Vercel setzen und neu deployen (incomplete_key).";
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return "";
  // Existing projects may still use the legacy public anon JWT.
  try {
    const parts = key.split(".");
    if (
      parts.length === 3 &&
      JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))).role ===
        "anon"
    )
      return "";
  } catch {
    return invalidKey;
  }
  return invalidKey;
}

export function authMessage(error: unknown) {
  const { code, status, message, name } = (error ?? {}) as Record<
    string,
    unknown
  >;
  if (code === "invalid_credentials" || message === "Invalid login credentials")
    return "E-Mail oder Passwort falsch (invalid_credentials).";
  if (code === "email_not_confirmed")
    return "Bitte E-Mail-Adresse bestätigen (email_not_confirmed).";
  if (
    code === "invalid_api_key" ||
    (typeof message === "string" &&
      /invalid api key|no api key found/i.test(message))
  )
    return invalidKey;
  if (status === 429)
    return "Zu viele Versuche. Bitte später erneut versuchen (HTTP 429).";
  if (
    typeof status === "number" &&
    Number.isInteger(status) &&
    status >= 400 &&
    status <= 599
  )
    return `Supabase-Anfrage fehlgeschlagen (HTTP ${status}).`;
  if (
    name === "AuthRetryableFetchError" ||
    name === "TimeoutError" ||
    name === "AbortError" ||
    error instanceof TypeError
  )
    return network;
  return "Supabase-Anfrage fehlgeschlagen (auth_error).";
}

export async function diagnose(url: string, key: string) {
  try {
    const result = await fetch(url + "/auth/v1/settings", {
      headers: { apikey: key },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (result.status === 401) return invalidKey;
    if (!result.ok) return authMessage({ status: result.status });
    const settings = await result.json().catch(() => null);
    if (typeof settings?.external?.email !== "boolean")
      return "Unerwartete Supabase-Antwort (invalid_response).";
    return settings.external.email
      ? "Supabase Auth erreichbar. API-Key akzeptiert (OK)."
      : "E-Mail-Anmeldung deaktiviert (email_provider_disabled).";
  } catch (error) {
    return authMessage(error);
  }
}
