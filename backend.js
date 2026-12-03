
import { AUCTORA_CONFIG } from "./config.js";

const API_BASE_URL = AUCTORA_CONFIG.apiBaseUrl;

async function request(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error(
      "AUCTORA backend is not configured. Connect a secure backend first."
    );
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  if (!response.ok) {
    throw new Error(`Backend request failed: ${response.status}`);
  }

  return response.json();
}

export const Backend = {
  isConfigured() {
    return Boolean(API_BASE_URL);
  },

  async sendMessage(message, conversationId = null) {
    return request("/api/assistant/message", {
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
    return request("/api/usage");
  }
};

export default Backend;
