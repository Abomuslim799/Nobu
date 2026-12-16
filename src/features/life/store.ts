/**
 * store.ts — hayot nazorati holati (KEYS.life). Bitta umumiy nusxa: barcha ekranlar bir xil ma'lumotni ko'radi.
 */
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { dayKey } from '@/core/date';
import { KEYS, readJSON, writeJSON } from '@/core/storage';
import { EMPTY_LIFE, uid, type Act, type Area, type Day, type Eval, type Life, type Top } from '@/features/life/model';

let state: Life | null = null;
let loading: Promise<Life> | null = null;
const subs = new Set<(l: Life) => void>();

function load() {
  loading ??= readJSON<Partial<Life> | null>(KEYS.life, null).then((x) => {
    state = x ? { ...EMPTY_LIFE(), ...x } : EMPTY_LIFE();
    // Namoz — shaxsiy, faqat Psyche ichida: umumiy ro'yxatdan va yozuvlardan olinadi
    const nm = state.acts.filter((a) => a.title === 'Namoz').map((a) => a.id);
    if (nm.length) { state = { ...state, acts: state.acts.filter((a) => !nm.includes(a.id)), logs: state.logs.filter((g) => !nm.includes(g.act)) }; writeJSON(KEYS.life, state); }
    if (!x) writeJSON(KEYS.life, state);
    return state;
  });
  return loading;
}
function put(next: Life) {
  state = next;
  writeJSON(KEYS.life, next);
  subs.forEach((f) => f(next));
}
const upd = (f: (l: Life) => Life) => { if (state) put(f(state)); };
const dayOf = (l: Life, d: string): Day => l.days[d] ?? { top: [] };

export const life = {
  log(act: string, min: number, day = dayKey()) {
    const id = uid();
    upd((l) => ({ ...l, logs: [...l.logs, { id, act, day, min, at: Date.now() }] }));
    return id;
  },
  unlog(id: string) { upd((l) => ({ ...l, logs: l.logs.filter((g) => g.id !== id) })); },
  /** Bugungi shu ish yozuvlarini o'chirib, bitta qiymat qo'yadi (vaqtni tuzatish). */
  setMinutes(act: string, min: number, day = dayKey()) {
    upd((l) => ({ ...l, logs: [...l.logs.filter((g) => !(g.act === act && g.day === day)), ...(min > 0 ? [{ id: uid(), act, day, min, at: Date.now() }] : [])] }));
  },
  saveAct(a: Act) { upd((l) => ({ ...l, acts: l.acts.some((x) => x.id === a.id) ? l.acts.map((x) => (x.id === a.id ? a : x)) : [...l.acts, a] })); },
  /** Nomi bo'yicha ish (yo'q bo'lsa — yaratiladi). Health'dan sport vaqtini yozish uchun. */
  ensureAct(title: string, area: Area): string {
    const a = state?.acts.find((x) => x.title.toLowerCase() === title.toLowerCase());
    return a ? a.id : life.addAct(title, area).id;
  },
  addAct(title: string, area: Area): Act {
    const a: Act = { id: uid(), title: title.trim(), area, usual: 30, created: Date.now() };
    upd((l) => ({ ...l, acts: [...l.acts, a] }));
    return a;
  },
  startTimer(act: string) { upd((l) => ({ ...l, timer: { act, start: Date.now() } })); },
  stopTimer() {
    upd((l) => {
      if (!l.timer) return l;
      const min = Math.max(1, Math.round((Date.now() - l.timer.start) / 60000));
      return { ...l, timer: undefined, logs: [...l.logs, { id: uid(), act: l.timer.act, day: dayKey(new Date(l.timer.start)), min, at: Date.now() }] };
    });
  },
  cancelTimer() { upd((l) => ({ ...l, timer: undefined })); },
  setTop(day: string, top: Top[]) { upd((l) => ({ ...l, days: { ...l.days, [day]: { ...dayOf(l, day), top } } })); },
  toggleTop(day: string, id: string) {
    upd((l) => { const d = dayOf(l, day); return { ...l, days: { ...l.days, [day]: { ...d, top: d.top.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) } } }; });
  },
  setNotes(day: string, what: string, block: string) { upd((l) => ({ ...l, days: { ...l.days, [day]: { ...dayOf(l, day), what, block } } })); },
  setEval(week: string, act: string, e: Eval) { upd((l) => ({ ...l, evals: { ...l.evals, [week]: { ...l.evals[week], [act]: e } } })); },
  setBalance(week: string, v: 'ha' | 'qisman' | 'yoq') { upd((l) => ({ ...l, balance: { ...l.balance, [week]: v } })); },
  setSprint(s?: { from: string; to: string }) { upd((l) => ({ ...l, sprint: s })); },
  setLimits(p: Partial<Pick<Life, 'minOila' | 'minSog' | 'workEnd' | 'evening'>>) { upd((l) => ({ ...l, ...p })); if (p.evening) scheduleEvening(true); },
};

export function useLife() {
  const [l, setL] = useState<Life | null>(state);
  useEffect(() => {
    subs.add(setL);
    if (!state) load().then(setL);
    return () => { subs.delete(setL); };
  }, []);
  return l;
}

/** Har kuni (standart 20:30) "Kechki tahlil" eslatmasi. force — vaqt o'zgarganda qayta qo'yish. */
export async function scheduleEvening(force = false) {
  if (Platform.OS === 'web') return;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    const old = all.filter((n) => n.content.data?.kind === 'kechki');
    if (old.length && !force) return;
    for (const n of old) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    const [hour, minute] = ((await load()).evening ?? '20:30').split(':').map(Number);
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted && !(await Notifications.requestPermissionsAsync()).granted) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Kechki tahlil', body: 'Bugun qanday o\'tdi? Ertangi 3 ta ishni tanlang.', data: { kind: 'kechki', url: '/hayot/kechki' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
    });
  } catch { /* ruxsat yo'q */ }
}
