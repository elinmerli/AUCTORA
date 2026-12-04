import { Hono } from "hono";
import {
  askClaude,
  ClaudeApiError
} from "../services/claude.js";
import { validateString } from "../utils/validation.js";

const route = new Hono();

route.post("/message", async c => {
  try {
    const config = c.get("config");
    const user = c.get("user");

    // Authentication check
    if (!user) {
      return c.json({
        success: false,
        error: "Authentication required.",
        code: "UNAUTHORIZED"
      }, 401);
    }

    // Read request
    let body;

    try {
      body = await c.req.json();
    } catch {
      return c.json({
        success: false,
        error: "Invalid request body.",
        code: "INVALID_JSON"
      }, 400);
    }

    if (!body || typeof body.message !== "string") {
      return c.json({
        success: false,
        error: "A message is required.",
        code: "MESSAGE_REQUIRED"
      }, 400);
    }

    if (!body.message.trim()) {
      return c.json({
        success: false,
        error: "Message cannot be empty.",
        code: "EMPTY_MESSAGE"
      }, 400);
    }

    let message;

    try {
      message = validateString(body.message.trim(), {
        max: 12000
      });
    } catch {
      return c.json({
        success: false,
        error: "Message is too long or invalid.",
        code: "INVALID_MESSAGE"
      }, 400);
    }

    // Send request to Claude
    const answer = await askClaude(
      config,
      [
        {
          role: "user",
          content: message
        }
      ],
      {
        maxTokens: 2048
      }
    );

    return c.json({
      success: true,
      message: answer,
      conversationId: null,
      model: config?.anthropicModel || "claude-sonnet-4-6"
    }, 200, {
      "Cache-Control": "no-store"
    });

  } catch (error) {
    const status = error instanceof ClaudeApiError
      ? error.status
      : 500;

    const code = error instanceof ClaudeApiError
      ? error.code
      : "ASSISTANT_INTERNAL_ERROR";

    // Keep internal server details out of the public response.
    const publicMessage = error instanceof ClaudeApiError
      ? error.message
      : "An unexpected assistant error occurred.";

    return c.json({
      success: false,
      error: publicMessage,
      code
    }, status, {
      "Cache-Control": "no-store"
    });
  }
});

// Conversations are not stored in the database yet.
route.get("/conversations", c => {
  const user = c.get("user");

  if (!user) {
    return c.json({
      success: false,
      error: "Authentication required.",
      code: "UNAUTHORIZED"
    }, 401);
  }

  return c.json({
    success: true,
    conversations: [],
    storageEnabled: false,
    message: "Conversation storage has not been configured yet."
  });
});

export default route;
