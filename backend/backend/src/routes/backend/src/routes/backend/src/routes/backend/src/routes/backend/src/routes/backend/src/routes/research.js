
import { Hono } from "hono";
import { askClaude } from "../services/claude.js";
import { validateString } from "../utils/validation.js";

const route = new Hono();

route.post("/", async c => {
  try {
    const config = c.get("config");
    const body = await c.req.json();
    const query = validateString(body.query, { max: 12000 });

    const result = await askClaude(config, [
      { role: "user", content: `Research this topic and produce a structured report:\n\n${query}` }
    ], {
      system: "You are AUCTORA Research Agent. Separate established facts, uncertainties and recommendations. Do not invent sources."
    });

    return c.json({ success: true, result });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 502);
  }
});

export default route;
