import { describe, expect, it } from "vitest";
import { findDueReminder, latestOccurrence, nextOccurrence, occurrenceKey } from "./reminders";
import type { Reminder } from "../types";

const start = new Date(2026, 11, 28, 9, 0).getTime();
const reminder: Reminder = {
  id: "stretch",
  title: "Stretch",
  scheduledAt: start,
  repeat: "daily",
  enabled: true,
  createdAt: start,
};

describe("reminder scheduling", () => {
  it("finds the latest and next daily occurrence", () => {
    const now = start + 86_400_000 + 30_000;
    expect(latestOccurrence(reminder, now)).toBe(start + 86_400_000);
    expect(nextOccurrence(reminder, now)).toBe(start + 172_800_000);
  });

  it("does not return an occurrence that was dismissed", () => {
    const now = start + 10_000;
    const key = occurrenceKey(reminder, start);
    expect(findDueReminder([reminder], now, new Set([key]))).toBeNull();
  });

  it("does not replay outside the grace window", () => {
    expect(findDueReminder([reminder], start + 61_000, new Set())).toBeNull();
  });
});
