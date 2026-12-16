/** store.ts — Health holatlari: body (jismoniy) va psyche (shaxsiy). */
import { KEYS } from '@/core/storage';
import { COVER, EMPTY_BODY, EMPTY_PSYCHE, type Body, type PrayerId, type Psyche, type PsyDay } from '@/features/health/model';
import { makeStore } from '@/features/health/kv';

export const body = makeStore<Body>(KEYS.body, EMPTY_BODY);
export const psyche = makeStore<Psyche>(KEYS.psyche, EMPTY_PSYCHE, (p) => ({ ...EMPTY_PSYCHE(), ...p, qazo: { ...EMPTY_PSYCHE().qazo, ...p.qazo } }));

export const psyDay = (day: string, f: (d: PsyDay) => PsyDay) =>
  psyche.set((p) => ({ ...p, days: { ...p.days, [day]: f(p.days[day] ?? {}) } }));

/** Namozni belgilash. "Sunnat o'rniga qazo" yoqilgan bo'lsa — o'sha namoz qazosi 1 ta kamayadi (belgi olinsa — qaytadi). */
export function markPrayer(day: string, id: PrayerId, on: boolean) {
  psyche.set((p) => {
    const d = p.days[day] ?? {};
    if (!!d.prayers?.[id] === on) return p;
    const q = COVER[id];
    const qazo = p.cover && q ? { ...p.qazo, [q]: Math.max(0, p.qazo[q] + (on ? -1 : 1)) } : p.qazo;
    return { ...p, qazo, days: { ...p.days, [day]: { ...d, prayers: { ...d.prayers, [id]: on } } } };
  });
}
