
import { Hono } from "hono";
import { getStripe, getStripePriceId } from "../services/stripe.js";
import { validatePlan } from "../utils/validation.js";

const route = new Hono();

route.get("/subscription", async c => {
  return c.json({
    success: true,
    plan: "free",
    status: "preview",
    message: "Subscription status is not connected to a verified billing record yet."
  });
});

route.post("/checkout", async c => {
  try {
    const config = c.get("config");
    const user = c.get("user");
    const body = await c.req.json();

    const plan = validatePlan(body.plan);
    const priceId = getStripePriceId(config, plan);

    if (!priceId) {
      return c.json({
        success: false,
        error: "This plan is not configured in Stripe yet.",
        code: "PRICE_NOT_CONFIGURED"
      }, 503);
    }

    const stripe = getStripe(config);

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: user.id,
      metadata: {
        user_id: user.id,
        plan
      },
      subscription_data: {
        metadata: {
          user_id: user.id,
          plan
        }
      },
      success_url: `${config.frontendOrigin}/?billing=success`,
      cancel_url: `${config.frontendOrigin}/?billing=cancelled`
    });

    return c.json({
      success: true,
      url: session.url
    });
  } catch (error) {
    return c.json({
      success: false,
      error: error.message,
      code: "CHECKOUT_FAILED"
    }, 400);
  }
});

route.post("/portal", async c => {
  return c.json({
    success: false,
    error: "The billing portal will be enabled after customer records and subscription webhooks are configured.",
    code: "BILLING_PORTAL_NOT_READY"
  }, 501);
});

export default route;
