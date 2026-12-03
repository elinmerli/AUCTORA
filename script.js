
import { AUCTORA_CONFIG, getStorageKey, getPlan } from "./config.js";
import { Backend } from "./backend.js";

/* =========================================================
   AUCTORA — APPLICATION CORE
   Frontend preview + secure backend integration
========================================================= */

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
  busy: false,
  currentConversationId: null
};

const PAGE_NAMES = {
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

const AGENTS = {
  research: {
    title: "Research Agent",
    description: "Explore topics and create structured research summaries.",
    icon: "⌕"
  },
  productivity: {
    title: "Productivity Agent",
    description: "Organize priorities and build practical action plans.",
    icon: "◈"
  },
  business: {
    title: "Business Analyst",
    description: "Analyze business ideas, markets and opportunities.",
    icon: "▥"
  }
};

/* =========================================================
   GENERAL UTILITIES
========================================================= */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function createId() {
  if (globalThis.crypto?.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function readStorage(name, fallback) {
  try {
    const value = localStorage.getItem(getStorageKey(name));
    return value === null ? fallback : JSON.parse(value);
  } catch (error) {
    console.warn("AUCTORA storage read failed:", error);
    return fallback;
  }
}

function writeStorage(name, value) {
  try {
    localStorage.setItem(getStorageKey(name), JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn("AUCTORA storage write failed:", error);
    toast("Unable to save data on this device.", "error");
    return false;
  }
}

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function toast(message, type = "info") {
  let container = $("#toast-container");

  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.append(container);
  }

  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  item.setAttribute("role", "status");

  container.append(item);

  window.setTimeout(() => {
    item.remove();
  }, 4000);
}

function setFormMessage(element, message, type = "") {
  if (!element) return;

  element.textContent = message;
  element.className = `auth-message ${type}`.trim();
  element.hidden = !message;
}

function setBusy(button, busy, busyText = "Please wait...") {
  if (!button) return;

  if (busy) {
    if (!button.dataset.originalText) {
      button.dataset.originalText = button.textContent;
    }

    button.disabled = true;
    button.textContent = busyText;
    button.setAttribute("aria-busy", "true");
  } else {
    button.disabled = false;

    if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
      delete button.dataset.originalText;
    }

    button.removeAttribute("aria-busy");
  }
}

function setText(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value ?? "";
}

function setValue(selector, value) {
  const element = $(selector);
  if (element) element.value = value ?? "";
}

function isBackendReady() {
  return Boolean(Backend.isConfigured());
}

function getErrorMessage(error) {
  return error?.message || "Something went wrong. Please try again.";
}

function extractUser(result) {
  return result?.user ||
    result?.data?.user ||
    result?.profile ||
    null;
}

function extractAssistantText(result) {
  if (typeof result === "string") return result;

  if (Array.isArray(result?.content)) {
    return result.content
      .filter(item => item.type === "text")
      .map(item => item.text)
      .join("\n");
  }

  return result?.message ||
    result?.response ||
    result?.text ||
    result?.reply ||
    result?.content ||
    "The assistant returned an empty response.";
}

/* =========================================================
   ACTIVITY
========================================================= */

function addActivity(message, type = "info") {
  state.activity.unshift({
    id: createId(),
    message,
    type,
    date: new Date().toISOString()
  });

  state.activity = state.activity.slice(
    0,
    AUCTORA_CONFIG.limits.maxActivity || 50
  );

  writeStorage("activity", state.activity);
  renderActivity();
}

function renderActivity() {
  const list = $("#activity-list");
  if (!list) return;

  if (!state.activity.length) {
    list.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">◷</span>
        <strong>No activity yet</strong>
        <small>Your recent actions will appear here.</small>
      </div>
    `;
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

/* =========================================================
   NAVIGATION
========================================================= */

function getSectionName(section) {
  return section.dataset.pageSection ||
    section.id?.replace(/^page-/, "") ||
    "";
}

function showPage(page, updateHistory = true) {
  if (!PAGE_NAMES[page]) return;

  state.page = page;

  const sections = $$(".page-section, [data-page-section]");

  sections.forEach(section => {
    const active = getSectionName(section) === page;

    section.classList.toggle("active", active);
    section.setAttribute("aria-hidden", String(!active));
  });

  $$(".nav-item[data-page]").forEach(button => {
    const active = button.dataset.page === page;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  setText("#current-page-name", PAGE_NAMES[page]);

  if (updateHistory) {
    history.pushState({ page }, "", `#${page}`);
  }

  $("#sidebar")?.classList.remove("open");

  if (page === "analytics") renderAnalytics();
  if (page === "billing") loadSubscription();
  if (page === "settings") loadProfile();
  if (page === "workflows") loadWorkflows();
  if (page === "documents") loadDocuments();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-page]");
  if (!button) return;

  const page = button.dataset.page;

  if (!PAGE_NAMES[page]) return;

  event.preventDefault();
  showPage(page);

  const modal = button.closest(".modal-overlay");
  if (modal) closeModal(modal);
});

window.addEventListener("popstate", () => {
  const page = location.hash.slice(1) || "dashboard";
  showPage(PAGE_NAMES[page] ? page : "dashboard", false);
});

/* =========================================================
   MODALS
========================================================= */

function getModal(modal) {
  if (typeof modal === "string") {
    return document.getElementById(modal);
  }

  return modal;
}

function openModal(id) {
  const modal = getModal(id);
  if (!modal) return;

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal(id) {
  const modal = getModal(id);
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
    $$(".modal-overlay.open").forEach(modal => closeModal(modal));
  }
});

/* =========================================================
   DATE AND VERSION
========================================================= */

function initializeMeta() {
  const date = $("#current-date");

  if (date) {
    date.textContent = new Intl.DateTimeFormat("en", {
      dateStyle: "full"
    }).format(new Date());
  }

  setText("#footer-year", new Date().getFullYear());
  setText("#app-version", `v${AUCTORA_CONFIG.version}`);
}

/* =========================================================
   TASKS — LOCAL PREVIEW STORAGE
========================================================= */

function loadTasks() {
  const saved = readStorage("tasks", []);
  state.tasks = Array.isArray(saved) ? saved : [];
  renderTasks();
}

function renderTasks() {
  const list = $("#task-list");

  if (list) {
    if (!state.tasks.length) {
      list.innerHTML = `
        <div class="empty-state">
          <span class="empty-state-icon">☷</span>
          <strong>No tasks yet</strong>
          <small>Create your first task above.</small>
        </div>
      `;
    } else {
      list.innerHTML = state.tasks.map(task => `
        <div class="task-row ${task.done ? "done" : ""}"
             data-task-id="${escapeHTML(task.id)}">
          <input
            type="checkbox"
            data-task-toggle="${escapeHTML(task.id)}"
            ${task.done ? "checked" : ""}
            aria-label="Complete task"
          >
          <span>${escapeHTML(task.text)}</span>
          <button
            class="task-delete"
            type="button"
            data-task-delete="${escapeHTML(task.id)}"
            aria-label="Delete task"
          >×</button>
        </div>
      `).join("");
    }
  }

  const completed = state.tasks.filter(task => task.done).length;

  setText("#stat-tasks", completed);
  setText("#analytics-tasks", state.tasks.length);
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
    id: createId(),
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
    task.done
      ? `Completed task: ${task.text}`
      : `Reopened task: ${task.text}`,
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
  toast("Task deleted.", "success");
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

/* =========================================================
   AI ASSISTANT
========================================================= */

function renderMessage(role, content, time = new Date().toISOString()) {
  const container = $("#assistant-messages");
  if (!container) return;

  const message = document.createElement("div");

  message.className = role === "user"
    ? "message user-message"
    : "message assistant-message";

  const text = document.createElement("div");
  text.textContent = String(content ?? "");

  const timestamp = document.createElement("small");
  timestamp.className = "message-time";
  timestamp.textContent = formatDate(time);

  message.append(text, timestamp);
  container.append(message);

  const empty = $(".assistant-empty");
  if (empty) empty.hidden = true;

  const area = $("#assistant-message-area");

  if (area) {
    area.scrollTo({
      top: area.scrollHeight,
      behavior: "smooth"
    });
  }
}

function saveConversationMessage(role, content) {
  if (!state.currentConversationId) {
    state.currentConversationId = createId();

    state.conversations.unshift({
      id: state.currentConversationId,
      title: String(content).slice(0, 60),
      messages: [],
      createdAt: new Date().toISOString()
    });
  }

  const conversation = state.conversations.find(
    item => item.id === state.currentConversationId
  );

  if (!conversation) return;

  conversation.messages.push({
    role,
    content,
    date: new Date().toISOString()
  });

  writeStorage("conversations", state.conversations);
}

async function sendAssistantMessage(message) {
  if (state.busy) return;

  const clean = String(message || "").trim();
  if (!clean) return;

  if (clean.length > AUCTORA_CONFIG.limits.maxMessageLength) {
    toast("Your message is too long.", "error");
    return;
  }

  state.busy = true;

  renderMessage("user", clean);
  saveConversationMessage("user", clean);

  const button = $('#assistant-form button[type="submit"]');
  setBusy(button, true, "Sending...");

  try {
    if (!isBackendReady()) {
      const previewMessage =
        "AUCTORA Preview: your message has been added to this conversation. Connect the secure backend and configure the AI provider to receive real AI responses.";

      renderMessage("assistant", previewMessage);
      saveConversationMessage("assistant", previewMessage);
      return;
    }

    const result = await Backend.sendMessage(
      clean,
      state.currentConversationId
    );

    const answer = extractAssistantText(result);

    renderMessage("assistant", answer);
    saveConversationMessage("assistant", answer);

    addActivity("Received an AI assistant response.", "success");
  } catch (error) {
    const message = `Unable to complete the request: ${getErrorMessage(error)}`;

    renderMessage("assistant", message);
    saveConversationMessage("assistant", message);

    toast(getErrorMessage(error), "error");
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

    if (!input) return;

    input.value = button.dataset.prompt || "";
    input.focus();
  });
});

$("#new-conversation-button")?.addEventListener("click", () => {
  state.currentConversationId = null;

  const messages = $("#assistant-messages");
  if (messages) messages.replaceChildren();

  const empty = $(".assistant-empty");
  if (empty) empty.hidden = false;

  toast("New conversation started.", "success");
});

/* =========================================================
   AI AGENTS
========================================================= */

function openAgent(agent) {
  const info = AGENTS[agent];
  if (!info) {
    toast("This agent is not available.", "error");
    return;
  }

  state.agent = agent;

  setText("#agent-modal-title", info.title);
  setText("#agent-modal-description", info.description);
  setText("#agent-modal-icon", info.icon);

  setValue("#agent-task-input", "");
  setText("#agent-result", "");

  openModal("agent-modal");
}

document.addEventListener("click", event => {
  const button = event.target.closest(
    ".agent-open, [data-agent-open]"
  );

  if (!button) return;

  const parent = button.closest("[data-agent], [data-agent-open]");

  const agent =
    button.dataset.agentOpen ||
    button.dataset.agent ||
    parent?.dataset.agent ||
    parent?.dataset.agentOpen;

  if (agent) openAgent(agent);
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

  if (resultElement) {
    resultElement.textContent = "Processing your request...";
  }

  try {
    if (!isBackendReady()) {
      if (resultElement) {
        resultElement.textContent =
          "Preview mode: this agent's interface is ready, but the AI server is not connected.";
      }
      return;
    }

    const result = await Backend.runAgent(state.agent, task);

    if (resultElement) {
      resultElement.textContent = extractAssistantText(result);
    }

    addActivity(`${AGENTS[state.agent].title} completed a request.`, "success");
  } catch (error) {
    if (resultElement) {
      resultElement.textContent = getErrorMessage(error);
    }

    toast(getErrorMessage(error), "error");
  } finally {
    setBusy(button, false);
  }
});

/* =========================================================
   AUTHENTICATION
========================================================= */

function setAuthMode(mode) {
  state.authMode = mode === "register" ? "register" : "login";

  $$(".auth-tab").forEach(tab => {
    tab.classList.toggle(
      "active",
      tab.dataset.authTab === state.authMode
    );
  });

  const registering = state.authMode === "register";

  setText(
    "#auth-title",
    registering ? "Create your account." : "Welcome back."
  );

  setText(
    "#auth-description",
    registering
      ? "Create an account to set up your workspace."
      : "Sign in to access your workspace."
  );

  const name = $("#auth-name");
  const nameLabel = $("#auth-name-label");
  const consent = $("#auth-consent");
  const forgot = $("#forgot-password-button");
  const password = $("#auth-password");
  const submit = $("#auth-submit-button");

  if (name) name.hidden = !registering;
  if (nameLabel) nameLabel.hidden = !registering;
  if (consent) consent.hidden = !registering;
  if (forgot) forgot.hidden = registering;

  if (password) {
    password.autocomplete = registering
      ? "new-password"
      : "current-password";
  }

  if (submit) {
    submit.textContent = registering
      ? "Create account"
      : "Sign in";
  }

  setFormMessage($("#auth-message"), "");
}

$$("[data-auth-tab]").forEach(button => {
  button.addEventListener("click", () => {
    setAuthMode(button.dataset.authTab);
  });
});

function updateUserInterface() {
  const user = state.user;

  const name =
    user?.name ||
    user?.user_metadata?.name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Guest User";

  const email = user?.email || "Not signed in";
  const initial = name.charAt(0).toUpperCase() || "G";

  setText("#sidebar-user-name", name);
  setText("#sidebar-user-email", email);
  setText("#sidebar-avatar", initial);
  setText("#topbar-account-button", initial);
  setText("#account-modal-avatar", initial);
  setText("#account-modal-name", name);
  setText("#account-modal-email", email);

  const signedIn = Boolean(user);

  const signOutButton = $("#account-sign-out-button");
  const signInButton = $("#account-sign-in-button");

  if (signOutButton) signOutButton.hidden = !signedIn;
  if (signInButton) signInButton.hidden = signedIn;

  const plan = getPlan(state.plan);

  setText("#workspace-plan", `${plan.name} Plan`);
  setText("#current-plan-name", `${plan.name} Plan`);
  setText("#subscription-status", state.plan.toUpperCase());
}

function setUser(user) {
  state.user = user || null;
  updateUserInterface();
}

$("#account-button")?.addEventListener("click", () => {
  openModal("account-modal");
});

$("#topbar-account-button")?.addEventListener("click", () => {
  openModal("account-modal");
});

$("#account-sign-in-button")?.addEventListener("click", () => {
  closeModal("account-modal");
  setAuthMode("login");
  openModal("auth-modal");
});

$("#auth-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("#auth-email")?.value.trim() || "";
  const password = $("#auth-password")?.value || "";
  const name = $("#auth-name")?.value.trim() || "";
  const message = $("#auth-message");
  const button = $("#auth-submit-button");

  if (!email || !password) {
    setFormMessage(message, "Enter your email and password.", "error");
    return;
  }

  if (state.authMode === "register" && !name) {
    setFormMessage(message, "Enter your name.", "error");
    return;
  }

  if (
    state.authMode === "register" &&
    !$("#terms-checkbox")?.checked
  ) {
    setFormMessage(
      message,
      "Please confirm the terms before continuing.",
      "error"
    );
    return;
  }

  if (!isBackendReady()) {
    setFormMessage(
      message,
      "Authentication is not connected yet. Configure the backend first.",
      "error"
    );
    return;
  }

  setBusy(button, true);

  try {
    const result = state.authMode === "register"
      ? await Backend.register({ name, email, password })
      : await Backend.login({ email, password });

    const user = extractUser(result);

    if (user) {
      setUser(user);
      closeModal("auth-modal");
      addActivity(
        state.authMode === "register"
          ? "Created an AUCTORA account."
          : "Signed in to AUCTORA.",
        "success"
      );

      toast(
        state.authMode === "register"
          ? "Account created."
          : "Welcome to AUCTORA.",
        "success"
      );
    } else {
      setFormMessage(
        message,
        result?.message ||
          "Request completed. Check your email if verification is required.",
        "success"
      );
    }
  } catch (error) {
    setFormMessage(message, getErrorMessage(error), "error");
  } finally {
    setBusy(button, false);
  }
});

$("#forgot-password-button")?.addEventListener("click", async () => {
  const email = $("#auth-email")?.value.trim() || "";

  if (!email) {
    setFormMessage(
      $("#auth-message"),
      "Enter your email address first.",
      "error"
    );
    return;
  }

  if (!isBackendReady()) {
    setFormMessage(
      $("#auth-message"),
      "The server is not connected yet.",
      "error"
    );
    return;
  }

  try {
    const result = await Backend.requestPasswordReset(email);

    setFormMessage(
      $("#auth-message"),
      result.message ||
        "If the account exists, password reset instructions will be sent.",
      "success"
    );
  } catch (error) {
    setFormMessage(
      $("#auth-message"),
      getErrorMessage(error),
      "error"
    );
  }
});

async function signOut() {
  try {
    if (isBackendReady() && state.user) {
      await Backend.logout();
    }

    setUser(null);
    state.plan = "free";

    closeModal("account-modal");

    toast("Signed out.", "success");
  } catch (error) {
    toast(getErrorMessage(error), "error");
  }
}

$("#sign-out-button")?.addEventListener("click", signOut);
$("#account-sign-out-button")?.addEventListener("click", signOut);

/* =========================================================
   PROFILE AND SETTINGS
========================================================= */

async function loadProfile() {
  if (!state.user || !isBackendReady()) return;

  try {
    const result = await Backend.getProfile();
    const profile = result.profile || result;

    setValue("#profile-name", profile.name || "");
    setValue(
      "#profile-email",
      profile.email || state.user.email || ""
    );
  } catch (error) {
    console.warn("Profile unavailable:", getErrorMessage(error));
  }
}

$("#profile-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!state.user || !isBackendReady()) {
    toast(
      "Sign in and connect the server to update your profile.",
      "error"
    );
    return;
  }

  const name = $("#profile-name")?.value.trim() || "";

  if (!name) {
    toast("Enter your name.", "error");
    return;
  }

  try {
    const result = await Backend.updateProfile({ name });

    if (result.profile) {
      setUser({ ...state.user, ...result.profile });
    } else {
      setUser({ ...state.user, name });
    }

    toast("Profile updated.", "success");
    addActivity("Updated profile details.", "success");
  } catch (error) {
    toast(getErrorMessage(error), "error");
  }
});

$("#save-preferences-button")?.addEventListener("click", () => {
  const preferences = {
    language: $("#language-setting")?.value || "en",
    theme: $("#theme-setting")?.value || "dark",
    timezone: $("#timezone-setting")?.value || "Europe/Warsaw"
  };

  if (writeStorage("preferences", preferences)) {
    toast("Preferences saved on this device.", "success");
  }
});

$("#change-password-button")?.addEventListener("click", () => {
  toast(
    "Password changes must be completed through the authentication service.",
    "info"
  );
});

/* =========================================================
   BILLING — CHECKOUT PREPARATION
========================================================= */

function openCheckout(planId) {
  const plan = getPlan(planId);

  if (!plan || planId === "free") return;

  state.selectedPlan = planId;

  setText("#checkout-plan-name", plan.name);
  setText("#checkout-plan-price", `${plan.price} / month`);

  setText(
    "#checkout-description",
    "This is a plan preview. Checkout requires a configured billing backend."
  );

  setFormMessage($("#checkout-message"), "");
  openModal("checkout-modal");
}

$$("[data-plan]").forEach(button => {
  button.addEventListener("click", () => {
    const plan = button.dataset.plan;

    if (plan === "free") {
      toast("You are viewing the Free plan.", "info");
      return;
    }

    openCheckout(plan);
  });
});

async function loadSubscription() {
  if (!isBackendReady() || !state.user) return;

  try {
    const result = await Backend.getSubscription();

    if (
      result.plan &&
      ["free", "pro", "business"].includes(result.plan)
    ) {
      state.plan = result.plan;
      updateUserInterface();
    }
  } catch (error) {
    console.warn(
      "Subscription information unavailable:",
      getErrorMessage(error)
    );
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

  if (!isBackendReady()) {
    setFormMessage(
      $("#checkout-message"),
      "Billing is not connected. No payment has been made.",
      "error"
    );
    return;
  }

  setFormMessage(
    $("#checkout-message"),
    "Payment processing must be configured and tested by the account owner before checkout is enabled.",
    "error"
  );
});

/* =========================================================
   GLOBAL SEARCH
========================================================= */

$("#search-button")?.addEventListener("click", () => {
  openModal("search-modal");
  $("#global-search-input")?.focus();
});

$("#global-search-input")?.addEventListener("input", event => {
  const query = event.target.value.trim().toLowerCase();
  const results = $("#global-search-results");

  if (!results) return;

  if (!query) {
    results.textContent = "Start typing to search your workspace.";
    return;
  }

  const pages = Object.entries(PAGE_NAMES)
    .filter(([key, name]) =>
      `${key} ${name}`.toLowerCase().includes(query)
    )
    .map(([key, name]) => ({
      type: "page",
      id: key,
      label: name
    }));

  const tasks = state.tasks
    .filter(task => task.text.toLowerCase().includes(query))
    .map(task => ({
      type: "task",
      id: task.id,
      label: task.text
    }));

  const matches = [...pages, ...tasks].slice(0, 15);

  if (!matches.length) {
    results.textContent = "No results found.";
    return;
  }

  results.replaceChildren();

  matches.forEach(item => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "search-result-item";
    button.dataset.searchType = item.type;
    button.dataset.searchId = item.id;
    button.textContent = item.label;

    results.append(button);
  });
});

$("#global-search-results")?.addEventListener("click", event => {
  const button = event.target.closest("[data-search-type]");
  if (!button) return;

  if (button.dataset.searchType === "page") {
    showPage(button.dataset.searchId);
  }

  if (button.dataset.searchType === "task") {
    showPage("tasks");
  }

  closeModal("search-modal");
});

/* =========================================================
   NOTIFICATIONS AND MOBILE NAVIGATION
========================================================= */

$("#notification-button, .notification-button")?.addEventListener(
  "click",
  () => openModal("notifications-modal")
);

$("#mobile-menu-button")?.addEventListener("click", () => {
  $("#sidebar")?.classList.toggle("open");
});

/* =========================================================
   DOCUMENTS — PREVIEW ONLY
========================================================= */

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

  const maxBytes =
    (AUCTORA_CONFIG.limits.maxFileSizeMB || 20) * 1024 * 1024;

  if (file.size > maxBytes) {
    toast(
      `Maximum file size is ${AUCTORA_CONFIG.limits.maxFileSizeMB} MB.`,
      "error"
    );
    event.target.value = "";
    return;
  }

  toast(
    "File selected. Secure document storage is not connected yet.",
    "info"
  );

  event.target.value = "";
});

async function loadDocuments() {
  if (!state.user || !isBackendReady()) return;

  try {
    const result = await Backend.getDocuments();
    state.documents = result.documents || [];
    renderAnalytics();
  } catch (error) {
    console.warn("Documents unavailable:", getErrorMessage(error));
  }
}

/* =========================================================
   WORKFLOWS
========================================================= */

$("#create-workflow")?.addEventListener("click", () => {
  openModal("workflow-modal");
});

async function loadWorkflows() {
  if (!state.user || !isBackendReady()) return;

  try {
    const result = await Backend.getWorkflows();
    state.workflows = result.workflows || [];
    renderAnalytics();
  } catch (error) {
    console.warn("Workflows unavailable:", getErrorMessage(error));
  }
}

$("#workflow-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("#workflow-name")?.value.trim() || "";
  const description =
    $("#workflow-description")?.value.trim() || "";

  if (!name) {
    toast("Enter a workflow name.", "error");
    return;
  }

  if (!state.user || !isBackendReady()) {
    toast(
      "Sign in and connect the server to save workflows.",
      "error"
    );
    return;
  }

  const button = $('#workflow-form button[type="submit"]');
  setBusy(button, true, "Creating...");

  try {
    await Backend.createWorkflow({ name, description });

    closeModal("workflow-modal");
    $("#workflow-form")?.reset();

    await loadWorkflows();

    addActivity(`Created workflow: ${name}`, "success");
    toast("Workflow created.", "success");
  } catch (error) {
    toast(getErrorMessage(error), "error");
  } finally {
    setBusy(button, false);
  }
});

/* =========================================================
   ANALYTICS
========================================================= */

function renderAnalytics() {
  setText("#analytics-tasks", state.tasks.length);
  setText("#analytics-conversations", state.conversations.length);
  setText("#analytics-documents", state.documents.length);
  setText("#analytics-workflows", state.workflows.length);

  setText("#stat-workflows", state.workflows.length);
  setText("#stat-documents", state.documents.length);
}

/* =========================================================
   BACKEND STATUS
========================================================= */

async function checkBackend() {
  const status = $("#system-status-text");
  const model = $("#assistant-model-status");

  if (!isBackendReady()) {
    if (status) status.textContent = "Preview environment";
    if (model) model.textContent = "Backend not configured";
    return;
  }

  try {
    await Backend.healthCheck();

    if (status) status.textContent = "Server connected";
    if (model) model.textContent = "Server available";
  } catch (error) {
    if (status) status.textContent = "Server unavailable";
    if (model) model.textContent = "Connection unavailable";

    console.warn("Backend health check failed:", getErrorMessage(error));
  }
}

/* =========================================================
   INITIALIZATION
========================================================= */

async function initializeApp() {
  initializeMeta();

  loadTasks();

  const savedActivity = readStorage("activity", []);
  state.activity = Array.isArray(savedActivity) ? savedActivity : [];

  const savedConversations = readStorage("conversations", []);
  state.conversations = Array.isArray(savedConversations)
    ? savedConversations
    : [];

  const savedPreferences = readStorage("preferences", null);

  if (savedPreferences) {
    setValue("#language-setting", savedPreferences.language || "en");
    setValue("#theme-setting", savedPreferences.theme || "dark");
    setValue(
      "#timezone-setting",
      savedPreferences.timezone || "Europe/Warsaw"
    );
  }

  renderActivity();
  renderAnalytics();
  updateUserInterface();

  const initialPage = location.hash.slice(1);

  showPage(
    PAGE_NAMES[initialPage] ? initialPage : "dashboard",
    false
  );

  await checkBackend();

  if (isBackendReady()) {
    try {
      const result = await Backend.getSession();
      const user = extractUser(result);

      if (user) {
        setUser(user);
        await loadSubscription();
      }
    } catch (error) {
      console.warn("No active session:", getErrorMessage(error));
    }
  }

  document.documentElement.classList.add("app-ready");
}

initializeApp();
