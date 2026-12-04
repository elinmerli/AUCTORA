const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

const DEFAULT_MODEL = "claude-sonnet-4-6";
const DEFAULT_MAX_TOKENS = 2048;
const MAX_TOKENS_LIMIT = 4096;

export class ClaudeApiError extends Error {
  constructor(message, status = 502, code = "CLAUDE_API_ERROR") {
    super(message);
    this.name = "ClaudeApiError";
    this.status = status;
    this.code = code;
  }
}

export async function askClaude(config, messages, options = {}) {
  const apiKey = config?.anthropicApiKey;

  if (!apiKey) {
    throw new ClaudeApiError(
      "Claude API is not configured on the server.",
      503,
      "CLAUDE_NOT_CONFIGURED"
    );
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    throw new ClaudeApiError(
      "At least one message is required.",
      400,
      "INVALID_MESSAGES"
    );
  }

  const safeMessages = messages.map(message => {
    if (
      !message ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string" ||
      !message.content.trim()
    ) {
      throw new ClaudeApiError(
        "Invalid conversation message.",
        400,
        "INVALID_MESSAGE"
      );
    }

    return {
      role: message.role,
      content: message.content.trim()
    };
  });

  if (safeMessages[safeMessages.length - 1].role !== "user") {
    throw new ClaudeApiError(
      "The last message must be from the user.",
      400,
      "INVALID_MESSAGE_ORDER"
    );
  }

  const requestedTokens = Number(options.maxTokens);

  const maxTokens = Number.isFinite(requestedTokens)
    ? Math.max(1, Math.min(Math.floor(requestedTokens), MAX_TOKENS_LIMIT))
    : DEFAULT_MAX_TOKENS;

  const model =
    options.model ||
    config.anthropicModel ||
    DEFAULT_MODEL;

  const systemPrompt =
    options.system ||
    "You are AUCTORA, an advanced personal AI assistant. " +
    "Provide clear, accurate, useful answers. " +
    "Be transparent about uncertainty. " +
    "Never claim to have performed an action unless it was actually completed.";

  let response;

  try {
    response = await fetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: safeMessages
      })
    });
  } catch {
    throw new ClaudeApiError(
      "Could not connect to the Claude API.",
      503,
      "CLAUDE_CONNECTION_FAILED"
    );
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new ClaudeApiError(
      "Claude returned an invalid response.",
      502,
      "CLAUDE_INVALID_RESPONSE"
    );
  }

  if (!response.ok) {
    const status = response.status;

    if (status === 401 || status === 403) {
      throw new ClaudeApiError(
        "Claude API authentication failed. Check the server API key.",
        502,
        "CLAUDE_AUTHENTICATION_FAILED"
      );
    }

    if (status === 429) {
      throw new ClaudeApiError(
        "Claude API rate limit reached. Please try again later.",
        429,
        "CLAUDE_RATE_LIMIT"
      );
    }

    if (status === 529 || status >= 500) {
      throw new ClaudeApiError(
        "Claude is temporarily unavailable.",
        503,
        "CLAUDE_UNAVAILABLE"
      );
    }

    throw new ClaudeApiError(
      "Claude could not process this request. Check the server configuration.",
      502,
      "CLAUDE_REQUEST_FAILED"
    );
  }

  const answer = (data.content || [])
    .filter(item => item.type === "text" && typeof item.text === "string")
    .map(item => item.text)
    .join("\n")
    .trim();

  if (!answer) {
    throw new ClaudeApiError(
      "Claude returned an empty response.",
      502,
      "CLAUDE_EMPTY_RESPONSE"
    );
  }

  return answer;
}
