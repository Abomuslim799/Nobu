/**
 * model.ts — hayot nazorati (sof funksiyalar, testlanadi).
 *   Ish (Act) — odat yoki doimiy faoliyat; Log — bugun qancha vaqt ketgani.
 *   Kun: 3 ta vazifa (1% bo'lsa ham bajarildi) + kechki tahlil. Hafta: sohalar bo'yicha vaqt.
 *   Yakshanba baholashi: Muhimmi? Foyda berdimi? → ko'p / usul / chegara / tashla.
 */
export type Area = 'sog' | 'osi' | 'oil' | 'ish' | 'bos';
export const AREAS: { id: Area; title: string; color: string }[] = [
  { id: 'sog', title: "Sog'liq", color: '#6FBF8E' },
  { id: 'osi', title: "O'sish", color: '#7DB8C9' },
  { id: 'oil', title: 'Oila', color: '#E39A7E' },
  { id: 'ish', title: 'Ish', color: '#9C95D4' },
  { id: 'bos', title: 'Boshqa', color: '#8A857C' },
];
export const areaOf = (a: Area) => AREAS.find((x) => x.id === a)!;

export interface Act { id: string; title: string; area: Area; usual: number; auto?: 'read'; hidden?: boolean; created: number }
export interface Log { id: string; act: string; day: string; min: number; at: number }
export interface Top { id: string; title: string; act?: string; done: boolean }
export interface Day { top: Top[]; what?: string; block?: string }
export type Verdict = 'kop' | 'usul' | 'chegara' | 'tashla';
export interface Eval { imp: boolean; use: boolean }
export interface Life {
  acts: Act[]; logs: Log[]; days: Record<string, Day>;
  evals: Record<string, Record<string, Eval>>;      // hafta (dushanba) → ish → baho
  balance: Record<string, 'ha' | 'qisman' | 'yoq'>;
  timer?: { act: string; start: number };
  sprint?: { from: string; to: string };
  minOila: number;                                   // haftasiga, daqiqa
  minSog: number;                                    // kuniga, daqiqa
  workEnd: string;                                   // '18:00'
  evening?: string;                                  // kechki tahlil eslatmasi, '20:30'
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const seed = (title: string, area: Area, usual: number, auto?: 'read'): Act => ({ id: uid(), title, area, usual, auto, created: 0 });
export const EMPTY_LIFE = (): Life => ({
  acts: [
    seed('Sport', 'sog', 30),
    seed('Kitob', 'osi', 20, 'read'), seed('Ingliz tili', 'osi', 30), seed('Python', 'osi', 45),
    seed('Oila bilan vaqt', 'oil', 60), seed("Ota-onaga qo'ng'iroq", 'oil', 15),
    seed('Ish', 'ish', 60), seed('Hisobot', 'ish', 60),
    seed('YouTube', 'bos', 20), seed('Telefon', 'bos', 15),
  ],
  logs: [], days: {}, evals: {}, balance: {}, minOila: 420, minSog: 30, workEnd: '18:00',
});

export function addDays(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
/** Haftaning dushanbasi. */
export function weekOf(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  const wd = (new Date(y, m - 1, d).getDay() + 6) % 7;
  return addDays(day, -wd);
}
export const weekDays = (mon: string) => Array.from({ length: 7 }, (_, i) => addDays(mon, i));

export const fmtMin = (m: number) => (m < 60 ? `${m} daq` : `${Math.floor(m / 60)} s${m % 60 ? ` ${m % 60}` : ''}`);

/** Kun bo'yicha ish → daqiqa. read — kitob taymeri (ilovadan) qo'shiladi. */
export function minutesOn(l: Life, day: string, read = 0): Record<string, number> {
  const r: Record<string, number> = {};
  for (const g of l.logs) if (g.day === day) r[g.act] = (r[g.act] ?? 0) + g.min;
  const book = l.acts.find((a) => a.auto === 'read');
  if (book && read) r[book.id] = (r[book.id] ?? 0) + read;
  return r;
}
export function byArea(l: Life, mins: Record<string, number>): Record<Area, number> {
  const r = { sog: 0, osi: 0, oil: 0, ish: 0, bos: 0 } as Record<Area, number>;
  for (const [id, m] of Object.entries(mins)) { const a = l.acts.find((x) => x.id === id); if (a) r[a.area] += m; }
  return r;
}
export function verdict(e?: Eval): Verdict | null {
  if (!e) return null;
  return e.imp ? (e.use ? 'kop' : 'usul') : (e.use ? 'chegara' : 'tashla');
}
export const VERDICTS: Record<Verdict, { title: string; sub: string; color: string }> = {
  kop: { title: "Ko'proq vaqt", sub: 'muhim · foydali', color: '#6FBF8E' },
  usul: { title: "Usulni o'zgartir", sub: 'muhim · foyda bermadi', color: '#D9B260' },
  chegara: { title: 'Chegarala', sub: 'muhim emas · foydali', color: '#7DB8C9' },
  tashla: { title: 'Tashla', sub: 'muhim emas · foydasiz', color: '#8A857C' },
};
/** 3 ta vazifadan kamida bittasi ishdan tashqarimi. */
export function hasLife(l: Life, top: Top[]) {
  return top.some((t) => { const a = t.act ? l.acts.find((x) => x.id === t.act) : undefined; return !a || a.area !== 'ish'; });
}
