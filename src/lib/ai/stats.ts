/** What each API was asked, added up per day. Kept on this device only. */
export interface DayStat {
  day: string;
  id: string;
  name: string;
  requests: number;
  tokens: number;
  cost: number;
}

const KEY = "vellum:ai-stats";
const day = (d: Date) => d.toLocaleDateString("en-CA");

export function loadStats(): DayStat[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as DayStat[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
const save = (list: DayStat[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-4000)));
  } catch {
    /* Full storage: the numbers are a convenience and can be skipped. */
  }
};

export function recordUse(
  api: { id: string; name: string },
  tokens: number,
  cost: number,
  now = new Date(),
) {
  const list = loadStats();
  let row = list.find((r) => r.id === api.id && r.day === day(now));
  if (!row)
    list.push(
      (row = { day: day(now), id: api.id, name: api.name, requests: 0, tokens: 0, cost: 0 }),
    );
  row.name = api.name;
  row.requests++;
  row.tokens += tokens;
  row.cost += cost;
  save(list);
}

export const PERIODS = [
  ["day", "Today"],
  ["week", "Week"],
  ["month", "Month"],
  ["half", "6 months"],
  ["year", "Year"],
  ["all", "Lifetime"],
  ["custom", "Dates"],
] as const;
export type Period = (typeof PERIODS)[number][0];

/** First and last day of a period ending today. */
export function range(
  period: Period,
  from: string,
  to: string,
  now = new Date(),
): [string, string] {
  if (period === "custom") return [from || "0000-00-00", to || "9999-99-99"];
  if (period === "all") return ["0000-00-00", "9999-99-99"];
  const start = new Date(now);
  if (period === "week") start.setDate(start.getDate() - 6);
  if (period === "month") start.setDate(start.getDate() - 29);
  if (period === "half") start.setMonth(start.getMonth() - 6, start.getDate() + 1);
  if (period === "year")
    start.setFullYear(start.getFullYear() - 1, start.getMonth(), start.getDate() + 1);
  return [day(start), day(now)];
}

export const select = (list: DayStat[], [from, to]: [string, string], api: string) =>
  list.filter((r) => r.day >= from && r.day <= to && (!api || r.id === api));

export function removeStats(span: [string, string], api: string) {
  const gone = new Set(select(loadStats(), span, api).map((r) => `${r.day}|${r.id}`));
  save(loadStats().filter((r) => !gone.has(`${r.day}|${r.id}`)));
}

export type Metric = "requests" | "tokens" | "cost";

/** Points for the chart: by day, or by month once the span is long. Empty days are included. */
export function series(
  rows: DayStat[],
  [from, to]: [string, string],
  metric: Metric,
  now = new Date(),
) {
  const first = from > "0000-00-00" ? from : (rows.map((r) => r.day).sort()[0] ?? day(now));
  const last = to < "9999-99-99" ? to : day(now);
  const days: string[] = [];
  for (
    const d = new Date(`${first}T12:00`);
    day(d) <= last && days.length < 3700;
    d.setDate(d.getDate() + 1)
  )
    days.push(day(d));
  const monthly = days.length > 62;
  const out = new Map<string, number>(days.map((d) => [monthly ? d.slice(0, 7) : d, 0]));
  for (const row of rows) {
    const key = monthly ? row.day.slice(0, 7) : row.day;
    if (out.has(key)) out.set(key, out.get(key)! + row[metric]);
  }
  return [...out];
}

/** Statistics began later than chats did. Once, the totals shown under earlier replies are
 *  added for the days that have none. A chat only remembers the day it was last used. */
export function importFromChats(
  chats: { updated: number; messages: { role: string; from?: string; info?: string }[] }[],
  apis: { id: string; name: string }[],
) {
  const DONE = "vellum:ai-stats-imported";
  if (localStorage.getItem(DONE)) return;
  const list = loadStats();
  const had = new Set(list.map((r) => `${r.day}|${r.name}`));
  const added = new Map<string, DayStat>();
  for (const chat of chats)
    for (const m of chat.messages) {
      const found = /· ([\d,. \u00a0\u202f]+) tokens · (?:\$([\d.]+))?/.exec(m.info ?? "");
      if (m.role !== "ai" || !found) continue;
      const name = (m.from ?? "Earlier requests").split(" · ")[0]!;
      const date = day(new Date(chat.updated));
      const key = `${date}|${name}`;
      if (had.has(key)) continue;
      const id = apis.find((a) => a.name === name)?.id ?? name;
      const row = added.get(key) ?? { day: date, id, name, requests: 0, tokens: 0, cost: 0 };
      row.requests++;
      row.tokens += Number(found[1]!.replace(/\D/g, ""));
      row.cost += Number(found[2] ?? 0) || 0;
      added.set(key, row);
    }
  save([...added.values(), ...list]);
  localStorage.setItem(DONE, "1");
}
