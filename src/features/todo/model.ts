/**
 * model.ts — vazifalar: turlar va sof funksiyalar (xotira va bildirishnomasiz — sinash oson).
 *   Todo     — bitta vazifa. day: 'YYYY-MM-DD' yoki null (Keyinroq).
 *   Routine  — kunlik reja: tanlangan hafta kunlarida o'zi paydo bo'ladi (kundalikdagi haftalik reja).
 *   Routine'ning har kungi nusxasi — oddiy Todo, routine maydoni bilan (id = `${routine}:${day}`).
 */
import { dayKey } from '@/core/date';

export type ListId = 'shaxsiy' | 'ish' | 'oqish';
export const LISTS: { id: ListId; title: string }[] = [
  { id: 'shaxsiy', title: 'Shaxsiy' }, { id: 'ish', title: 'Ish' }, { id: 'oqish', title: "O'qish" },
];
/** Eslatma: necha daqiqa oldin (null — yo'q). */
export const REMINDS: { v: number | null; title: string }[] = [
  { v: 0, title: "O'z vaqtida" }, { v: 15, title: '15 daq oldin' }, { v: 60, title: '1 soat oldin' }, { v: null, title: "Yo'q" },
];
export const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];   // 0 = dushanba

export interface Todo {
  id: string;
  title: string;
  day: string | null;
  time?: string;              // 'HH:MM'
  remind?: number | null;     // daqiqa oldin
  list: ListId;
  done: boolean;
  doneAt?: number;
  created: number;
  routine?: string;           // kunlik reja nusxasi bo'lsa
  notif?: string;             // rejalashtirilgan bildirishnoma id
}
export interface Routine {
  id: string;
  title: string;
  days: number[];             // 0..6 (Du..Ya)
  time?: string;
  remind?: number | null;
  list: ListId;
  created: number;
}
export interface TodoData { todos: Todo[]; routines: Routine[]; imported?: string; skipped?: string[] }
export const EMPTY: TodoData = { todos: [], routines: [] };

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const addDays = (d: string, n: number) => {
  const [y, m, dd] = d.split('-').map(Number);
  return dayKey(new Date(y, m - 1, dd + n));
};
/** 0 = dushanba … 6 = yakshanba */
export const weekday = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number);
  return (new Date(y, m - 1, dd).getDay() + 6) % 7;
};

/** "18:00 sport", "sport 9:30", "ertaga 7:00 yugurish" → sarlavha, kun, vaqt. */
export function parseQuick(text: string, today = dayKey()): { title: string; day: string | null; time?: string } {
  let t = ` ${text.trim()} `;
  let day: string | null = today;
  if (/\s(ertaga|ertaga:)\s/i.test(t)) { day = addDays(today, 1); t = t.replace(/\s(ertaga:?)\s/i, ' '); }
  else if (/\s(indinga|indinga:)\s/i.test(t)) { day = addDays(today, 2); t = t.replace(/\s(indinga:?)\s/i, ' '); }
  else if (/\s(keyinroq|keyin)\s/i.test(t)) { day = null; t = t.replace(/\s(keyinroq|keyin)\s/i, ' '); }
  let time: string | undefined;
  const m = t.match(/\s(\d{1,2})[:.](\d{2})\s/);
  if (m && +m[1] < 24 && +m[2] < 60) { time = `${m[1].padStart(2, '0')}:${m[2]}`; t = t.replace(m[0], ' '); }
  return { title: t.replace(/\s+/g, ' ').trim(), day, time };
}

/** Berilgan kun uchun kunlik reja nusxalari (hali yo'q bo'lsa yaratiladi). O'chirilganlari (skipped) qaytmaydi. */
export function ensureRoutines(d: TodoData, days: string[]): TodoData {
  const have = new Set(d.todos.map((x) => x.id));
  const skip = new Set(d.skipped ?? []);
  const add: Todo[] = [];
  for (const day of days) {
    const wd = weekday(day);
    for (const r of d.routines) {
      const id = `${r.id}:${day}`;
      if (r.days.includes(wd) && !have.has(id) && !skip.has(id) && r.created <= endOf(day)) {
        add.push({ id, title: r.title, day, time: r.time, remind: r.remind, list: r.list, done: false, created: Date.now(), routine: r.id });
      }
    }
  }
  return add.length ? { ...d, todos: [...d.todos, ...add] } : d;
}
const endOf = (day: string) => { const [y, m, dd] = day.split('-').map(Number); return new Date(y, m - 1, dd, 23, 59, 59).getTime(); };

/** Bildirishnoma vaqti (ms) — o'tib ketgan bo'lsa null. */
export function fireAt(t: Pick<Todo, 'day' | 'time' | 'remind' | 'done'>, now = Date.now()): number | null {
  if (t.done || !t.day || !t.time || t.remind == null) return null;
  const [y, m, d] = t.day.split('-').map(Number);
  const [hh, mm] = t.time.split(':').map(Number);
  const at = new Date(y, m - 1, d, hh, mm).getTime() - t.remind * 60_000;
  return at > now + 5_000 ? at : null;
}

/** Ko'rsatish tartibi: bajarilmaganlar vaqt bo'yicha (vaqtsizlar oxirida), keyin yaratilgan. */
export const sortTodos = (a: Todo, b: Todo) =>
  (a.time ?? '99') < (b.time ?? '99') ? -1 : (a.time ?? '99') > (b.time ?? '99') ? 1 : a.created - b.created;

/** Kundalik saytidan kelgan haftalik reja → kunlik reja (bir xil nomlilar bitta routine'ga birlashadi). */
export function routinesFromPlan(plan: { weekday: number; kind: string; title: string; target?: number }[]): Routine[] {
  const by = new Map<string, Routine>();
  for (const p of plan) {
    const key = p.title.trim();
    if (!key) continue;
    const r = by.get(key) ?? { id: uid(), title: key, days: [], list: 'shaxsiy' as ListId, created: 0 };
    if (!r.days.includes(p.weekday)) r.days.push(p.weekday);
    by.set(key, r);
  }
  return [...by.values()].map((r) => ({ ...r, days: r.days.sort() }));
}
