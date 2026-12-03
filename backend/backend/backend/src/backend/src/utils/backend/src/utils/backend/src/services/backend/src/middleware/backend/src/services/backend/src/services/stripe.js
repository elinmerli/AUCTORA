
import Stripe from "stripe";

export function getStripe(config) {
  if (!config.stripeSecretKey) {
    throw new Error("Stripe is not configured.");
  }

  return new Stripe(config.stripeSecretKey);
}

export function getStripePriceId(config, plan) {
  if (plan === "pro") return config.stripePricePro;
  if (plan === "business") return config.stripePriceBusiness;
  return "";
}

