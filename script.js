
import { Backend } from "./backend.js";
import { AUCTORA_CONFIG } from "./config.js";

const pageNames = {
  dashboard: "Dashboard",
  assistant: "AI Assistant",
  agents: "AI Agents",
  tasks: "Tasks",
  research: "Research",
  documents: "Documents",
  workflows: "Workflows",
  memory: "Memory",
  integrations: "Integrations",
  analytics: "Analytics",
  settings: "Settings"
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const STORAGE = AUCTORA_CONFIG.storage.prefix;

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(STORAGE + key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(STORAGE + key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("AUCTORA storage error:", error);
    return false;
  }
}

// NAVIGATION

const pageScroll = {};
let currentPage = "dashboard";

function showPage(page, options = {}) {
  if (!pageNames[page]) page = "dashboard";

  const nextSection = $(`#page-${page}`);
  if (!nextSection) return;

  if (currentPage !== page) {
    pageScroll[currentPage] = window.scrollY;
  }

  $$(".page-section").forEach(section => {
    section.classList.remove("active", "page-enter");
    section.setAttribute("aria-hidden", "true");
  });

  nextSection.classList.add("active");
  nextSection.setAttribute("aria-hidden", "false");

  $$("[data-page]").forEach(button => {
    const active = button.dataset.page === page;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  const title = $("#current-page-name");
  if (title) title.textContent = pageNames[page];

  currentPage = page;

  if (!options.fromHistory) {
    history.pushState({ page }, "", `#${page}`);
  }

  window.scrollTo({
    top: options.restoreScroll ? (pageScroll[page] || 0) : 0,
    behavior: "auto"
  });

  void nextSection.offsetWidth;
  nextSection.classList.add("page-enter");
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-page]");
  if (!button) return;

  event.preventDefault();
  showPage(button.dataset.page);
});

window.addEventListener("popstate", event => {
  const page = event.state?.page || location.hash.slice(1) || "dashboard";

  showPage(page, {
    fromHistory: true,
    restoreScroll: true
  });
});

const initialPage = location.hash.slice(1);

showPage(
  pageNames[initialPage] ? initialPage : "dashboard",
  { fromHistory: true }
);

// ACTIVITY

let activity = readStorage("activity", []);

function addActivity(message) {
  activity.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    message,
    date: new Date().toISOString()
  });

  activity = activity.slice(
    0,
    AUCTORA_CONFIG.limits.maxStoredActivity
  );

  writeStorage("activity", activity);
  renderActivity();
}

function renderActivity() {
  const list = $("#activity-list");
  if (!list) return;

  list.replaceChildren();

  activity.forEach(entry => {
    const item = document.createElement("div");
    item.className = "activity-item";

    const message = document.createElement("span");
    message.textContent = entry.message;

    const date = document.createElement("small");
    date.textContent = new Date(entry.date).toLocaleString();

    item.append(message, date);
    list.appendChild(item);
  });
}

$("#clear-activity")?.addEventListener("click", () => {
  activity = [];
  writeStorage("activity", activity);
  renderActivity();
});

renderActivity();

// TASKS

let tasks = readStorage("tasks", []);

const taskForm = $("#task-form");
const taskInput = $("#task-input");
const taskList = $("#task-list");

function saveTasks() {
  tasks = tasks.slice(0, AUCTORA_CONFIG.limits.maxStoredTasks);
  writeStorage("tasks", tasks);
  renderTasks();
}

function renderTasks() {
  if (!taskList) return;

  taskList.replaceChildren();

  tasks.forEach(task => {
    const item = document.createElement("div");
    item.className = "task-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(task.done);
    checkbox.setAttribute("aria-label", "Mark task as complete");

    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      saveTasks();
      addActivity(
        task.done ? "Task completed" : "Task reopened"
      );
    });

    const text = document.createElement("span");
    text.textContent = task.text;

    if (task.done) {
      text.classList.add("task-completed");
    }

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Delete task");

    remove.addEventListener("click", () => {
      tasks = tasks.filter(entry => entry.id !== task.id);
      saveTasks();
      addActivity("Task deleted");
    });

    item.append(checkbox, text, remove);
    taskList.appendChild(item);
  });

  const counter = $("#stat-tasks");
  if (counter) counter.textContent = tasks.length;
}

taskForm?.addEventListener("submit", event => {
  event.preventDefault();

  const value = taskInput?.value.trim();
  if (!value) return;

  if (value.length > AUCTORA_CONFIG.limits.maxTaskLength) {
    alert(
      `Task must be no longer than ${AUCTORA_CONFIG.limits.maxTaskLength} characters.`
    );
    return;
  }

  if (tasks.length >= AUCTORA_CONFIG.limits.maxStoredTasks) {
    alert("Task storage limit reached.");
    return;
  }

  tasks.push({
    id: crypto.randomUUID(),
    text: value,
    done: false,
    createdAt: new Date().toISOString()
  });

  taskInput.value = "";
  saveTasks();
  addActivity("New task created");
});

renderTasks();

// ASSISTANT

let conversations = readStorage("conversations", []);
let conversationId = readStorage("conversationId", null);

const assistantForm = $("#assistant-form");
const assistantInput = $("#assistant-input");
const assistantMessages = $("#assistant-messages");

let assistantBusy = false;

function saveConversation() {
  writeStorage("conversations", conversations);
  writeStorage("conversationId", conversationId);
}

function addMessage(text, type) {
  if (!assistantMessages) return null;

  const message = document.createElement("div");
  message.className = `message ${type}`;
  message.textContent = text;

  assistantMessages.appendChild(message);
  assistantMessages.scrollTop = assistantMessages.scrollHeight;

  return message;
}

function renderConversation() {
  if (!assistantMessages) return;

  assistantMessages.replaceChildren();

  conversations.forEach(entry => {
    addMessage(
      entry.text,
      entry.role === "user" ? "user-message" : "assistant-message"
    );
  });
}

function extractAssistantResponse(data) {
  if (typeof data === "string") return data;

  return (
    data?.message ||
    data?.response ||
    data?.content ||
    data?.text ||
    data?.reply ||
    null
  );
}

async function sendAssistantMessage(text) {
  if (assistantBusy) return;

  const message = text.trim();
  if (!message) return;

  if (message.length > AUCTORA_CONFIG.limits.maxMessageLength) {
    addMessage(
      `Message is too long. Maximum: ${AUCTORA_CONFIG.limits.maxMessageLength} characters.`,
      "assistant-message"
    );
    return;
  }

  assistantBusy = true;

  const submitButton = $('button[type="submit"]', assistantForm);
  if (submitButton) submitButton.disabled = true;

  conversations.push({
    role: "user",
    text: message,
    date: new Date().toISOString()
  });

  addMessage(message, "user-message");
  addActivity("New assistant message");

  const loadingMessage = addMessage(
    "Connecting to AUCTORA...",
    "assistant-message"
  );

  try {
    if (!Backend.isConfigured()) {
      throw new Error(
        "AI is not connected yet. A secure AUCTORA backend must be deployed first."
      );
    }

    const result = await Backend.sendMessage(
      message,
      conversationId
    );

    const response = extractAssistantResponse(result);

    if (!response) {
      throw new Error(
        "The server returned an empty or unsupported response."
      );
    }

    conversationId = result.conversationId || conversationId;

    if (loadingMessage) loadingMessage.remove();

    conversations.push({
      role: "assistant",
      text: response,
      date: new Date().toISOString()
    });

    addMessage(response, "assistant-message");
    addActivity("Assistant response received");

    saveConversation();
  } catch (error) {
    if (loadingMessage) loadingMessage.remove();

    addMessage(
      `Unable to complete request: ${error.message}`,
      "assistant-message"
    );

    console.error("AUCTORA assistant error:", error);
  } finally {
    assistantBusy = false;
    if (submitButton) submitButton.disabled = false;
    assistantInput?.focus();
  }
}

assistantForm?.addEventListener("submit", event => {
  event.preventDefault();

  const message = assistantInput?.value.trim();
  if (!message) return;

  assistantInput.value = "";
  sendAssistantMessage(message);
});

renderConversation();

// MAIN COMMAND

$("#command-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const input = $("#command-input");
  const message = input?.value.trim();

  if (!message) return;

  input.value = "";
  showPage("assistant");

  sendAssistantMessage(message);
});

// QUICK NAVIGATION

$("#create-workflow")?.addEventListener("click", () => {
  showPage("workflows");
});

$$(".agent-open").forEach(button => {
  button.addEventListener("click", () => {
    showPage("agents");
  });
});

// DASHBOARD COUNTERS

const workflowCounter = $("#stat-workflows");
const documentCounter = $("#stat-documents");

if (workflowCounter) workflowCounter.textContent = "0";
if (documentCounter) documentCounter.textContent = "0";

// APPLICATION STATUS

console.info(
  `${AUCTORA_CONFIG.appName} ${AUCTORA_CONFIG.version} initialized.`,
  {
    backendConfigured: Backend.isConfigured(),
    environment: AUCTORA_CONFIG.environment
  }
);
