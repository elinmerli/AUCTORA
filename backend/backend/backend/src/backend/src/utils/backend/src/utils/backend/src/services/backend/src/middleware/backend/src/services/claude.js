
export async function askClaude(config, messages, options = {}) {
  if (!config.anthropicApiKey) {
    throw new Error("Claude API is not configured on the server.");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.anthropicApiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: options.model || "claude-sonnet-4-20250514",
      max_tokens: Math.min(options.maxTokens || 1800, 4000),
      system: options.system || "You are AUCTORA, a helpful AI assistant. Be clear, accurate, and transparent about uncertainty.",
      messages
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error?.message || `Claude API request failed (${response.status}).`
    );
  }

  return (data.content || [])
    .filter(item => item.type === "text")
    .map(item => item.text)
    .join("\n");
}
