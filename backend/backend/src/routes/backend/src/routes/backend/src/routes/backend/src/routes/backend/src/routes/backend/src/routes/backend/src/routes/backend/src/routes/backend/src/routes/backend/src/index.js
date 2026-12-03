
import { Hono } from "hono";
import { cors } from "hono/cors";

import { getConfig } from "./config.js";
import { authentication } from "./middleware/authentication.js";

import healthRoutes from "./routes/health.js";
import authRoutes from "./routes/auth.js";
import assistantRoutes from "./routes/assistant.js";
import agentRoutes from "./routes/agents.js";
import taskRoutes from "./routes/tasks.js";
import profileRoutes from "./routes/profile.js";
import billingRoutes from "./routes/billing.js";
import webhookRoutes from "./routes/webhooks.js";
import researchRoutes from "./routes/research.js";
import documentRoutes from "./routes/documents.js";
import workflowRoutes from "./routes/workflows.js";
import memoryRoutes from "./routes/memory.js";
import analyticsRoutes from "./routes/analytics.js";

const app = new Hono();

app.use("/api/*", async (c, next) => {
  let config;

  try {
    config = getConfig(c.env);
  } catch (error) {
    return c.json({
      success: false,
      error: "Server configuration is incomplete.",
      code: "CONFIGURATION_ERROR"
    }, 503);
  }

  c.set("config", config);
  await next();
});

app.use("/api/*", async (c, next) => {
  const config = c.get("config");
  const origin = c.req.header("Origin");

  if (origin && origin !== config.frontendOrigin) {
    return c.json({
      success: false,
      error: "Origin is not allowed.",
      code: "ORIGIN_NOT_ALLOWED"
    }, 403);
  }

  await next();
});

app.use("/api/*", async (c, next) => {
  const config = c.get("config");

  return cors({
    origin: config.frontendOrigin,
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
    credentials: true,
    maxAge: 600
  })(c, next);
});

app.get("/", c => c.json({
  service: "AUCTORA API",
  status: "online"
}));

app.route("/api/health", healthRoutes);
app.use("/api/auth/session", authentication);
app.route("/api/auth", authRoutes);

// Stripe webhooks are authenticated by Stripe signature, not user cookies.
app.route("/api/webhooks/stripe", webhookRoutes);

// Protected routes
app.use("/api/assistant/*", authentication);
app.use("/api/agents/*", authentication);
app.use("/api/tasks/*", authentication);
app.use("/api/profile/*", authentication);
app.use("/api/billing/*", authentication);
app.use("/api/research/*", authentication);
app.use("/api/documents/*", authentication);
app.use("/api/workflows/*", authentication);
app.use("/api/memory/*", authentication);
app.use("/api/analytics/*", authentication);

app.route("/api/assistant", assistantRoutes);
app.route("/api/agents", agentRoutes);
app.route("/api/tasks", taskRoutes);
app.route("/api/profile", profileRoutes);
app.route("/api/billing", billingRoutes);
app.route("/api/research", researchRoutes);
app.route("/api/documents", documentRoutes);
app.route("/api/workflows", workflowRoutes);
app.route("/api/memory", memoryRoutes);
app.route("/api/analytics", analyticsRoutes);

app.notFound(c => c.json({
  success: false,
  error: "API endpoint not found.",
  code: "NOT_FOUND"
}, 404));

app.onError((error, c) => {
  console.error("AUCTORA server error:", error);

  return c.json({
    success: false,
    error: "An internal server error occurred.",
    code: "INTERNAL_ERROR"
  }, 500);
});

export default app;
