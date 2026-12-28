export interface CalendarCell {
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isPast: boolean;
}

export function getMonthCells(date: Date): CalendarCell[] {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPreviousMonth = new Date(year, month, 0).getDate();
  const cells: CalendarCell[] = [];

  for (let index = 0; index < 42; index += 1) {
    const rawDay = index - firstDay + 1;
    let day = rawDay;
    let inMonth = true;

    if (rawDay <= 0) {
      day = daysInPreviousMonth + rawDay;
      inMonth = false;
    } else if (rawDay > daysInMonth) {
      day = rawDay - daysInMonth;
      inMonth = false;
    }

    cells.push({
      day,
      inMonth,
      isToday: inMonth && day === date.getDate(),
      isPast: inMonth && day < date.getDate(),
    });
  }

  return cells;
}

export function getMonthProgress(date: Date): number {
  return Math.round((date.getDate() / new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()) * 100);
}
