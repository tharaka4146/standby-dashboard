import { initializeApp } from "firebase/app";
import {
  getDatabase,
  onValue,
  ref,
  remove,
  set,
} from "firebase/database";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Unsubscribe,
  type User,
} from "firebase/auth";
import type { DashboardData, Reminder, TodoItem } from "../types";
import { EMPTY_DATA } from "../types";

type DataListener = (data: DashboardData) => void;
const LOCAL_KEY = "standby-local-data";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const cloudConfigured = Object.values(firebaseConfig).every(Boolean);
const app = cloudConfigured ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getDatabase(app) : null;

function readLocal(): DashboardData {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "") as DashboardData;
  } catch {
    return { todos: [...EMPTY_DATA.todos], reminders: [...EMPTY_DATA.reminders] };
  }
}

function writeLocal(data: DashboardData): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
  window.dispatchEvent(new Event("standby-local-change"));
}

export function watchAuth(listener: (user: User | null) => void): Unsubscribe {
  if (!auth) {
    listener(null);
    return () => undefined;
  }
  return onAuthStateChanged(auth, listener);
}

export async function login(email: string, password: string): Promise<void> {
  if (!auth) throw new Error("Firebase is not configured. Add the VITE_FIREBASE_* values first.");
  await signInWithEmailAndPassword(auth, email, password);
}

export async function logout(): Promise<void> {
  if (auth) await signOut(auth);
}

export function subscribeData(user: User | null, listener: DataListener): Unsubscribe {
  if (!db || !user) {
    const emit = () => listener(readLocal());
    emit();
    window.addEventListener("standby-local-change", emit);
    return () => window.removeEventListener("standby-local-change", emit);
  }

  let todos: TodoItem[] = [];
  let reminders: Reminder[] = [];
  const emit = () => listener({ todos: [...todos].sort((a, b) => a.order - b.order), reminders });
  const stopTodos = onValue(ref(db, `users/${user.uid}/todos`), (snapshot) => {
    todos = Object.values((snapshot.val() as Record<string, TodoItem> | null) ?? {});
    emit();
  });
  const stopReminders = onValue(ref(db, `users/${user.uid}/reminders`), (snapshot) => {
    reminders = Object.values((snapshot.val() as Record<string, Reminder> | null) ?? {});
    emit();
  });
  return () => {
    stopTodos();
    stopReminders();
  };
}

export async function saveTodo(user: User | null, todo: TodoItem): Promise<void> {
  if (db && user) {
    await set(ref(db, `users/${user.uid}/todos/${todo.id}`), todo);
    return;
  }
  const data = readLocal();
  const index = data.todos.findIndex((item) => item.id === todo.id);
  if (index >= 0) data.todos[index] = todo;
  else data.todos.push(todo);
  writeLocal(data);
}

export async function removeTodo(user: User | null, id: string): Promise<void> {
  if (db && user) {
    await remove(ref(db, `users/${user.uid}/todos/${id}`));
    return;
  }
  const data = readLocal();
  data.todos = data.todos.filter((item) => item.id !== id);
  writeLocal(data);
}

export async function saveReminder(user: User | null, reminder: Reminder): Promise<void> {
  if (db && user) {
    await set(ref(db, `users/${user.uid}/reminders/${reminder.id}`), reminder);
    return;
  }
  const data = readLocal();
  const index = data.reminders.findIndex((item) => item.id === reminder.id);
  if (index >= 0) data.reminders[index] = reminder;
  else data.reminders.push(reminder);
  writeLocal(data);
}

export async function removeReminder(user: User | null, id: string): Promise<void> {
  if (db && user) {
    await remove(ref(db, `users/${user.uid}/reminders/${id}`));
    return;
  }
  const data = readLocal();
  data.reminders = data.reminders.filter((item) => item.id !== id);
  writeLocal(data);
}
