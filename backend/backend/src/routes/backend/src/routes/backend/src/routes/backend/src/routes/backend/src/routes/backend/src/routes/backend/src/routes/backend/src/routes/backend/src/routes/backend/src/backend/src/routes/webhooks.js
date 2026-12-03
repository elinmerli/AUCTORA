
import { Hono } from "hono";
import Stripe from "stripe";
import { getStripe } from "../services/stripe.js";

const route = new Hono();

route.post("/", async c => {
  const config = c.get("config");

  if (!config.stripeWebhookSecret || !config.stripeSecretKey) {
    return c.json({
      success: false,
      error: "Stripe webhook configuration is incomplete."
    }, 503);
  }

  try {
    const stripe = getStripe(config);
    const signature = c.req.header("stripe-signature");
    const rawBody = await c.req.text();

    if (!signature) {
      return c.json({ error: "Missing Stripe signature." }, 400);
    }

    const event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      config.stripeWebhookSecret,
      undefined,
      Stripe.createSubtleCryptoProvider()
    );

    // Events are verified here, but subscription persistence,
    // idempotency and entitlement updates must be implemented
    // before real billing can be activated.
    console.log("Verified Stripe event:", event.type, event.id);

    return c.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook verification error:", error.message);

    return c.json({
      success: false,
      error: "Webhook signature verification failed."
    }, 400);
  }
});

export default route;
