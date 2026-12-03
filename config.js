
export const AUCTORA_CONFIG = {
  appName: "AUCTORA",
  version: "1.0.0",
  environment: "frontend-preview",

  // Leave empty until a secure backend is deployed.
  apiBaseUrl: "",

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
    analytics: true
  },

  limits: {
    maxTaskLength: 160,
    maxStoredTasks: 200,
    maxStoredActivity: 50
  }
};

export default AUCTORA_CONFIG;
