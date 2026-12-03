
import { AUCTORA_CONFIG } from "./config.js";
import { Backend } from "./backend.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const STORAGE = {
  tasks: "auctora_tasks_v1",
  activity: "auctora_activity_v1",
  conversations: "auctora_conversations_v1"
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
    console.error("Could not save local data:", error);
  }
}

let tasks = readStorage(STORAGE.tasks, []);
let activity = readStorage(STORAGE.activity, []);
let conversations = readStorage(STORAGE.conversations, 0);

function recordActivity(message) {
  activity.unshift({
    id: crypto.randomUUID?.() || String(Date.now()),
    message,
    date: new Date().toISOString()
  });

  activity = activity.slice(0, 8);
  writeStorage(STORAGE.activity, activity);
  renderActivity();
}

function navigate(pageName) {
  const page = $(`#page-${pageName}`);
  if (!page) return;

  $$(".page").forEach(item => item.classList.remove("active"));
  page.classList.add("active");

  $$(".nav-item").forEach(item => {
    item.classList.toggle("active", item.dataset.page === pageName);
  });

  const title = pageName.charAt(0).toUpperCase() + pageName.slice(1);
  $("#currentPage").textContent =
    pageName === "assistant" ? "AI Assistant" :
    pageName === "agents" ? "AI Agents" : title;

  $("#sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });

  history.replaceState(null, "", `#${pageName}`);
}

function setupNavigation() {
  $$("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      navigate(button.dataset.page);
    });
  });

  $("#mobileMenu")?.addEventListener("click", () => {
    $("#sidebar").classList.toggle("open");
  });

  const initialPage = location.hash.replace("#", "");
  const validPage = $(`#page-${initialPage}`);

  if (validPage) navigate(initialPage);
}

function renderTasks() {
  const list = $("#taskList");
  if (!list) return;

  list.replaceChildren();

  if (!tasks.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No tasks yet. Add your first task above.";
    list.append(empty);
  }

  tasks.forEach(task => {
    const row = document.createElement("div");
    row.className = `task-item${task.done ? " done" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(task.done);
    checkbox.setAttribute("aria-label", "Mark task as complete");

    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      saveTasks();
      renderTasks();
      recordActivity(task.done ? "Completed a task" : "Reopened a task");
    });

    const name = document.createElement("span");
    name.className = "task-name";
    name.textContent = task.text;

    const remove = document.createElement("button");
    remove.className = "delete-task";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Delete task");

    remove.addEventListener("click", () => {
      tasks = tasks.filter(item => item.id !== task.id);
      saveTasks();
      renderTasks();
      recordActivity("Deleted a task");
    });

    row.append(checkbox, name, remove);
    list.append(row);
  });

  const count = tasks.length;
  const label = `${count} ${count === 1 ? "task" : "tasks"}`;

  $("#taskCount").textContent = label;
  $("#dashboardTaskCount").textContent = count;
  $("#analyticsTasks").textContent = count;
}

function saveTasks() {
  writeStorage(STORAGE.tasks, tasks);
}

function setupTaskForm() {
  $("#taskForm")?.addEventListener("submit", event => {
    event.preventDefault();

    const input = $("#taskInput");
    const text = input.value.trim();

    if (!text) return;

    tasks.unshift({
      id: crypto.randomUUID?.() || String(Date.now()),
      text,
      done: false,
      createdAt: new Date().toISOString()
    });

    saveTasks();
    renderTasks();
    recordActivity("Created a task");
    input.value = "";
    input.focus();
  });
}

function renderActivity() {
  const list = $("#activityList");
  if (!list) return;

  list.replaceChildren();

  if (!activity.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "Your recent activity will appear here.";
    list.append(empty);
    return;
  }

  activity.forEach(item => {
    const row = document.createElement("div");
    row.className = "activity-item";

    const dot = document.createElement("span");
    dot.className = "activity-dot";

    const text = document.createElement("span");
    text.textContent = item.message;

    row.append(dot, text);
    list.append(row);
  });
}

function addChatMessage(role, content) {
  const windowElement = $("#chatWindow");
  const row = document.createElement("div");
  row.className = `chat-message ${role}-message`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "user" ? "Y" : "A";

  const body = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = role === "user" ? "YOU" : "AUCTORA";

  const message = document.createElement("p");
  message.textContent = content;

  body.append(name, message);
  row.append(avatar, body);
  windowElement.append(row);
  windowElement.scrollTop = windowElement.scrollHeight;
}

function setupAssistant() {
  $("#assistantForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const input = $("#prompt");
    const message = input.value.trim();
    const notice = $("#assistantNotice");
    const button = $("#sendPrompt");

    if (!message || button.disabled) return;

    addChatMessage("user", message);
    input.value = "";

    conversations += 1;
    writeStorage(STORAGE.conversations, conversations);
    updateCounters();
    recordActivity("Started an AI conversation");

    if (!Backend.isConfigured()) {
      addChatMessage(
        "assistant",
        "Your message is visible in this preview, but the AI server has not been connected yet. To receive real AI responses, AUCTORA needs a secure backend."
      );

      notice.textContent =
        "Preview mode: no AI model received or processed this message.";
      return;
    }

    button.disabled = true;
    button.textContent = "Sending...";

    try {
      const result = await Backend.sendMessage(message);
      const answer = result.answer || result.message || "The server returned no answer.";
      addChatMessage("assistant", answer);
      notice.textContent = "Response received from the connected server.";
    } catch (error) {
      addChatMessage("assistant", "I could not reach the server. Please try again later.");
      notice.textContent = error.message;
    } finally {
      button.disabled = false;
      button.textContent = "Send ↗";
    }
  });
}

function updateCounters() {
  $("#conversationCount").textContent = conversations;
  $("#analyticsConversations").textContent = conversations;
}

function setupDate() {
  const today = $("#today");
  if (!today) return;

  today.textContent = new Intl.DateTimeFormat("en", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date());
}

function initialize() {
  document.title = `${AUCTORA_CONFIG.appName} — AI Workspace`;

  setupNavigation();
  setupTaskForm();
  setupAssistant();
  setupDate();

  renderTasks();
  renderActivity();
  updateCounters();
}

initialize();
