
import { AUCTORA_CONFIG } from "./config.js";
import { Backend } from "./backend.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const STORAGE = {
  tasks: "auctora_tasks_v1",
  activity: "auctora_activity_v1",
  workflows: "auctora_workflows_v1",
  documents: "auctora_documents_v1"
};

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("Could not save workspace data:", error);
  }
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

/* Navigation */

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
  settings: "Settings"
};

function openPage(page) {
  if (!pageNames[page]) return;

  $$(".page-section").forEach(section => {
    section.classList.toggle("active", section.id === `page-${page}`);
  });

  $$(".nav-item[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const title = $("#current-page-name");
  if (title) title.textContent = pageNames[page];

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    event.preventDefault();
    openPage(pageButton.dataset.page);
  }
});

/* Workspace date */

function updateDate() {
  const dateElement = $("#current-date");
  if (!dateElement) return;

  dateElement.textContent = new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date()).toUpperCase();
}

updateDate();

/* Activity history */

const defaultActivity = [
  {
    id: "initial-1",
    type: "green",
    icon: "✓",
    title: "Workspace initialized",
    description: "Your AUCTORA workspace is ready.",
    time: "Just now"
  },
  {
    id: "initial-2",
    type: "gold",
    icon: "✦",
    title: "AI Command Center",
    description: "Your command interface is available.",
    time: "Today"
  },
  {
    id: "initial-3",
    type: "purple",
    icon: "⌘",
    title: "Agent workspace created",
    description: "Your AI workforce is ready to configure.",
    time: "Today"
  },
  {
    id: "initial-4",
    type: "blue",
    icon: "◈",
    title: "Workspace settings",
    description: "Personal workspace created.",
    time: "Today"
  }
];

let activity = readStorage(STORAGE.activity, defaultActivity);

function saveActivity() {
  writeStorage(STORAGE.activity, activity);
}

function addActivity(type, icon, title, description) {
  activity.unshift({
    id: createId(),
    type,
    icon,
    title,
    description,
    time: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    })
  });

  activity = activity.slice(0, AUCTORA_CONFIG.limits.maxStoredActivity);
  saveActivity();
  renderActivity();
}

function renderActivity() {
  const list = $("#activity-list");
  if (!list) return;

  if (!activity.length) {
    list.innerHTML = '<div class="empty-state">No recent activity.</div>';
    return;
  }

  list.innerHTML = activity.map(item => `
    <div class="activity-item">
      <span class="activity-icon activity-${escapeText(item.type)}">${escapeText(item.icon)}</span>
      <div>
        <strong>${escapeText(item.title)}</strong>
        <p>${escapeText(item.description)}</p>
        <time>${escapeText(item.time)}</time>
      </div>
    </div>
  `).join("");
}

renderActivity();

$("#clear-activity")?.addEventListener("click", () => {
  activity = [];
  saveActivity();
  renderActivity();
});

/* Tasks */

let tasks = readStorage(STORAGE.tasks, []);

function renderTasks() {
  const list = $("#task-list");
  if (!list) return;

  if (!tasks.length) {
    list.innerHTML = '<div class="empty-state">No tasks yet. Add your first task above.</div>';
  } else {
    list.innerHTML = tasks.map(task => `
      <div class="task-row ${task.done ? "done" : ""}" data-id="${escapeText(task.id)}">
        <input type="checkbox" class="task-check" aria-label="Mark task complete" ${task.done ? "checked" : ""}>
        <span>${escapeText(task.text)}</span>
        <button type="button" class="task-delete" aria-label="Delete task">×</button>
      </div>
    `).join("");
  }

  const counter = $("#stat-tasks");
  if (counter) counter.textContent = tasks.length;
}

$("#task-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const input = $("#task-input");
  const text = input?.value.trim();

  if (!text) return;

  if (text.length > AUCTORA_CONFIG.limits.maxTaskLength) {
    alert(`Please keep tasks under ${AUCTORA_CONFIG.limits.maxTaskLength} characters.`);
    return;
  }

  if (tasks.length >= AUCTORA_CONFIG.limits.maxStoredTasks) {
    alert("The local task limit has been reached.");
    return;
  }

  tasks.unshift({
    id: createId(),
    text,
    done: false,
    createdAt: new Date().toISOString()
  });

  writeStorage(STORAGE.tasks, tasks);
  renderTasks();
  input.value = "";

  addActivity("green", "✓", "New task created", text);
});

$("#task-list")?.addEventListener("change", event => {
  if (!event.target.matches(".task-check")) return;

  const row = event.target.closest(".task-row");
  const task = tasks.find(item => item.id === row?.dataset.id);

  if (!task) return;

  task.done = event.target.checked;
  writeStorage(STORAGE.tasks, tasks);
  renderTasks();

  addActivity(
    task.done ? "green" : "gold",
    task.done ? "✓" : "↻",
    task.done ? "Task completed" : "Task reopened",
    task.text
  );
});

$("#task-list")?.addEventListener("click", event => {
  const deleteButton = event.target.closest(".task-delete");
  if (!deleteButton) return;

  const row = deleteButton.closest(".task-row");
  const task = tasks.find(item => item.id === row?.dataset.id);

  tasks = tasks.filter(item => item.id !== row?.dataset.id);
  writeStorage(STORAGE.tasks, tasks);
  renderTasks();

  if (task) {
    addActivity("gold", "−", "Task removed", task.text);
  }
});

renderTasks();

/* Workflow counter */

let workflows = readStorage(STORAGE.workflows, []);
let documents = readStorage(STORAGE.documents, []);

function renderCounters() {
  const workflowCounter = $("#stat-workflows");
  const documentCounter = $("#stat-documents");

  if (workflowCounter) workflowCounter.textContent = workflows.length;
  if (documentCounter) documentCounter.textContent = documents.length;
}

$("#create-workflow")?.addEventListener("click", () => {
  const name = prompt("Enter a name for your workflow:");
  if (!name || !name.trim()) return;

  const workflow = {
    id: createId(),
    name: name.trim(),
    createdAt: new Date().toISOString()
  };

  workflows.unshift(workflow);
  writeStorage(STORAGE.workflows, workflows);
  renderCounters();

  addActivity("purple", "⌘", "Workflow draft created", workflow.name);
  alert("Workflow draft saved locally. Automated execution is not connected yet.");
});

renderCounters();

/* Command suggestions */

$$(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    const input = $("#command-input");
    if (!input) return;

    input.value = button.dataset.prompt || "";
    input.focus();
  });
});

/* Agent shortcuts */

$$(".agent-open").forEach(button => {
  button.addEventListener("click", () => {
    const agent = button.dataset.agent || "AI Agent";
    openPage("assistant");

    const input = $("#assistant-input");
    if (input) {
      input.value = `I would like to work with the ${agent}.`;
      input.focus();
    }
  });
});

/* AI assistant */

function addMessage(text, type) {
  const container = $("#assistant-messages");
  if (!container) return;

  const message = document.createElement("div");
  message.className = `message ${type}`;
  message.textContent = text;
  container.appendChild(message);
  container.scrollTop = container.scrollHeight;
}

async function submitAssistantMessage(input, event) {
  event.preventDefault();

  const message = input?.value.trim();
  if (!message) return;

  input.value = "";
  $(".assistant-empty")?.classList.add("hidden");
  addMessage(message, "user");

  if (!Backend.isConfigured()) {
    addMessage(
      "Your message is displayed in this preview, but the AI provider is not connected yet. A secure AUCTORA backend is required before I can generate a real AI response.",
      "assistant"
    );
    addActivity("gold", "✳", "Assistant message drafted", message.slice(0, 90));
    return;
  }

  try {
    const result = await Backend.sendMessage(message);
    const answer = result?.answer || result?.message || "The server returned no answer.";
    addMessage(String(answer), "assistant");
    addActivity("green", "✳", "Assistant response received", "A response was returned by the connected backend.");
  } catch (error) {
    addMessage(`Could not contact the AUCTORA server: ${error.message}`, "assistant");
  }
}

$("#assistant-form")?.addEventListener("submit", event => {
  submitAssistantMessage($("#assistant-input"), event);
});

$("#command-form")?.addEventListener("submit", event => {
  const input = $("#command-input");
  const message = input?.value.trim();
  if (!message) {
    event.preventDefault();
    input?.focus();
    return;
  }

  event.preventDefault();
  openPage("assistant");

  const assistantInput = $("#assistant-input");
  if (assistantInput) {
    assistantInput.value = message;
    submitAssistantMessage(assistantInput, new Event("submit", {
      cancelable: true
    }));
  }

  input.value = "";
});

/* Search */

$("#search-button")?.addEventListener("click", () => {
  const query = prompt("Search AUCTORA workspace:");
  if (!query || !query.trim()) return;

  const term = query.trim().toLowerCase();

  const matchingTask = tasks.find(task => task.text.toLowerCase().includes(term));
  if (matchingTask) {
    openPage("tasks");
    return;
  }

  const matchingPage = Object.keys(pageNames).find(page =>
    pageNames[page].toLowerCase().includes(term)
  );

  if (matchingPage) {
    openPage(matchingPage);
  } else {
    alert("No matching page or task was found in this preview.");
  }
});

/* Preview-only controls */

$("#attach-button")?.addEventListener("click", () => {
  alert("File uploads will be available after secure document storage is connected.");
});

$("#mode-button")?.addEventListener("click", event => {
  const button = event.currentTarget;
  button.innerHTML = "◈ <span>Standard mode</span>";
  alert("Additional AI modes will be available after the AI backend is connected.");
});

$(".notification-button")?.addEventListener("click", () => {
  alert("You have no new notifications in this preview.");
});

console.info(`${AUCTORA_CONFIG.appName} ${AUCTORA_CONFIG.version} initialized.`);
console.info("Backend configured:", Backend.isConfigured());
