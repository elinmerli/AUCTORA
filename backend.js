import { AUCTORA_CONFIG } from "./config.js";

const API_BASE_URL = (AUCTORA_CONFIG.apiBaseUrl || "").replace(/\/+$/, "");

const REQUEST_TIMEOUT =
  AUCTORA_CONFIG.limits.requestTimeout || 30000;

export class BackendError extends Error {
  constructor(message, status = 0, code = "UNKNOWN_ERROR") {
    super(message);
    this.name = "BackendError";
    this.status = status;
    this.code = code;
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

async function request(path, options = {}) {
  if (!API_BASE_URL) {
    throw new BackendError(
      "AUCTORA server is not configured yet.",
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
    const headers = {
      Accept: "application/json",
      ...(options.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...(options.headers || {})
    };

    const response = await fetch(
      `${API_BASE_URL}${path}`,
      {
        method: options.method || "GET",
        credentials: "include",
        headers,
        body: options.body,
        signal: controller.signal
      }
    );

    const contentType =
      response.headers.get("content-type") || "";

    let data;

    if (contentType.includes("application/json")) {
      data = await response.json();
    } else {
      data = await response.text();
    }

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
    if (error instanceof BackendError) {
      throw error;
    }

    if (error.name === "AbortError") {
      throw new BackendError(
        "The request timed out. Please try again.",
        0,
        "TIMEOUT"
      );
    }

    throw new BackendError(
      "Unable to connect to the AUCTORA server.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeout);
  }
}

function jsonBody(value) {
  return JSON.stringify(value);
}

function normalizeCredentials(emailOrData, password) {
  if (
    emailOrData &&
    typeof emailOrData === "object"
  ) {
    return {
      email: validateText(emailOrData.email, "Email"),
      password: validateText(emailOrData.password, "Password")
    };
  }

  return {
    email: validateText(emailOrData, "Email"),
    password: validateText(password, "Password")
  };
}

export const Backend = {
  isConfigured() {
    return Boolean(API_BASE_URL);
  },

  // AUTHENTICATION

  async register(emailOrData, password) {
    const credentials = normalizeCredentials(
      emailOrData,
      password
    );

    return request("/api/auth/register", {
      method: "POST",
      body: jsonBody(credentials)
    });
  },

  async login(emailOrData, password) {
    const credentials = normalizeCredentials(
      emailOrData,
      password
    );

    return request("/api/auth/login", {
      method: "POST",
      body: jsonBody(credentials)
    });
  },

  async logout() {
    return request("/api/auth/logout", {
      method: "POST",
      body: jsonBody({})
    });
  },

  async getSession() {
    return request("/api/auth/session");
  },

  async requestPasswordReset(email) {
    return request("/api/auth/password-reset", {
      method: "POST",
      body: jsonBody({
        email: validateText(email, "Email")
      })
    });
  },

  // AI ASSISTANT

  async sendMessage(message, conversationId = null) {
    return request("/api/assistant/message", {
      method: "POST",
      body: jsonBody({
        message: validateText(message, "Message"),
        conversationId
      })
    });
  },

  // AI AGENTS

  async runAgent(agent, task) {
    return request("/api/agents/run", {
      method: "POST",
      body: jsonBody({
        agent: validateText(agent, "Agent"),
        task: validateText(task, "Task")
      })
    });
  },

  // PROFILE

  async getProfile() {
    return request("/api/profile");
  },

  async updateProfile(profile) {
    if (!profile || typeof profile !== "object") {
      throw new BackendError(
        "Invalid profile data.",
        400,
        "INVALID_INPUT"
      );
    }

    return request("/api/profile", {
      method: "PATCH",
      body: jsonBody(profile)
    });
  },

  // TASKS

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
      body: jsonBody(task)
    });
  },

  // WORKFLOWS

  async createWorkflow(workflow) {
    if (!workflow || typeof workflow !== "object") {
      throw new BackendError(
        "Invalid workflow.",
        400,
        "INVALID_INPUT"
      );
    }

    return request("/api/workflows", {
      method: "POST",
      body: jsonBody(workflow)
    });
  },

  async getWorkflows() {
    return request("/api/workflows");
  },

  // RESEARCH

  async runResearch(query) {
    return request("/api/research", {
      method: "POST",
      body: jsonBody({
        query: validateText(query, "Research query")
      })
    });
  },

  // DOCUMENTS

  async getDocuments() {
    return request("/api/documents");
  },

  // MEMORY

  async getMemories() {
    return request("/api/memory");
  },

  // ANALYTICS

  async getAnalytics() {
    return request("/api/analytics");
  },

  // BILLING

  async getSubscription() {
    return request("/api/billing/subscription");
  },

  async createCheckoutSession(plan) {
    return request("/api/billing/checkout", {
      method: "POST",
      body: jsonBody({
        plan: validateText(plan, "Plan")
      })
    });
  },

  // SYSTEM

  async getUsage() {
    return request("/api/usage");
  },

  async healthCheck() {
    return request("/api/health");
  }
};

export default Backend;
