
export function getConfig(env) {
  const required = [
    "SUPABASE_URL",
    "SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY"
  ];

  const missing = required.filter(key => !env[key]);

  if (missing.length) {
    throw new Error(`Missing server configuration: ${missing.join(", ")}`);
  }

  return {
    environment: env.APP_ENV || "development",
    frontendOrigin: env.FRONTEND_ORIGIN || "",
    supabaseUrl: env.SUPABASE_URL.replace(/\/+$/, ""),
    supabaseAnonKey: env.SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    anthropicApiKey: env.ANTHROPIC_API_KEY || "",
    stripeSecretKey: env.STRIPE_SECRET_KEY || "",
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || "",
    stripePricePro: env.STRIPE_PRICE_PRO || "",
    stripePriceBusiness: env.STRIPE_PRICE_BUSINESS || "",
    sessionSecret: env.SESSION_SECRET || ""
  };
}
