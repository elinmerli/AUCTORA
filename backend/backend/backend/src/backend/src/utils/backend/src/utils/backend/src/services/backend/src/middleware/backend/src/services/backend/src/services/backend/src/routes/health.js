
import { Hono } from "hono";

const route = new Hono();

route.get("/", c => {
  return c.json({
    success: true,
    service: "AUCTORA API",
    status: "online",
    environment: c.env.APP_ENV || "development",
    timestamp: new Date().toISOString()
  });
});

export default route;
