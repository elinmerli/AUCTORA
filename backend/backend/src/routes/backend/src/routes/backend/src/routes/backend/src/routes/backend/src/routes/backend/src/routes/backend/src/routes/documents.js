
import { Hono } from "hono";

const route = new Hono();

route.get("/", c => {
  return c.json({
    success: true,
    documents: [],
    message: "Document storage has not been configured."
  });
});

export default route;
