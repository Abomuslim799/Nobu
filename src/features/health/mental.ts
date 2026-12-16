/**
 * mental.ts — kunlik holat (1–5), shukr, fikrni tekshirish yozuvlari; bog'liqliklar (sof, testlanadi).
 */
import { KEYS } from '@/core/storage';
import { makeStore } from '@/features/health/kv';
import { addDays } from '@/features/life/model';

export interface Mood { mood?: number; energy?: number; stress?: number; shukr?: string }
export interface Thought { id: string; at: number; what: string; thought: string; other: string }
export interface Mental { days: Record<string, Mood>; thoughts: Thought[]; breaths: Record<string, number> }
export const mental = makeStore<Mental>(KEYS.mental, () => ({ days: {}, thoughts: [], breaths: {} }));
export const setMood = (day: string, p: Partial<Mood>) => mental.set((m) => ({ ...m, days: { ...m.days, [day]: { ...m.days[day], ...p } } }));

export interface Link { label: string; yes: number; no: number; nYes: number; nNo: number }
/** Bir omil bor/yo'q kunlarida o'rtacha kayfiyat. Har guruhda kamida 3 kun bo'lsa — natija. */
export function link(days: Record<string, Mood>, label: string, test: (day: string) => boolean | null): Link | null {
  const a: number[] = [], b: number[] = [];
  for (const [d, m] of Object.entries(days)) {
    if (!m.mood) continue;
    const t = test(d);
    if (t === null) continue;
    (t ? a : b).push(m.mood);
  }
  if (a.length < 3 || b.length < 3) return null;
  const avg = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
  return { label, yes: avg(a), no: avg(b), nYes: a.length, nNo: b.length };
}

/** Oxirgi 14 kunda 10+ kun kayfiyat ≤ 2 — mutaxassisga murojaat tavsiyasi. */
export function lowStreak(days: Record<string, Mood>, today: string) {
  let n = 0;
  for (let i = 0; i < 14; i++) { const m = days[addDays(today, -i)]?.mood; if (m && m <= 2) n++; }
  return n >= 10;
}
