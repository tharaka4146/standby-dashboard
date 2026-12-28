import { describe, expect, it } from "vitest";
import { getMonthCells, getMonthProgress } from "./calendar";

describe("calendar", () => {
  it("builds a complete six-week month grid", () => {
    const cells = getMonthCells(new Date(2026, 11, 28));
    expect(cells).toHaveLength(42);
    expect(cells.filter((cell) => cell.inMonth)).toHaveLength(31);
    expect(cells.find((cell) => cell.isToday)?.day).toBe(28);
  });

  it("calculates elapsed month percentage", () => {
    expect(getMonthProgress(new Date(2026, 11, 28))).toBe(90);
  });
});
