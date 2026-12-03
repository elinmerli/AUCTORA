
export const AUCTORA_CONFIG = Object.freeze({
  appName: "AUCTORA",
  version: "2.0.0",
  environment: "preview",

  // После публикации сервера сюда добавляется его HTTPS-адрес.
  // Например: https://api.example.workers.dev
  apiBaseUrl: "",

  features: {
    authentication: true,
    assistant: true,
    agents: true,
    tasks: true,
    research: true,
    documents: true,
    workflows: true,
    memory: true,
    integrations: true,
    analytics: true,
    billing: true
  },

  limits: {
    maxMessageLength: 12000,
    maxTaskLength: 160,
    maxTasks: 200,
    maxActivity: 50,
    maxFileSizeMB: 20
  },

  storage: {
    prefix: "auctora_",
    preferences: "preferences",
    tasks: "tasks",
    activity: "activity",
    conversations: "conversations",
    activeConversation: "active_conversation",
    theme: "theme"
  },

  plans: {
    free: {
      name: "Free",
      price: 0,
      currency: "EUR",
      interval: "month"
    },
    pro: {
      name: "Pro",
      price: 10,
      currency: "EUR",
      interval: "month"
    },
    business: {
      name: "Business",
      price: 30,
      currency: "EUR",
      interval: "month"
    }
  },

  interface: {
    language: "en",
    theme: "dark",
    accent: "gold"
  }
});

export function getStorageKey(name) {
  return `${AUCTORA_CONFIG.storage.prefix}${name}`;
}

export function getPlan(planId) {
  return AUCTORA_CONFIG.plans[planId] || null;
}

export default AUCTORA_CONFIG;
