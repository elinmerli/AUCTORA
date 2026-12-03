
import { AUCTORA_CONFIG, getStorageKey, getPlan } from "./config.js";
import { Backend } from "./backend.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  page: "dashboard",
  authMode: "login",
  user: null,
  plan: "free",
  agent: null,
  selectedPlan: null,
  tasks: [],
  activity: [],
  conversations: [],
  workflows: [],
  documents: [],
  busy: false
};

function readStorage(name, fallback) {
  try {
    const raw = localStorage.getItem(getStorageKey(name));
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(name, value) {
  try {
    localStorage.setItem(getStorageKey(name), JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("Storage error:", error);
    return false;
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function toast(message, type = "info") {
  const container = $("#toast-container");
  if (!container) return;

  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  container.append(item);

  setTimeout(() => item.remove(), 4000);
}

function setFormMessage(element, message, type = "") {
  if (!element) return;
  element.textContent = message;
  element.className = `auth-message ${type}`.trim();
}

function setBusy(button, busy, busyText = "Please wait...") {
  if (!button) return;

  if (busy) {
    button.dataset.originalText = button.textContent;
    button.textContent = busyText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
  }
}

function addActivity(message, type = "info") {
  state.activity.unshift({
    id: crypto.randomUUID(),
    message,
    type,
    date: new Date().toISOString()
  });

  state.activity = state.activity.slice(0, AUCTORA_CONFIG.limits.maxActivity);
  writeStorage("activity", state.activity);
  renderActivity();
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

/* NAVIGATION */

const pageNames = {
  dashboard: "Overview",
  assistant: "AI Assistant",
  agents: "AI Agents",
  tasks: "Tasks",
  research: "Research",
  documents: "Documents",
  workflows: "Workflows",
  memory: "Memory",
  integrations: "Integrations",
  analytics: "Analytics",
  billing: "Plans & Billing",
  settings: "Settings"
};

function showPage(page, updateHistory = true) {
  if (!pageNames[page]) return;

  state.page = page;

  $$("[data-page-section]").forEach(section => {
    const active = section.dataset.pageSection === page;
    section.classList.toggle("active", active);
    section.setAttribute("aria-hidden", String(!active));
  });

  $$(".nav-item[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const title = $("#current-page-name");
  if (title) title.textContent = pageNames[page];

  if (updateHistory) {
    history.pushState({ page }, "", `#${page}`);
  }

  $("#sidebar")?.classList.remove("open");

  if (page === "analytics") renderAnalytics();
  if (page === "billing") loadSubscription();
  if (page === "settings") loadProfile();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleNavigation(event) {
  const button = event.target.closest("[data-page]");
  if (!button) return;

  event.preventDefault();
  showPage(button.dataset.page);
  closeModal(button.closest(".modal-overlay"));
}

document.addEventListener("click", handleNavigation);

window.addEventListener("popstate", () => {
  const page = location.hash.replace("#", "") || "dashboard";
  showPage(page, false);
});

/* MODALS */

function openModal(id) {
  const modal = typeof id === "string" ? document.getElementById(id) : id;
  if (!modal) return;

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal(modal) {
  if (!modal) return;

  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

document.addEventListener("click", event => {
  const closeButton = event.target.closest("[data-modal-close]");
  if (closeButton) {
    closeModal(closeButton.closest(".modal-overlay"));
    return;
  }

  if (event.target.classList.contains("modal-overlay")) {
    closeModal(event.target);
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    $$(".modal-overlay.open").forEach(closeModal);
  }
});

/* DATE AND VERSION */

function initializeMeta() {
  const date = $("#current-date");
  if (date) {
    date.textContent = new Intl.DateTimeFormat("en", {
      dateStyle: "full"
    }).format(new Date());
  }

  const year = $("#footer-year");
  if (year) year.textContent = new Date().getFullYear();

  const version = $("#app-version");
  if (version) version.textContent = `v${AUCTORA_CONFIG.version}`;
}

/* TASKS */

function loadTasks() {
  state.tasks = readStorage("tasks", []);
  renderTasks();
}

function renderTasks() {
  const list = $("#task-list");
  if (!list) return;

  if (!state.tasks.length) {
    list.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">☷</span>
        <strong>No tasks yet</strong>
        <small>Create your first task above.</small>
      </div>`;
  } else {
    list.innerHTML = state.tasks.map(task => `
      <div class="task-row ${task.done ? "done" : ""}" data-task-id="${escapeHTML(task.id)}">
        <input type="checkbox" data-task-toggle="${escapeHTML(task.id)}"
          ${task.done ? "checked" : ""} aria-label="Complete task">
        <span>${escapeHTML(task.text)}</span>
        <button class="task-delete" data-task-delete="${escapeHTML(task.id)}"
          aria-label="Delete task">×</button>
      </div>
    `).join("");
  }

  const completed = state.tasks.filter(task => task.done).length;
  const stat = $("#stat-tasks");
  if (stat) stat.textContent = completed;

  const analytics = $("#analytics-tasks");
  if (analytics) analytics.textContent = state.tasks.length;
}

$("#task-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const input = $("#task-input");
  const text = input?.value.trim();

  if (!text) {
    toast("Enter a task first.", "error");
    return;
  }

  if (text.length > AUCTORA_CONFIG.limits.maxTaskLength) {
    toast("The task is too long.", "error");
    return;
  }

  if (state.tasks.length >= AUCTORA_CONFIG.limits.maxTasks) {
    toast("Your local task limit has been reached.", "error");
    return;
  }

  state.tasks.unshift({
    id: crypto.randomUUID(),
    text,
    done: false,
    createdAt: new Date().toISOString()
  });

  writeStorage("tasks", state.tasks);
  input.value = "";
  renderTasks();
  addActivity(`Created task: ${text}`, "success");
  toast("Task created.", "success");
});

$("#task-list")?.addEventListener("change", event => {
  const id = event.target.dataset.taskToggle;
  if (!id) return;

  const task = state.tasks.find(item => item.id === id);
  if (!task) return;

  task.done = event.target.checked;
  writeStorage("tasks", state.tasks);
  renderTasks();

  addActivity(
    task.done ? `Completed task: ${task.text}` : `Reopened task: ${task.text}`,
    "success"
  );
});

$("#task-list")?.addEventListener("click", event => {
  const button = event.target.closest("[data-task-delete]");
  if (!button) return;

  const id = button.dataset.taskDelete;
  state.tasks = state.tasks.filter(task => task.id !== id);

  writeStorage("tasks", state.tasks);
  renderTasks();
  addActivity("Deleted a task.", "warning");
});

$("#clear-completed-tasks")?.addEventListener("click", () => {
  const before = state.tasks.length;
  state.tasks = state.tasks.filter(task => !task.done);

  if (before === state.tasks.length) {
    toast("There are no completed tasks.", "info");
    return;
  }

  writeStorage("tasks", state.tasks);
  renderTasks();
  addActivity("Cleared completed tasks.", "info");
  toast("Completed tasks cleared.", "success");
});

/* ACTIVITY */

function renderActivity() {
  const list = $("#activity-list");
  if (!list) return;

  if (!state.activity.length) {
    list.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">◷</span>
        <strong>No activity yet</strong>
        <small>Your recent actions will appear here.</small>
      </div>`;
    return;
  }

  const icons = {
    success: "✓",
    warning: "!",
    info: "◈"
  };

  list.innerHTML = state.activity.map(item => `
    <div class="activity-item">
      <span class="activity-icon ${escapeHTML(item.type || "info")}">
        ${icons[item.type] || "◈"}
      </span>
      <div>
        <strong>${escapeHTML(item.message)}</strong>
        <small>${escapeHTML(formatDate(item.date))}</small>
      </div>
    </div>
  `).join("");
}

$("#clear-activity")?.addEventListener("click", () => {
  state.activity = [];
  writeStorage("activity", []);
  renderActivity();
  toast("Activity cleared.", "success");
});

/* ASSISTANT */

function renderMessage(role, content, time = new Date().toISOString()) {
  const message = document.createElement("div");
  message.className = `message ${role === "user" ? "user-message" : "assistant-message"}`;

  const text = document.createElement("div");
  text.textContent = content;

  const timestamp = document.createElement("small");
  timestamp.className = "message-time";
  timestamp.textContent = formatDate(time);

  message.append(text, timestamp);
  $("#assistant-messages")?.append(message);

  const empty = $(".assistant-empty");
  if (empty) empty.hidden = true;

  $("#assistant-message-area")?.scrollTo({
    top: $("#assistant-message-area").scrollHeight,
    behavior: "smooth"
  });
}

function extractAssistantText(result) {
  if (typeof result === "string") return result;

  return result?.message ||
    result?.response ||
    result?.content ||
    result?.text ||
    result?.reply ||
    "The assistant returned an empty response.";
}

async function sendAssistantMessage(message) {
  if (state.busy) return;

  const clean = message.trim();
  if (!clean) return;

  if (clean.length > AUCTORA_CONFIG.limits.maxMessageLength) {
    toast("Your message is too long.", "error");
    return;
  }

  state.busy = true;
  renderMessage("user", clean);

  const button = $('#assistant-form button[type="submit"]');
  setBusy(button, true, "Sending...");

  try {
    if (!Backend.isConfigured()) {
      renderMessage(
        "assistant",
        "The AUCTORA backend is not connected yet. Your interface is ready, but AI responses require the server and Claude API configuration."
      );
      return;
    }

    const result = await Backend.sendMessage(clean);
    const answer = extractAssistantText(result);

    renderMessage("assistant", answer);
    addActivity("Received an AI assistant response.", "success");
  } catch (error) {
    renderMessage("assistant", `Unable to complete the request: ${error.message}`);
    toast(error.message, "error");
  } finally {
    state.busy = false;
    setBusy(button, false);
  }
}

$("#assistant-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const input = $("#assistant-input");
  const message = input?.value || "";

  if (!message.trim()) return;

  input.value = "";
  sendAssistantMessage(message);
});

$("#command-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const input = $("#command-input");
  const message = input?.value || "";

  if (!message.trim()) return;

  input.value = "";
  showPage("assistant");
  sendAssistantMessage(message);
});

$$("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    const input = $("#command-input");
    if (input) {
      input.value = button.dataset.prompt || "";
      input.focus();
    }
  });
});

$("#new-conversation-button")?.addEventListener("click", () => {
  const messages = $("#assistant-messages");
  if (messages) messages.replaceChildren();

  const empty = $(".assistant-empty");
  if (empty) empty.hidden = false;

  toast("New conversation started in this preview.", "success");
});

/* AGENTS */

const agentInfo = {
  research: {
    title: "Research Agent",
    description: "Explore a topic and produce a structured research summary.",
    icon: "⌕",
    prompt: "research"
  },
  productivity: {
    title: "Productivity Agent",
    description: "Organize priorities and prepare a practical task plan.",
    icon: "◈",
    prompt: "productivity"
  },
  business: {
    title: "Business Analyst",
    description: "Analyze a business concept and identify opportunities.",
    icon: "▥",
    prompt: "business"
  }
};

function openAgent(agent) {
  const info = agentInfo[agent];
  if (!info) return;

  state.agent = agent;

  $("#agent-modal-title").textContent = info.title;
  $("#agent-modal-description").textContent = info.description;
  $("#agent-modal-icon").textContent = info.icon;
  $("#agent-task-input").value = "";
  $("#agent-result").textContent = "";

  openModal("agent-modal");
}

$$("[data-agent-open]").forEach(button => {
  button.addEventListener("click", () => openAgent(button.dataset.agentOpen));
});

$("#agent-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  const input = $("#agent-task-input");
  const task = input?.value.trim();

  if (!task || !state.agent) {
    toast("Describe the agent's task first.", "error");
    return;
  }

  const resultElement = $("#agent-result");
  const button = $('#agent-form button[type="submit"]');

  setBusy(button, true, "Working...");
  resultElement.textContent = "Processing your request...";

  try {
    if (!Backend.isConfigured()) {
      resultElement.textContent =
        "The agent is ready in the interface, but its server connection has not been configured.";
      return;
    }

    const result = await Backend.runAgent(state.agent, task);
    resultElement.textContent = extractAssistantText(result);
    addActivity(`${agentInfo[state.agent].title} completed a request.`, "success");
  } catch (error) {
    resultElement.textContent = error.message;
    toast(error.message, "error");
  } finally {
    setBusy(button, false);
  }
});

/* AUTHENTICATION */

function setAuthMode(mode) {
  state.authMode = mode;

  $$(".auth-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.authTab === mode);
  });

  const registering = mode === "register";
  $("#auth-title").textContent = registering ? "Create your account." : "Welcome back.";
  $("#auth-description").textContent = registering
    ? "Create an account to set up your workspace."
    : "Sign in to access your workspace.";

  $("#auth-name").hidden = !registering;
  $("#auth-name-label").hidden = !registering;
  $("#auth-consent").hidden = !registering;
  $("#forgot-password-button").hidden = registering;

  $("#auth-password").autocomplete = registering ? "new-password" : "current-password";
  $("#auth-submit-button").textContent = registering ? "Create account" : "Sign in";
  setFormMessage($("#auth-message"), "");
}

$$("[data-auth-tab]").forEach(button => {
  button.addEventListener("click", () => setAuthMode(button.dataset.authTab));
});

function updateUserInterface() {
  const user = state.user;
  const name = user?.name || user?.user_metadata?.name || "Guest User";
  const email = user?.email || "Not signed in";
  const initial = name.charAt(0).toUpperCase();

  $("#sidebar-user-name").textContent = name;
  $("#sidebar-user-email").textContent = email;
  $("#sidebar-avatar").textContent = initial;
  $("#topbar-account-button").textContent = initial;
  $("#account-modal-avatar").textContent = initial;
  $("#account-modal-name").textContent = name;
  $("#account-modal-email").textContent = email;

  $("#account-sign-out-button").hidden = !user;
  $("#account-sign-in-button").hidden = Boolean(user);

  const plan = getPlan(state.plan);
  $("#workspace-plan").textContent = `${plan?.name || "Free"} Plan`;
  $("#current-plan-name").textContent = `${plan?.name || "Free"} Plan`;
  $("#subscription-status").textContent = (state.plan || "free").toUpperCase();
}

function setUser(user) {
  state.user = user || null;
  updateUserInterface();
}

$("#account-button")?.addEventListener("click", () => openModal("account-modal"));
$("#topbar-account-button")?.addEventListener("click", () => openModal("account-modal"));

$("#account-sign-in-button")?.addEventListener("click", () => {
  closeModal("account-modal");
  setAuthMode("login");
  openModal("auth-modal");
});

$("#auth-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const name = $("#auth-name").value.trim();
  const message = $("#auth-message");
  const button = $("#auth-submit-button");

  if (state.authMode === "register" && !$("#terms-checkbox").checked) {
    setFormMessage(message, "Please confirm the terms before continuing.", "error");
    return;
  }

  if (!Backend.isConfigured()) {
    setFormMessage(
      message,
      "Authentication is not connected yet. Configure the backend before creating an account.",
      "error"
    );
    return;
  }

  setBusy(button, true);

  try {
    const result = state.authMode === "register"
      ? await Backend.register({ name, email, password })
      : await Backend.login({ email, password });

    if (result.user) setUser(result.user);

    setFormMessage(
      message,
      result.message || "Authentication request completed.",
      "success"
    );

    if (result.user) {
      closeModal("auth-modal");
      addActivity("Signed in to AUCTORA.", "success");
      toast("Welcome to AUCTORA.", "success");
    }
  } catch (error) {
    setFormMessage(message, error.message, "error");
  } finally {
    setBusy(button, false);
  }
});

$("#forgot-password-button")?.addEventListener("click", async () => {
  const email = $("#auth-email").value.trim();

  if (!email) {
    setFormMessage($("#auth-message"), "Enter your email address first.", "error");
    return;
  }

  if (!Backend.isConfigured()) {
    setFormMessage($("#auth-message"), "The server is not connected yet.", "error");
    return;
  }

  try {
    const result = await Backend.requestPasswordReset(email);
    setFormMessage(
      $("#auth-message"),
      result.message || "If the account exists, password reset instructions will be sent.",
      "success"
    );
  } catch (error) {
    setFormMessage($("#auth-message"), error.message, "error");
  }
});

async function signOut() {
  try {
    if (Backend.isConfigured() && state.user) {
      await Backend.logout();
    }

    setUser(null);
    closeModal("account-modal");
    toast("Signed out.", "success");
  } catch (error) {
    toast(error.message, "error");
  }
}

$("#sign-out-button")?.addEventListener("click", signOut);
$("#account-sign-out-button")?.addEventListener("click", signOut);

/* PROFILE */

async function loadProfile() {
  if (!state.user || !Backend.isConfigured()) return;

  try {
    const result = await Backend.getProfile();
    const profile = result.profile || result;

    $("#profile-name").value = profile.name || "";
    $("#profile-email").value = profile.email || state.user.email || "";
  } catch (error) {
    console.warn("Profile unavailable:", error.message);
  }
}

$("#profile-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!state.user || !Backend.isConfigured()) {
    toast("Sign in and connect the server to update your profile.", "error");
    return;
  }

  try {
    const result = await Backend.updateProfile({
      name: $("#profile-name").value.trim()
    });

    if (result.profile) setUser(result.profile);
    toast("Profile updated.", "success");
  } catch (error) {
    toast(error.message, "error");
  }
});

$("#save-preferences-button")?.addEventListener("click", () => {
  const preferences = {
    language: $("#language-setting").value,
    theme: $("#theme-setting").value,
    timezone: $("#timezone-setting").value
  };

  writeStorage("preferences", preferences);
  toast("Preferences saved on this device.", "success");
});

$("#change-password-button")?.addEventListener("click", () => {
  toast("Password changes will be available through the authentication service.", "info");
});

/* BILLING */

function openCheckout(planId) {
  const plan = getPlan(planId);
  if (!plan || planId === "free") return;

  state.selectedPlan = planId;

  $("#checkout-plan-name").textContent = plan.name;
  $("#checkout-plan-price").textContent = `€${plan.price} / month`;
  $("#checkout-description").textContent =
    `You selected the ${plan.name} demonstration plan. No real payment will be taken in preview mode.`;

  setFormMessage($("#checkout-message"), "");
  openModal("checkout-modal");
}

$$("[data-plan]").forEach(button => {
  button.addEventListener("click", () => {
    const plan = button.dataset.plan;

    if (plan === "free") {
      toast("You are already viewing the Free plan.", "info");
      return;
    }

    openCheckout(plan);
  });
});

async function loadSubscription() {
  if (!Backend.isConfigured() || !state.user) return;

  try {
    const result = await Backend.getSubscription();

    if (result.plan && ["free", "pro", "business"].includes(result.plan)) {
      state.plan = result.plan;
      updateUserInterface();
    }
  } catch (error) {
    console.warn("Subscription information unavailable:", error.message);
  }
}

$("#checkout-confirm-button")?.addEventListener("click", async () => {
  if (!state.selectedPlan) return;

  if (!state.user) {
    closeModal("checkout-modal");
    setAuthMode("login");
    openModal("auth-modal");
    toast("Sign in before starting checkout.", "info");
    return;
  }

  if (!Backend.isConfigured()) {
    setFormMessage(
      $("#checkout-message"),
      "The billing server is not connected. No payment has been made.",
      "error"
    );
    return;
  }

  const button = $("#checkout-confirm-button");
  setBusy(button, true, "Preparing checkout...");

  try {
    const result = await Backend.createCheckoutSession(state.selectedPlan);

    if (!result.url || !result.url.startsWith("https://")) {
      throw new Error("The server did not return a valid checkout URL.");
    }

    window.location.assign(result.url);
  } catch (error) {
    setFormMessage($("#checkout-message"), error.message, "error");
  } finally {
    setBusy(button, false);
  }
});

/* SEARCH */

$("#search-button")?.addEventListener("click", () => {
  openModal("search-modal");
  $("#global-search-input")?.focus();
});

$("#global-search-input")?.addEventListener("input", event => {
  const query = event.target.value.trim().toLowerCase();
  const results = $("#global-search-results");

  if (!query) {
    results.innerHTML = "<small>Start typing to search your workspace.</small>";
    return;
  }

  const pages = Object.entries(pageNames)
    .filter(([key, name]) => `${key} ${name}`.toLowerCase().includes(query))
    .map(([key, name]) => ({ type: "page", id: key, label: name }));

  const tasks = state.tasks
    .filter(task => task.text.toLowerCase().includes(query))
    .map(task => ({ type: "task", id: task.id, label: task.text }));

  const matches = [...pages, ...tasks].slice(0, 15);

  if (!matches.length) {
    results.innerHTML = "<small>No results found.</small>";
    return;
  }

  results.innerHTML = matches.map(item => `
    <button class="search-result-item"
      data-search-type="${escapeHTML(item.type)}"
      data-search-id="${escapeHTML(item.id)}">
      ${escapeHTML(item.label)}
    </button>
  `).join("");
});

$("#global-search-results")?.addEventListener("click", event => {
  const result = event.target.closest("[data-search-type]");
  if (!result) return;

  if (result.dataset.searchType === "page") {
    showPage(result.dataset.searchId);
  } else if (result.dataset.searchType === "task") {
    showPage("tasks");
  }

  closeModal("search-modal");
});

/* NOTIFICATIONS */

$("#notification-button")?.addEventListener("click", () => {
  openModal("notifications-modal");
});

/* MOBILE MENU */

$("#mobile-menu-button")?.addEventListener("click", () => {
  $("#sidebar")?.classList.toggle("open");
});

/* DOCUMENT UPLOAD */

$("#upload-document-button")?.addEventListener("click", () => {
  if (!state.user) {
    toast("Sign in before uploading documents.", "info");
    return;
  }

  $("#document-file-input")?.click();
});

$("#document-file-input")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (!file) return;

  const maxBytes = AUCTORA_CONFIG.limits.maxFileSizeMB * 1024 * 1024;

  if (file.size > maxBytes) {
    toast(`Maximum file size is ${AUCTORA_CONFIG.limits.maxFileSizeMB} MB.`, "error");
    event.target.value = "";
    return;
  }

  toast("File selected. Secure document storage is not connected yet.", "info");
  event.target.value = "";
});

/* WORKFLOWS */

$("#create-workflow")?.addEventListener("click", () => {
  openModal("workflow-modal");
});

$("#workflow-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("#workflow-name").value.trim();
  const description = $("#workflow-description").value.trim();

  if (!name) return;

  if (!Backend.isConfigured() || !state.user) {
    toast("Sign in and connect the server to save workflows.", "error");
    return;
  }

  const button = $('#workflow-form button[type="submit"]');
  setBusy(button, true, "Creating...");

  try {
    await Backend.createWorkflow({ name, description });
    closeModal("workflow-modal");
    $("#workflow-form").reset();
    addActivity(`Created workflow: ${name}`, "success");
    toast("Workflow created.", "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setBusy(button, false);
  }
});

/* ANALYTICS */

function renderAnalytics() {
  $("#analytics-tasks").textContent = state.tasks.length;
  $("#analytics-conversations").textContent = state.conversations.length;
  $("#analytics-documents").textContent = state.documents.length;
  $("#analytics-workflows").textContent = state.workflows.length;
}

/* STATUS */

async function checkBackend() {
  const status = $("#system-status-text");
  const model = $("#assistant-model-status");

  if (!Backend.isConfigured()) {
    if (status) status.textContent = "Preview environment";
    if (model) model.textContent = "Backend not configured";
    return;
  }

  try {
    await Backend.healthCheck();

    if (status) status.textContent = "Server connected";
    if (model) model.textContent = "Server available";
  } catch {
    if (status) status.textContent = "Server unavailable";
    if (model) model.textContent = "Connection unavailable";
  }
}

/* INITIALIZATION */

async function initializeApp() {
  initializeMeta();

  state.tasks = readStorage("tasks", []);
  state.activity = readStorage("activity", []);
  state.conversations = readStorage("conversations", []);
  state.plan = "free";

  renderTasks();
  renderActivity();
  renderAnalytics();
  updateUserInterface();

  const preferences = readStorage("preferences", null);
  if (preferences) {
    if ($("#language-setting")) $("#language-setting").value = preferences.language || "en";
    if ($("#theme-setting")) $("#theme-setting").value = preferences.theme || "dark";
    if ($("#timezone-setting")) $("#timezone-setting").value = preferences.timezone || "Europe/Warsaw";
  }

  const initialPage = location.hash.replace("#", "");
  showPage(pageNames[initialPage] ? initialPage : "dashboard", false);

  await checkBackend();

  if (Backend.isConfigured()) {
    try {
      const result = await Backend.getSession();
      if (result.user) setUser(result.user);
    } catch (error) {
      console.warn("Session not available:", error.message);
    }
  }
}

initializeApp();
