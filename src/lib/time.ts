const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

export function minutesToLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatClock(isoStr: string): string {
  const d = new Date(isoStr);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function generateSlots(
  startSlot: number,
  endSlot: number,
  slotMinutes: number
): number[] {
  const slots: number[] = [];
  for (let s = startSlot; s < endSlot; s += slotMinutes) {
    slots.push(s);
  }
  return slots;
}

export function formatDateKo(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return `${m}월 ${d}일 (${WEEKDAY_KO[date.getDay()]})`;
}

export function formatDateShortKo(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return `${m}/${d} (${WEEKDAY_KO[date.getDay()]})`;
}

/** Merge contiguous slot numbers (for a single date) into [start, end) ranges. */
export function mergeSlotsToRanges(
  slots: number[],
  slotMinutes: number
): { start: number; end: number }[] {
  const sorted = [...slots].sort((a, b) => a - b);
  const ranges: { start: number; end: number }[] = [];
  for (const slot of sorted) {
    const last = ranges[ranges.length - 1];
    if (last && last.end === slot) {
      last.end = slot + slotMinutes;
    } else {
      ranges.push({ start: slot, end: slot + slotMinutes });
    }
  }
  return ranges;
}

/**
 * Group availability entries (date + slot) by date, merge into contiguous
 * time ranges, and return a human-readable, structured list.
 */
export function summarizeAvailability(
  entries: { date: string; slot: number }[],
  slotMinutes: number
): { date: string; dateLabel: string; ranges: { start: number; end: number; label: string }[] }[] {
  const byDate = new Map<string, number[]>();
  for (const e of entries) {
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date)!.push(e.slot);
  }

  return [...byDate.keys()]
    .sort()
    .map((date) => {
      const ranges = mergeSlotsToRanges(byDate.get(date)!, slotMinutes).map((r) => ({
        ...r,
        label: `${minutesToLabel(r.start)} - ${minutesToLabel(r.end)}`,
      }));
      return { date, dateLabel: formatDateKo(date), ranges };
    });
}

export function timeOptions(stepMinutes = 30): { value: number; label: string }[] {
  const options: { value: number; label: string }[] = [];
  for (let m = 0; m <= 24 * 60; m += stepMinutes) {
    options.push({ value: m, label: m === 24 * 60 ? "24:00" : minutesToLabel(m) });
  }
  return options;
}

export function dateRange(startDate: string, endDate: string): string[] {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  const dates: string[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    dates.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`
    );
  }
  return dates;
}
