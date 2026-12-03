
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

const pageScroll = {};
let currentPage = "dashboard";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function showPage(page, options = {}) {
  if (!pageNames[page]) page = "dashboard";

  const nextSection = $(`#page-${page}`);
  if (!nextSection) return;

  if (currentPage !== page) {
    pageScroll[currentPage] = window.scrollY;
  }

  $$(".page-section").forEach(section => {
    section.classList.remove("active");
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
    behavior: "instant"
  });

  nextSection.classList.remove("page-enter");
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
  showPage(page, { fromHistory: true, restoreScroll: true });
});

const initialPage = location.hash.slice(1);
showPage(pageNames[initialPage] ? initialPage : "dashboard", {
  fromHistory: true
});

// Tasks
const taskForm = $("#task-form");
const taskInput = $("#task-input");
const taskList = $("#task-list");

let tasks = JSON.parse(localStorage.getItem("auctora-tasks") || "[]");

function saveTasks() {
  localStorage.setItem("auctora-tasks", JSON.stringify(tasks));
  renderTasks();
}

function renderTasks() {
  if (!taskList) return;

  taskList.innerHTML = "";

  tasks.forEach((task, index) => {
    const item = document.createElement("div");
    item.className = "task-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", () => {
      tasks[index].done = checkbox.checked;
      saveTasks();
    });

    const text = document.createElement("span");
    text.textContent = task.text;
    if (task.done) text.classList.add("task-completed");

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Delete task");
    remove.addEventListener("click", () => {
      tasks.splice(index, 1);
      saveTasks();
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

  tasks.push({ text: value, done: false });
  taskInput.value = "";
  saveTasks();
});

renderTasks();

// Activity
let activity = JSON.parse(localStorage.getItem("auctora-activity") || "[]");

function addActivity(message) {
  activity.unshift({
    message,
    date: new Date().toLocaleString()
  });

  activity = activity.slice(0, 20);
  localStorage.setItem("auctora-activity", JSON.stringify(activity));
  renderActivity();
}

function renderActivity() {
  const list = $("#activity-list");
  if (!list) return;

  list.innerHTML = "";

  activity.forEach(entry => {
    const item = document.createElement("div");
    item.className = "activity-item";

    const message = document.createElement("span");
    message.textContent = entry.message;

    const date = document.createElement("small");
    date.textContent = entry.date;

    item.append(message, date);
    list.appendChild(item);
  });
}

$("#clear-activity")?.addEventListener("click", () => {
  activity = [];
  localStorage.removeItem("auctora-activity");
  renderActivity();
});

renderActivity();

// Main command form
$("#command-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const input = $("#command-input");
  if (!input?.value.trim()) return;

  const message = input.value.trim();
  input.value = "";

  showPage("assistant");

  const assistantInput = $("#assistant-input");
  if (assistantInput) {
    assistantInput.value = message;
    assistantInput.focus();
  }
});

// Assistant interface
const assistantForm = $("#assistant-form");
const assistantInput = $("#assistant-input");
const assistantMessages = $("#assistant-messages");

function addMessage(text, type) {
  if (!assistantMessages) return;

  const message = document.createElement("div");
  message.className = `message ${type}`;
  message.textContent = text;

  assistantMessages.appendChild(message);
  assistantMessages.scrollTop = assistantMessages.scrollHeight;
}

assistantForm?.addEventListener("submit", event => {
  event.preventDefault();

  const message = assistantInput?.value.trim();
  if (!message) return;

  addMessage(message, "user-message");
  assistantInput.value = "";

  addActivity("New assistant message");

  addMessage(
    "AUCTORA interface is ready. Connect the secure backend and AI provider to enable live AI responses.",
    "assistant-message"
  );
});

// Quick navigation
$("#create-workflow")?.addEventListener("click", () => {
  showPage("workflows");
});

$$(".agent-open").forEach(button => {
  button.addEventListener("click", () => showPage("agents"));
});

// Update dashboard counters
const workflowCounter = $("#stat-workflows");
const documentCounter = $("#stat-documents");

if (workflowCounter) workflowCounter.textContent = "0";
if (documentCounter) documentCounter.textContent = "0";
