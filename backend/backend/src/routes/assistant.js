
import { Hono } from "hono";
import { askClaude } from "../services/claude.js";
import { validateString } from "../utils/validation.js";

const route = new Hono();

route.post("/message", async c => {
  try {
    const config = c.get("config");
    const user = c.get("user");
    const body = await c.req.json();

    const message = validateString(body.message, { max: 12000 });

    const answer = await askClaude(config, [
      { role: "user", content: message }
    ]);

    return c.json({
      success: true,
      message: answer,
      conversationId: null
    });
  } catch (error) {
    return c.json({
      success: false,
      error: error.message,
      code: "ASSISTANT_REQUEST_FAILED"
    }, 502);
  }
});

route.get("/conversations", c => {
  return c.json({
    success: true,
    conversations: [],
    message: "Persistent conversation storage will be enabled with the database module."
  });
});

export default route;
