
"use strict";

/* =========================================
   AUCTORA — MAIN APPLICATION SCRIPT
   ========================================= */

const Auctora = (() => {
  const state = {
    tasks: [],
    activePage: "dashboard",
    initialized: false
  };

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => document.querySelectorAll(selector);

  /* ---------- STORAGE ---------- */

  const Storage = {
    load() {
      try {
        const saved = JSON.parse(
          localStorage.getItem("auctora_tasks") || "[]"
        );

        state.tasks = Array.isArray(saved) ? saved : [];
      } catch {
        state.tasks = [];
      }
    },

    save() {
      try {
        localStorage.setItem(
          "auctora_tasks",
          JSON.stringify(state.tasks)
        );
      } catch {
        console.warn("AUCTORA: task storage unavailable.");
      }
    }
  };

  /* ---------- NAVIGATION ---------- */

  const Navigation = {
    init() {
      $$(".nav-item[data-page]").forEach(button => {
        button.addEventListener("click", () => {
          this.open(button.dataset.page);
        });
      });
    },

    open(pageId) {
      const target = document.getElementById(pageId);

      if (!target || !target.classList.contains("page")) return;

      state.activePage = pageId;

      $$(".page").forEach(page => {
        page.classList.toggle("active", page.id === pageId);
      });

      $$(".nav-item[data-page]").forEach(button => {
        button.classList.toggle(
          "active",
          button.dataset.page === pageId
        );
      });

      const activeButton = $(
        `.nav-item[data-page="${pageId}"]`
      );

      const breadcrumb = $("#currentPage");

      if (breadcrumb && activeButton) {
        breadcrumb.textContent =
          activeButton.innerText.trim();
      }

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    }
  };

  /* ---------- TASK MANAGEMENT ---------- */

  const Tasks = {
    init() {
      const addButton = $("#addTask");
      const input = $("#taskInput");

      if (addButton) {
        addButton.addEventListener("click", () => this.add());
      }

      if (input) {
        input.addEventListener("keydown", event => {
          if (event.key === "Enter") this.add();
        });
      }

      this.render();
    },

    add() {
      const input = $("#taskInput");

      if (!input) return;

      const text = input.value.trim();

      if (!text) {
        input.focus();
        return;
      }

      state.tasks.push({
        id: crypto.randomUUID
          ? crypto.randomUUID()
          : String(Date.now()),
        text,
        done: false,
        createdAt: new Date().toISOString()
      });

      Storage.save();

      input.value = "";

      this.render();

      Activity.add(
        "New task created",
        "▤"
      );
    },

    toggle(id) {
      const task = state.tasks.find(item => item.id === id);

      if (!task) return;

      task.done = !task.done;

      Storage.save();
      this.render();
    },

    remove(id) {
      state.tasks = state.tasks.filter(
        task => task.id !== id
      );

      Storage.save();
      this.render();
    },

    render() {
      const container = $("#taskList");

      if (!container) return;

      container.replaceChildren();

      state.tasks.forEach(task => {
        const row = document.createElement("div");

        row.style.cssText = `
          display:flex;
          align-items:center;
          gap:12px;
          padding:14px 0;
          border-bottom:1px solid #25282e;
        `;

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = task.done;

        checkbox.addEventListener("change", () => {
          this.toggle(task.id);
        });

        const label = document.createElement("span");

        label.textContent = task.text;

        label.style.cssText = `
          flex:1;
          font-size:13px;
          color:${task.done ? "#777980" : "#eeeae2"};
          text-decoration:${task.done ? "line-through" : "none"};
        `;

        const remove = document.createElement("button");

        remove.textContent = "Remove";

        remove.style.cssText = `
          background:none;
          border:none;
          color:#b58d69;
          cursor:pointer;
          font-size:11px;
        `;

        remove.addEventListener("click", () => {
          this.remove(task.id);
        });

        row.append(checkbox, label, remove);

        container.appendChild(row);
      });

      const counter = $("#taskCount");

      if (counter) {
        counter.textContent = state.tasks.filter(
          task => !task.done
        ).length;
      }
    }
  };

  /* ---------- ACTIVITY ---------- */

  const Activity = {
    add(message, symbol = "✧") {
      const container = $("#activityList");

      if (!container) return;

      const item = document.createElement("div");

      item.className = "activity";

      const icon = document.createElement("div");
      icon.className = "activity-icon";
      icon.textContent = symbol;

      const content = document.createElement("div");

      const title = document.createElement("div");
      title.className = "activity-text";
      title.textContent = message;

      const time = document.createElement("div");
      time.className = "activity-time";
      time.textContent = "Just now";

      content.append(title, time);
      item.append(icon, content);

      container.prepend(item);
    }
  };

  /* ---------- AI INTERFACE ---------- */

  const Assistant = {
    init() {
      const dashboardButton = $("#sendPrompt");
      const assistantButton = $("#sendAssistant");

      if (dashboardButton) {
        dashboardButton.addEventListener("click", () => {
          this.submit(
            "#prompt",
            "#assistantNotice"
          );
        });
      }

      if (assistantButton) {
        assistantButton.addEventListener("click", () => {
          this.submit(
            "#assistantPrompt",
            "#assistantPageNotice"
          );
        });
      }
    },

    submit(inputSelector, noticeSelector) {
      const input = $(inputSelector);
      const notice = $(noticeSelector);

      if (!input || !notice) return;

      const message = input.value.trim();

      if (!message) {
        notice.textContent =
          "Please enter your request first.";
        return;
      }

      notice.textContent =
        "Request prepared. AI provider integration is not configured yet.";

      Activity.add(
        "AI request prepared",
        "✧"
      );

      console.info(
        "AUCTORA request prepared:",
        message
      );
    }
  };

  /* ---------- DATE ---------- */

  const Clock = {
    init() {
      const element = $("#today");

      if (!element) return;

      element.textContent =
        new Intl.DateTimeFormat("en", {
          dateStyle: "long"
        }).format(new Date());
    }
  };

  /* ---------- INITIALIZATION ---------- */

  function init() {
    if (state.initialized) return;

    state.initialized = true;

    Storage.load();
    Navigation.init();
    Tasks.init();
    Assistant.init();
    Clock.init();

    console.info(
      "AUCTORA application initialized."
    );
  }

  return {
    init,
    state,
    Navigation,
    Tasks,
    Assistant
  };
})();

document.addEventListener(
  "DOMContentLoaded",
  Auctora.init
);
