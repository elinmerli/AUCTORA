
import { AUCTORA_CONFIG } from "./config.js";

const API_BASE_URL = (AUCTORA_CONFIG.apiBaseUrl || "").replace(/\/+$/, "");

export class AuctoraAPIError extends Error {
  constructor(message, status = 0, code = "API_ERROR") {
    super(message);
    this.name = "AuctoraAPIError";
    this.status = status;
    this.code = code;
  }
}

function createRequestId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `req_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

async function request(path, options = {}) {
  if (!API_BASE_URL) {
    throw new AuctoraAPIError(
      "AUCTORA server is not connected yet.",
      0,
      "SERVER_NOT_CONFIGURED"
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  const headers = {
    Accept: "application/json",
    "X-Request-ID": createRequestId(),
    ...(options.headers || {})
  };

  let body;

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || "GET",
      credentials: "include",
      headers,
      body,
      signal: controller.signal,
      cache: "no-store"
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message =
        data && typeof data === "object" && data.error
          ? data.error
          : `Request failed (${response.status}).`;

      throw new AuctoraAPIError(
        message,
        response.status,
        data?.code || "REQUEST_FAILED"
      );
    }

    return data;
  } catch (error) {
    if (error instanceof AuctoraAPIError) {
      throw error;
    }

    if (error.name === "AbortError") {
      throw new AuctoraAPIError(
        "The request timed out. Please try again.",
        0,
        "TIMEOUT"
      );
    }

    throw new AuctoraAPIError(
      "Unable to connect to the AUCTORA server.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeout);
  }
}

function requireText(value, field, maxLength = 12000) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AuctoraAPIError(`${field} is required.`, 400, "INVALID_INPUT");
  }

  const clean = value.trim();

  if (clean.length > maxLength) {
    throw new AuctoraAPIError(
      `${field} is too long.`,
      400,
      "INPUT_TOO_LONG"
    );
  }

  return clean;
}

export const Backend = {
  isConfigured() {
    return Boolean(API_BASE_URL);
  },

  async healthCheck() {
    return request("/api/health");
  },

  // Authentication
  async register({ name, email, password }) {
    return request("/api/auth/register", {
      method: "POST",
      body: {
        name: requireText(name, "Name", 80),
        email: requireText(email, "Email", 254),
        password: requireText(password, "Password", 200)
      }
    });
  },

  async login({ email, password }) {
    return request("/api/auth/login", {
      method: "POST",
      body: {
        email: requireText(email, "Email", 254),
        password: requireText(password, "Password", 200)
      }
    });
  },

  async logout() {
    return request("/api/auth/logout", {
      method: "POST",
      body: {}
    });
  },

  async getSession() {
    return request("/api/auth/session");
  },

  async requestPasswordReset(email) {
    return request("/api/auth/password-reset", {
      method: "POST",
      body: { email: requireText(email, "Email", 254) }
    });
  },

  // Profile
  async getProfile() {
    return request("/api/profile");
  },

  async updateProfile(profile) {
    return request("/api/profile", {
      method: "PATCH",
      body: profile
    });
  },

  // AI assistant
  async sendMessage(message, conversationId = null) {
    return request("/api/assistant/message", {
      method: "POST",
      body: {
        message: requireText(message, "Message"),
        conversationId
      }
    });
  },

  async getConversations() {
    return request("/api/assistant/conversations");
  },

  async getConversation(id) {
    return request(`/api/assistant/conversations/${encodeURIComponent(id)}`);
  },

  // Agents
  async runAgent(agent, task) {
    return request("/api/agents/run", {
      method: "POST",
      body: {
        agent: requireText(agent, "Agent", 50),
        task: requireText(task, "Task")
      }
    });
  },

  // Tasks
  async getTasks() {
    return request("/api/tasks");
  },

  async createTask(task) {
    return request("/api/tasks", {
      method: "POST",
      body: task
    });
  },

  async updateTask(id, changes) {
    return request(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: changes
    });
  },

  async deleteTask(id) {
    return request(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  },

  // Research
  async startResearch(query) {
    return request("/api/research", {
      method: "POST",
      body: { query: requireText(query, "Research query") }
    });
  },

  // Documents
  async getDocuments() {
    return request("/api/documents");
  },

  // Workflows
  async getWorkflows() {
    return request("/api/workflows");
  },

  async createWorkflow(workflow) {
    return request("/api/workflows", {
      method: "POST",
      body: workflow
    });
  },

  // Memory
  async getMemories() {
    return request("/api/memory");
  },

  async deleteMemory(id) {
    return request(`/api/memory/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  },

  // Analytics
  async getAnalytics() {
    return request("/api/analytics");
  },

  // Billing
  async getSubscription() {
    return request("/api/billing/subscription");
  },

  async createCheckoutSession(plan) {
    if (!["pro", "business"].includes(plan)) {
      throw new AuctoraAPIError(
        "Invalid subscription plan.",
        400,
        "INVALID_PLAN"
      );
    }

    return request("/api/billing/checkout", {
      method: "POST",
      body: { plan }
    });
  },

  async createBillingPortalSession() {
    return request("/api/billing/portal", {
      method: "POST",
      body: {}
    });
  }
};

export default Backend;
