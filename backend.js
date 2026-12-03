
import { AUCTORA_CONFIG } from "./config.js";

const API_BASE_URL = (AUCTORA_CONFIG.apiBaseUrl || "").replace(/\/+$/, "");
const REQUEST_TIMEOUT = 30000;

export class BackendError extends Error {
  constructor(message, status = 0, code = "UNKNOWN_ERROR") {
    super(message);
    this.name = "BackendError";
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  if (!API_BASE_URL) {
    throw new BackendError(
      "AUCTORA backend is not configured.",
      0,
      "BACKEND_NOT_CONFIGURED"
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT
  );

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || "GET",
      credentials: "include",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      },
      body: options.body
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message =
        typeof data === "object" && data?.error
          ? data.error
          : `Request failed with status ${response.status}`;

      throw new BackendError(
        message,
        response.status,
        data?.code || "API_ERROR"
      );
    }

    return data;
  } catch (error) {
    if (error instanceof BackendError) throw error;

    if (error.name === "AbortError") {
      throw new BackendError(
        "The request timed out. Please try again.",
        0,
        "TIMEOUT"
      );
    }

    throw new BackendError(
      "Unable to connect to AUCTORA server.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeout);
  }
}

function validateText(value, fieldName) {
  if (typeof value !== "string" || !value.trim()) {
    throw new BackendError(
      `${fieldName} must be a non-empty string.`,
      400,
      "INVALID_INPUT"
    );
  }

  return value.trim();
}

export const Backend = {
  isConfigured() {
    return Boolean(API_BASE_URL);
  },

  async sendMessage(message, conversationId = null) {
    return request("/api/assistant/message", {
      method: "POST",
      body: JSON.stringify({
        message: validateText(message, "Message"),
        conversationId
      })
    });
  },

  async getProfile() {
    return request("/api/profile");
  },

  async getTasks() {
    return request("/api/tasks");
  },

  async createTask(task) {
    if (!task || typeof task !== "object") {
      throw new BackendError(
        "Invalid task.",
        400,
        "INVALID_INPUT"
      );
    }

    return request("/api/tasks", {
      method: "POST",
      body: JSON.stringify(task)
    });
  },

  async getUsage() {
    return request("/api/usage");
  },

  async healthCheck() {
    return request("/api/health");
  }
};

export default Backend;
