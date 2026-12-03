
import { Hono } from "hono";
import { getStripe } from "../services/stripe.js";

const route = new Hono();

route.post("/", async c => {
  const config = c.get("config");

  if (!config.stripeWebhookSecret) {
    return c.json({
      success: false,
      error: "Stripe webhook secret is not configured."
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

    // Subscription records must only be updated after the event
    // has been verified and idempotency has been implemented.
    // The database webhook_events table is created in the SQL stage.
    switch (event.type) {
      case "checkout.session.completed":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "invoice.payment_failed":
      case "invoice.paid":
        console.log("Verified Stripe event:", event.type, event.id);
        break;

      default:
        console.log("Unhandled Stripe event:", event.type);
    }

    return c.json({ received: true });
  } catch (error) {
    return c.json({
      success: false,
      error: "Webhook signature verification failed."
    }, 400);
  }
});

export default route;
