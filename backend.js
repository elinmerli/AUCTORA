
import { AUCTORA_CONFIG } from "./config.js";

const API_BASE = AUCTORA_CONFIG.apiBaseUrl.replace(/\/+$/, "");

async function request(path, options = {}) {
  if (!API_BASE) {
    throw new Error("AUCTORA backend is not configured yet.");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    credentials: "include"
  });

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }

  return response.json();
}

export const Backend = Object.freeze({
  isConfigured() {
    return Boolean(API_BASE);
  },

  async sendMessage(message, conversationId = null) {
    return request("/api/assistant", {
      method: "POST",
      body: JSON.stringify({ message, conversationId })
    });
  },

  async getProfile() {
    return request("/api/profile");
  },

  async getTasks() {
    return request("/api/tasks");
  },

  async createTask(task) {
    return request("/api/tasks", {
      method: "POST",
      body: JSON.stringify(task)
    });
  },

  async getUsage() {
    return request("/api/analytics/usage");
  }
});

