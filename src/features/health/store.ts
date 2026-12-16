/** store.ts — Health holatlari: body (jismoniy) va psyche (shaxsiy). */
import { KEYS } from '@/core/storage';
import { EMPTY_BODY, EMPTY_PSYCHE, type Body, type Psyche, type PsyDay } from '@/features/health/model';
import { makeStore } from '@/features/health/kv';

export const body = makeStore<Body>(KEYS.body, EMPTY_BODY);
export const psyche = makeStore<Psyche>(KEYS.psyche, EMPTY_PSYCHE, (p) => ({ ...EMPTY_PSYCHE(), ...p, qazo: { ...EMPTY_PSYCHE().qazo, ...p.qazo } }));

export const psyDay = (day: string, f: (d: PsyDay) => PsyDay) =>
  psyche.set((p) => ({ ...p, days: { ...p.days, [day]: f(p.days[day] ?? {}) } }));
