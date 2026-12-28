import type { Reminder } from "../types";

const DAY = 86_400_000;
const WEEK = DAY * 7;

export function occurrenceKey(reminder: Reminder, occurrence: number): string {
  return `${reminder.id}:${occurrence}`;
}

export function latestOccurrence(reminder: Reminder, now: number): number | null {
  if (!reminder.enabled || now < reminder.scheduledAt) return null;
  if (reminder.repeat === "once") return reminder.scheduledAt;

  const interval = reminder.repeat === "daily" ? DAY : WEEK;
  return reminder.scheduledAt + Math.floor((now - reminder.scheduledAt) / interval) * interval;
}

export function findDueReminder(
  reminders: Reminder[],
  now: number,
  dismissed: Set<string>,
  graceMs = 60_000,
): { reminder: Reminder; occurrence: number } | null {
  for (const reminder of reminders) {
    const occurrence = latestOccurrence(reminder, now);
    if (
      occurrence !== null &&
      now - occurrence <= graceMs &&
      !dismissed.has(occurrenceKey(reminder, occurrence))
    ) {
      return { reminder, occurrence };
    }
  }
  return null;
}

export function nextOccurrence(reminder: Reminder, now: number): number | null {
  if (!reminder.enabled) return null;
  if (now < reminder.scheduledAt) return reminder.scheduledAt;
  if (reminder.repeat === "once") return null;
  const interval = reminder.repeat === "daily" ? DAY : WEEK;
  return reminder.scheduledAt + (Math.floor((now - reminder.scheduledAt) / interval) + 1) * interval;
}
