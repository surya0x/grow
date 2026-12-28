const wib = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const displayMonth = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta", month: "long", year: "numeric",
});

export const subjects = ["Matematika", "Bahasa Indonesia"] as const;

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
}

export function localWib(date: Date) {
  const parts = Object.fromEntries(wib.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function currentMonth() {
  return localWib(new Date()).slice(0, 7);
}

export function monthLabel(month: string) {
  return displayMonth.format(new Date(`${month}-01T00:00:00+07:00`));
}

export function shiftMonth(month: string, by: number) {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7);
}

export function parseWib(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+07:00`);
  return Number.isNaN(date.getTime()) || localWib(date) !== value ? null : date;
}

export function isCycleId(value: unknown): value is string {
  return typeof value === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}
