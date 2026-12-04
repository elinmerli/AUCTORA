const REQUIRED_CONFIG = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY"
];

export function getConfig(env = {}) {
  const missing = REQUIRED_CONFIG.filter(key => {
    return !env[key] || !String(env[key]).trim();
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing server configuration: ${missing.join(", ")}`
    );
  }

  const supabaseUrl = String(env.SUPABASE_URL).replace(/\/+$/, "");

  if (!supabaseUrl.startsWith("https://")) {
    throw new Error("SUPABASE_URL must use HTTPS.");
  }

  return Object.freeze({
    environment: env.APP_ENV || "development",

    frontendOrigin: (
      env.FRONTEND_ORIGIN || ""
    ).replace(/\/+$/, ""),

    supabaseUrl,
    supabaseAnonKey: env.SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,

    anthropicApiKey: env.ANTHROPIC_API_KEY || "",
    anthropicModel: env.ANTHROPIC_MODEL || "claude-sonnet-4-6",

    stripeSecretKey: env.STRIPE_SECRET_KEY || "",
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || "",
    stripePricePro: env.STRIPE_PRICE_PRO || "",
    stripePriceBusiness: env.STRIPE_PRICE_BUSINESS || "",

    sessionSecret: env.SESSION_SECRET || ""
  });
}
