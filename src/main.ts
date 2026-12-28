import "./styles.css";
import type { User } from "firebase/auth";
import { getMonthCells, getMonthProgress } from "./lib/calendar";
import {
  cloudConfigured,
  login,
  logout,
  removeReminder,
  removeTodo,
  saveReminder,
  saveTodo,
  subscribeData,
  watchAuth,
} from "./lib/data";
import { findDueReminder, occurrenceKey } from "./lib/reminders";
import type { DashboardData, Reminder, ReminderRepeat, ScreenId, TodoItem } from "./types";
import { EMPTY_DATA } from "./types";

const screens: ScreenId[] = ["now", "tasks", "calendar", "manage"];
const weekdayAccents = ["#ff554d", "#ff8a3d", "#ffd23f", "#83d65b", "#35c8bf", "#5a8cff", "#bd68ee"];
const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root was not found");

let data: DashboardData = EMPTY_DATA;
let currentUser: User | null = null;
let unsubscribeData: () => void = () => undefined;
let activeReminder: { reminder: Reminder; occurrence: number } | null = null;
let audioContext: AudioContext | null = null;
let renderedDateKey = "";
const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
let currentScreen = (localStorage.getItem("standby-screen") as ScreenId | null) ?? "now";
if (!screens.includes(currentScreen)) currentScreen = "now";

app.innerHTML = `
  <main class="shell">
    <div class="offline-badge" id="mode-badge"></div>
    <section class="viewport">
      <div class="track" id="track">
        <article class="scene now-scene" data-screen="now">
          <div class="clock-panel">
            <svg class="analog-clock" viewBox="0 0 300 300" aria-label="Analog clock">
              <g id="clock-marks"></g>
              <line id="hour-hand" class="hand hour-hand" x1="150" y1="150" x2="150" y2="84"></line>
              <line id="minute-hand" class="hand minute-hand" x1="150" y1="150" x2="150" y2="54"></line>
              <line id="second-hand" class="hand second-hand" x1="150" y1="162" x2="150" y2="42"></line>
              <circle class="clock-pin" cx="150" cy="150" r="7"></circle>
            </svg>
            <div class="digital-block">
              <div id="digital-time" class="digital-time">00:00</div>
              <div id="full-date" class="eyebrow"></div>
            </div>
          </div>
          <aside class="today-panel">
            <div>
              <div id="month-label" class="eyebrow accent-text"></div>
              <div id="day-number" class="day-number"></div>
              <div id="weekday-label" class="weekday-label"></div>
            </div>
            <div class="progress-block">
              <div class="progress-copy"><span>MONTH</span><strong id="month-progress"></strong></div>
              <div class="progress-track"><span id="month-progress-bar"></span></div>
            </div>
            <div id="today-tasks" class="today-tasks"></div>
          </aside>
        </article>

        <article class="scene tasks-scene" data-screen="tasks">
          <header class="scene-header">
            <div><span class="eyebrow accent-text">TODAY</span><h1>Things to do</h1></div>
            <strong id="task-count" class="hero-count">0</strong>
          </header>
          <div id="task-list" class="task-list"></div>
        </article>

        <article class="scene calendar-scene" data-screen="calendar">
          <header class="calendar-header">
            <div><span id="calendar-year" class="eyebrow accent-text"></span><h1 id="calendar-month"></h1></div>
            <div class="calendar-legend"><i></i> TODAY</div>
          </header>
          <div class="month-grid weekdays"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div>
          <div id="month-grid" class="month-grid"></div>
        </article>

        <article class="scene manage-scene" data-screen="manage">
          <header class="manage-header"><div><span class="eyebrow accent-text">CONTROL DESK</span><h1>Manage standby</h1></div><div id="auth-box"></div></header>
          <div class="manage-columns">
            <section class="manager-card">
              <h2>Tasks</h2>
              <form id="todo-form" class="editor-form">
                <input id="todo-id" type="hidden" />
                <label>Task<input id="todo-title" maxlength="80" required placeholder="What needs doing?" /></label>
                <button class="primary-button" type="submit">Save task</button>
              </form>
              <div id="manage-todos" class="manage-list"></div>
            </section>
            <section class="manager-card">
              <h2>Reminders</h2>
              <form id="reminder-form" class="editor-form">
                <input id="reminder-id" type="hidden" />
                <label>Message<input id="reminder-title" maxlength="80" required placeholder="Time to stretch" /></label>
                <div class="form-row">
                  <label>When<input id="reminder-time" type="datetime-local" required /></label>
                  <label>Repeat<select id="reminder-repeat"><option value="once">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>
                </div>
                <button class="primary-button" type="submit">Save reminder</button>
              </form>
              <div id="manage-reminders" class="manage-list"></div>
            </section>
          </div>
        </article>
      </div>
    </section>

    <nav class="screen-nav" aria-label="Dashboard screens">
      <button data-go="now">NOW</button><button data-go="tasks">TASKS</button><button data-go="calendar">MONTH</button><button class="manage-nav" data-go="manage">MANAGE</button>
    </nav>
  </main>

  <div id="auth-gate" class="auth-gate" hidden>
    <form id="gate-form" class="auth-card">
      <span class="eyebrow accent-text">PRIVATE DASHBOARD</span>
      <h2>Sign in to sync</h2>
      <p>Use the same Firebase account on your laptop and phones.</p>
      <input id="gate-email" type="email" autocomplete="username" placeholder="Email" required>
      <input id="gate-password" type="password" autocomplete="current-password" placeholder="Password" required>
      <button class="primary-button">Sign in</button>
      <small id="gate-error"></small>
    </form>
  </div>

  <div id="reminder-overlay" class="reminder-overlay" role="alertdialog" aria-modal="true" hidden>
    <div class="reminder-content">
      <span class="eyebrow">REMINDER</span><div class="reminder-pulse"></div>
      <h2 id="active-reminder-title"></h2><p id="active-reminder-time"></p>
      <div class="reminder-actions"><button id="snooze-reminder">Snooze 5 min</button><button id="dismiss-reminder" class="primary-button">Done</button></div>
    </div>
  </div>
`;

const $ = <T extends HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
};

function createId(): string {
  if ("randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildClockFace(): void {
  const marks = $("#clock-marks");
  const parts: string[] = [];
  for (let index = 0; index < 60; index += 1) {
    const angle = index * 6;
    const major = index % 5 === 0;
    parts.push(`<line class="tick ${major ? "major" : ""}" x1="150" y1="${major ? 20 : 26}" x2="150" y2="${major ? 38 : 34}" transform="rotate(${angle} 150 150)"></line>`);
  }
  for (let number = 1; number <= 12; number += 1) {
    const angle = (number * 30 - 90) * Math.PI / 180;
    const x = 150 + Math.cos(angle) * 92;
    const y = 150 + Math.sin(angle) * 92 + 8;
    parts.push(`<text class="clock-number" x="${x}" y="${y}" text-anchor="middle">${number}</text>`);
  }
  marks.innerHTML = parts.join("");
}

function setScreen(screen: ScreenId): void {
  if (screen === "manage" && matchMedia("(max-width: 800px)").matches) return;
  currentScreen = screen;
  localStorage.setItem("standby-screen", screen);
  $("#track").style.transform = `translateX(-${screens.indexOf(screen) * 100}%)`;
  document.querySelectorAll<HTMLButtonElement>("[data-go]").forEach((button) => {
    button.classList.toggle("active", button.dataset.go === screen);
  });
}

function updateTime(): void {
  const now = new Date();
  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hours = now.getHours() % 12 + minutes / 60;
  $("#second-hand").style.transform = `rotate(${seconds * 6}deg)`;
  $("#minute-hand").style.transform = `rotate(${minutes * 6}deg)`;
  $("#hour-hand").style.transform = `rotate(${hours * 30}deg)`;
  $("#digital-time").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  document.documentElement.style.setProperty("--accent", weekdayAccents[now.getDay()] ?? weekdayAccents[0]!);
  const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  if (dateKey !== renderedDateKey) {
    renderedDateKey = dateKey;
    renderDate(now);
  }
  checkReminders(now.getTime());
}

function renderDate(now: Date): void {
  const zonePart = new Intl.DateTimeFormat([], { timeZoneName: "long" })
    .formatToParts(now)
    .find((part) => part.type === "timeZoneName");
  const dateLabel = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  $("#full-date").textContent = `${zonePart?.value ?? "Local time"} · ${dateLabel}`;
  $("#month-label").textContent = now.toLocaleDateString([], { month: "long" }).toUpperCase();
  $("#day-number").textContent = String(now.getDate()).padStart(2, "0");
  $("#weekday-label").textContent = now.toLocaleDateString([], { weekday: "long" }).toUpperCase();
  const progress = getMonthProgress(now);
  $("#month-progress").textContent = `${progress}%`;
  $("#month-progress-bar").style.width = `${progress}%`;
  $("#calendar-year").textContent = String(now.getFullYear());
  $("#calendar-month").textContent = now.toLocaleDateString([], { month: "long" });
  const grid = $("#month-grid");
  grid.innerHTML = "";
  getMonthCells(now).forEach((cell) => {
    const item = document.createElement("span");
    item.textContent = String(cell.day);
    item.className = [!cell.inMonth ? "outside" : "", cell.isPast ? "past" : "", cell.isToday ? "today" : ""].filter(Boolean).join(" ");
    grid.append(item);
  });
}

async function toggleTodo(todo: TodoItem): Promise<void> {
  await saveTodo(currentUser, { ...todo, completed: !todo.completed });
}

function renderData(): void {
  const openCount = data.todos.filter((todo) => !todo.completed).length;
  $("#task-count").textContent = String(openCount).padStart(2, "0");
  const list = $("#task-list");
  list.innerHTML = "";
  if (!data.todos.length) list.innerHTML = `<div class="empty-state">Your day is clear.<small>Add tasks from Manage on your laptop.</small></div>`;
  data.todos.slice(0, 7).forEach((todo, index) => {
    const button = document.createElement("button");
    button.className = `task-row ${todo.completed ? "completed" : ""}`;
    button.innerHTML = `<span class="task-check">${todo.completed ? "✓" : ""}</span><span class="task-index">${String(index + 1).padStart(2, "0")}</span><span class="task-copy"></span>`;
    button.querySelector(".task-copy")!.textContent = todo.title;
    button.addEventListener("click", () => void toggleTodo(todo));
    list.append(button);
  });

  const todayTasks = $("#today-tasks");
  todayTasks.innerHTML = "";
  data.todos.filter((todo) => !todo.completed).slice(0, 3).forEach((todo) => {
    const line = document.createElement("div");
    line.innerHTML = `<i></i><span></span>`;
    line.querySelector("span")!.textContent = todo.title;
    todayTasks.append(line);
  });
  if (!todayTasks.children.length) todayTasks.innerHTML = `<div class="all-done">ALL CLEAR</div>`;
  renderManagers();
}

function renderManagers(): void {
  const todoList = $("#manage-todos");
  todoList.innerHTML = "";
  data.todos.forEach((todo, index) => {
    const row = document.createElement("div");
    row.className = "manage-row";
    const title = document.createElement("span");
    title.textContent = todo.title;
    const controls = document.createElement("div");
    controls.innerHTML = `<button title="Move up">↑</button><button title="Move down">↓</button><button title="Edit">EDIT</button><button title="Delete">×</button>`;
    const buttons = controls.querySelectorAll("button");
    buttons[0]?.addEventListener("click", () => void reorderTodo(index, -1));
    buttons[1]?.addEventListener("click", () => void reorderTodo(index, 1));
    buttons[2]?.addEventListener("click", () => editTodo(todo));
    buttons[3]?.addEventListener("click", () => void removeTodo(currentUser, todo.id));
    row.append(title, controls);
    todoList.append(row);
  });

  const reminderList = $("#manage-reminders");
  reminderList.innerHTML = "";
  data.reminders.sort((a, b) => a.scheduledAt - b.scheduledAt).forEach((reminder) => {
    const row = document.createElement("div");
    row.className = "manage-row";
    const title = document.createElement("span");
    title.innerHTML = `<strong></strong><small>${new Date(reminder.scheduledAt).toLocaleString()} · ${reminder.repeat}</small>`;
    title.querySelector("strong")!.textContent = reminder.title;
    const controls = document.createElement("div");
    controls.innerHTML = `<button>EDIT</button><button>×</button>`;
    controls.children[0]?.addEventListener("click", () => editReminder(reminder));
    controls.children[1]?.addEventListener("click", () => void removeReminder(currentUser, reminder.id));
    row.append(title, controls);
    reminderList.append(row);
  });
}

async function reorderTodo(index: number, direction: number): Promise<void> {
  const otherIndex = index + direction;
  const current = data.todos[index];
  const other = data.todos[otherIndex];
  if (!current || !other) return;
  const currentOrder = current.order;
  await Promise.all([saveTodo(currentUser, { ...current, order: other.order }), saveTodo(currentUser, { ...other, order: currentOrder })]);
}

function editTodo(todo: TodoItem): void {
  ($("#todo-id") as HTMLInputElement).value = todo.id;
  ($("#todo-title") as HTMLInputElement).value = todo.title;
  ($("#todo-title") as HTMLInputElement).focus();
}

function editReminder(reminder: Reminder): void {
  ($("#reminder-id") as HTMLInputElement).value = reminder.id;
  ($("#reminder-title") as HTMLInputElement).value = reminder.title;
  const local = new Date(reminder.scheduledAt - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  ($("#reminder-time") as HTMLInputElement).value = local;
  ($("#reminder-repeat") as HTMLSelectElement).value = reminder.repeat;
}

function dismissedKeys(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem("standby-dismissed") ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

function checkReminders(now: number): void {
  if (activeReminder) return;
  const snoozeRaw = localStorage.getItem("standby-snooze");
  if (snoozeRaw) {
    try {
      const snooze = JSON.parse(snoozeRaw) as { id: string; occurrence: number; at: number };
      const reminder = data.reminders.find((item) => item.id === snooze.id);
      if (reminder && now >= snooze.at) {
        localStorage.removeItem("standby-snooze");
        showReminder(reminder, snooze.occurrence);
        return;
      }
    } catch {
      localStorage.removeItem("standby-snooze");
    }
  }
  const due = findDueReminder(data.reminders, now, dismissedKeys());
  if (due) showReminder(due.reminder, due.occurrence);
}

function showReminder(reminder: Reminder, occurrence: number): void {
  activeReminder = { reminder, occurrence };
  $("#active-reminder-title").textContent = reminder.title;
  $("#active-reminder-time").textContent = new Date(occurrence).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  $("#reminder-overlay").hidden = false;
  playDing();
}

function closeReminder(dismiss: boolean): void {
  if (!activeReminder) return;
  if (dismiss) {
    const keys = dismissedKeys();
    keys.add(occurrenceKey(activeReminder.reminder, activeReminder.occurrence));
    localStorage.setItem("standby-dismissed", JSON.stringify([...keys].slice(-100)));
  } else {
    localStorage.setItem("standby-snooze", JSON.stringify({ id: activeReminder.reminder.id, occurrence: activeReminder.occurrence, at: Date.now() + 300_000 }));
  }
  activeReminder = null;
  $("#reminder-overlay").hidden = true;
}

function playDing(): void {
  if (!audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(740, audioContext.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(980, audioContext.currentTime + 0.12);
  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.2, audioContext.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.38);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.4);
}

function unlockAudio(): void {
  if (!audioContext && AudioContextConstructor) audioContext = new AudioContextConstructor();
  if (audioContext?.state === "suspended") void audioContext.resume();
}

function renderAuth(): void {
  const authBox = $("#auth-box");
  const gate = $("#auth-gate");
  authBox.innerHTML = "";
  if (!cloudConfigured) {
    gate.hidden = true;
    authBox.innerHTML = `<span class="mode-note">LOCAL MODE · add Firebase values to sync</span>`;
    return;
  }
  if (currentUser) {
    gate.hidden = true;
    const button = document.createElement("button");
    button.textContent = "SIGN OUT";
    button.addEventListener("click", () => void logout());
    authBox.append(button);
    return;
  }
  gate.hidden = false;
  authBox.innerHTML = `<form id="login-form" class="login-form"><input id="login-email" type="email" placeholder="Email" required><input id="login-password" type="password" placeholder="Password" required><button class="primary-button">Sign in</button></form>`;
  $("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await login(($("#login-email") as HTMLInputElement).value, ($("#login-password") as HTMLInputElement).value);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Could not sign in");
    }
  });
}

function bindEvents(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-go]").forEach((button) => button.addEventListener("click", () => setScreen(button.dataset.go as ScreenId)));
  $("#todo-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const idInput = $("#todo-id") as HTMLInputElement;
    const titleInput = $("#todo-title") as HTMLInputElement;
    const existing = data.todos.find((todo) => todo.id === idInput.value);
    const todo: TodoItem = { id: existing?.id ?? createId(), title: titleInput.value.trim(), completed: existing?.completed ?? false, order: existing?.order ?? Date.now(), createdAt: existing?.createdAt ?? Date.now() };
    void saveTodo(currentUser, todo);
    idInput.value = "";
    titleInput.value = "";
  });
  $("#reminder-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const idInput = $("#reminder-id") as HTMLInputElement;
    const existing = data.reminders.find((reminder) => reminder.id === idInput.value);
    const reminder: Reminder = {
      id: existing?.id ?? createId(),
      title: ($("#reminder-title") as HTMLInputElement).value.trim(),
      scheduledAt: new Date(($("#reminder-time") as HTMLInputElement).value).getTime(),
      repeat: ($("#reminder-repeat") as HTMLSelectElement).value as ReminderRepeat,
      enabled: true,
      createdAt: existing?.createdAt ?? Date.now(),
    };
    void saveReminder(currentUser, reminder);
    ($("#reminder-form") as HTMLFormElement).reset();
    idInput.value = "";
  });
  $("#dismiss-reminder").addEventListener("click", () => closeReminder(true));
  $("#snooze-reminder").addEventListener("click", () => closeReminder(false));
  $("#gate-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const error = $("#gate-error");
    error.textContent = "";
    try {
      await login(($("#gate-email") as HTMLInputElement).value, ($("#gate-password") as HTMLInputElement).value);
    } catch (loginError) {
      error.textContent = loginError instanceof Error ? loginError.message : "Could not sign in";
    }
  });
  document.addEventListener("pointerdown", unlockAudio, { once: true });
  document.addEventListener("touchstart", unlockAudio, { once: true, passive: true });

  let touchStart = 0;
  $(".viewport").addEventListener("touchstart", (event) => { touchStart = event.touches[0]?.clientX ?? 0; }, { passive: true });
  $(".viewport").addEventListener("touchend", (event) => {
    const change = (event.changedTouches[0]?.clientX ?? touchStart) - touchStart;
    if (Math.abs(change) < 60) return;
    const visibleScreens = matchMedia("(max-width: 800px)").matches ? screens.slice(0, 3) : screens;
    const index = visibleScreens.indexOf(currentScreen);
    const next = visibleScreens[Math.max(0, Math.min(visibleScreens.length - 1, index + (change < 0 ? 1 : -1)))];
    if (next) setScreen(next);
  }, { passive: true });
}

buildClockFace();
bindEvents();
setScreen(currentScreen);
renderAuth();
updateTime();
setInterval(updateTime, 1000);

watchAuth((user) => {
  currentUser = user;
  unsubscribeData();
  unsubscribeData = subscribeData(user, (nextData) => {
    data = nextData;
    renderData();
  });
  $("#mode-badge").textContent = cloudConfigured ? (user ? "SYNCED" : "SIGN IN") : "LOCAL";
  renderAuth();
});

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`));
}
