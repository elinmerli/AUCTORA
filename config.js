const DEFAULT_CONFIG = {
  appName: "AUCTORA",
  version: "1.2.0",
  environment: "development",

  // Адрес сервера. Пока оставляем пустым.
  // Позже сюда добавим адрес опубликованного backend.
  apiBaseUrl: "",

  ai: {
    primaryProvider: "anthropic",
    primaryModel: "claude",
    streamingEnabled: true,
    maxRetries: 2
  },

  features: {
    dashboard: true,
    assistant: true,
    agents: true,
    tasks: true,
    research: true,
    documents: true,
    workflows: true,
    memory: true,
    integrations: true,
    analytics: true,
    notifications: true,
    workspaces: true,
    developerApi: false
  },

  limits: {
    maxTaskLength: 160,
    maxTasks: 200,
    maxStoredTasks: 200,
    maxActivity: 50,
    maxStoredActivity: 50,
    maxMessageLength: 12000,
    maxFileSizeMB: 20,
    requestTimeout: 30000
  },

  storage: {
    prefix: "auctora_",
    tasks: "tasks",
    activity: "activity",
    preferences: "preferences",
    conversations: "conversations"
  },

  security: {
    requireServerAuthentication: true,
    allowClientApiKeys: false
  },

  interface: {
    defaultTheme: "dark",
    accentColor: "gold",
    language: "en",
    animations: true
  }
};

// Демонстрационные тарифы.
// Это не подключённые платежи и не окончательные цены.
const PLANS = {
  free: {
    id: "free",
    name: "Free",
    price: 0,
    priceLabel: "Free"
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 10,
    priceLabel: "Preview"
  },
  business: {
    id: "business",
    name: "Business",
    price: 30,
    priceLabel: "Preview"
  }
};

function validateConfig(config) {
  if (!config.appName || !config.version) {
    throw new Error("AUCTORA configuration is incomplete.");
  }

  if (
    config.apiBaseUrl &&
    !/^https?:\/\//i.test(config.apiBaseUrl)
  ) {
    throw new Error("Invalid API base URL.");
  }

  if (config.security.allowClientApiKeys) {
    throw new Error("Client-side API keys are not permitted.");
  }

  return true;
}

validateConfig(DEFAULT_CONFIG);

export const AUCTORA_CONFIG = Object.freeze(DEFAULT_CONFIG);

export function isFeatureEnabled(featureName) {
  return AUCTORA_CONFIG.features[featureName] === true;
}

export function getStorageKey(name) {
  const key = AUCTORA_CONFIG.storage[name] || name;
  return `${AUCTORA_CONFIG.storage.prefix}${key}`;
}

export function getPlan(planId = "free") {
  return PLANS[planId] || PLANS.free;
}

export function getConfigValue(path) {
  return path
    .split(".")
    .reduce((value, key) => value?.[key], AUCTORA_CONFIG);
}

export default AUCTORA_CONFIG;
