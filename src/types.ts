export type ScreenId = "now" | "tasks" | "calendar" | "manage";
export type ReminderRepeat = "once" | "daily" | "weekly";

export interface TodoItem {
  id: string;
  title: string;
  completed: boolean;
  order: number;
  createdAt: number;
}

export interface Reminder {
  id: string;
  title: string;
  scheduledAt: number;
  repeat: ReminderRepeat;
  enabled: boolean;
  createdAt: number;
}

export interface DashboardData {
  todos: TodoItem[];
  reminders: Reminder[];
}

export const EMPTY_DATA: DashboardData = { todos: [], reminders: [] };
