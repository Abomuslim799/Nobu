/**
 * model.ts — Health: jismoniy (uyqu, mashq) va ruhiy (Psyche — shaxsiy, faqat o'z ekranida).
 */
import { uid } from '@/features/life/model';

// ---------- Jismoniy
export interface Sleep { bed: string; wake: string; q?: number }            // 'HH:MM', sifat 1–5
export interface Exercise { id: string; day: string; type: string; min?: number; km?: number; sets?: number; reps?: number; at: number }
export interface Body { sleep: Record<string, Sleep>; ex: Exercise[]; types: string[]; imported?: boolean }
export const EMPTY_BODY = (): Body => ({ sleep: {}, ex: [], types: ['Yugurish', 'Yurish', "Turnik", "Otjimaniya", 'Press', 'Cho\'zilish', 'Velosiped', 'Suzish'] });

/** Uyqu davomiyligi (daqiqa) — yarim tundan o'tsa ham. */
export function sleepMin(s?: Sleep) {
  if (!s) return 0;
  const [bh, bm] = s.bed.split(':').map(Number), [wh, wm] = s.wake.split(':').map(Number);
  let d = wh * 60 + wm - (bh * 60 + bm);
  if (d <= 0) d += 1440;
  return d;
}
export const shiftTime = (t: string, by: number) => {
  const [h, m] = t.split(':').map(Number);
  const x = (((h * 60 + m + by) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

// ---------- Ruhiy (Psyche)
export const PRAYERS = [
  { id: 'bomdod', title: 'Bomdod' }, { id: 'peshin', title: 'Peshin' }, { id: 'asr', title: 'Asr' },
  { id: 'shom', title: 'Shom' }, { id: 'xufton', title: 'Xufton' },
] as const;
export type PrayerId = (typeof PRAYERS)[number]['id'];
export const QAZO = [...PRAYERS, { id: 'vitr', title: 'Vitr' }] as const;
export type QazoId = (typeof QAZO)[number]['id'];
/** Farz (Vitr — vojib) rakatlari. */
export const RAKAT: Record<QazoId, number> = { bomdod: 2, peshin: 4, asr: 4, shom: 3, xufton: 4, vitr: 3 };
/** Farzdan oldingi sunnat rakati farz rakatiga teng bo'lgan namozlar: sunnat o'rniga o'qilgan qazo — o'sha namozning 1 qazosi. */
export const COVER: Partial<Record<PrayerId, QazoId>> = { bomdod: 'bomdod', peshin: 'peshin', asr: 'asr', xufton: 'xufton' };
/** N yillik eng yomon holat: kunlar soni (kabisa yillari bilan). */
export const yearsToDays = (y: number) => Math.round(y * 365.25);
export type Kind = 'hadis' | 'duo' | 'ism';
export const KINDS: { id: Kind; title: string }[] = [{ id: 'hadis', title: 'Hadis' }, { id: 'duo', title: 'Duo' }, { id: 'ism', title: 'Ism (Asmoul husna)' }];
export interface Item { id: string; kind: Kind; arabic?: string; text: string; meaning?: string; tasnif?: string; source?: string; learned?: boolean; added: number }
export interface PsyDay {
  prayers?: Partial<Record<PrayerId, boolean>>;
  zikr?: Record<string, number>;
  items?: Partial<Record<Kind, string>>;          // bugungi hadis/duo/ism id
  applied?: string[];                             // bugun amalda qo'llanganlar (id yoki 'oyat')
  min?: number;                                   // Qur'on/ilmga ketgan vaqt (faqat Psyche ichida)
  oyat?: string;                                  // bugun o'rganilgan oyat
}
export interface Psyche {
  days: Record<string, PsyDay>;
  qazo: Record<QazoId, number>;
  zikrTypes: string[]; zikrTarget: number;
  pos: string;                                    // joriy oyat '1:1'
  learned: string[];                              // yodlangan oyatlar
  items: Item[];
  latin: boolean;                                 // tarjimani lotincha ko'rsatish
  repeat: number;                                 // oyatni necha marta takrorlash
  cover: boolean;                                 // sunnat o'rniga qazo: namoz belgilansa o'sha namoz qazosi −1
  timer?: number;
}
export const EMPTY_PSYCHE = (): Psyche => ({
  days: {}, qazo: { bomdod: 0, peshin: 0, asr: 0, shom: 0, xufton: 0, vitr: 0 },
  zikrTypes: ['Subhanalloh', 'Alhamdulillah', 'Allohu akbar', "Astag'firulloh", 'Salovat'], zikrTarget: 100,
  pos: '1:1', learned: [], items: [], latin: true, repeat: 3, cover: true,
});
export const newItem = (kind: Kind): Item => ({ id: uid(), kind, text: '', added: Date.now() });

/** Bugungi element: oldin belgilangani, bo'lmasa — eng birinchi yodlanmagani. */
export function todayItem(p: Psyche, day: string, kind: Kind): Item | undefined {
  const id = p.days[day]?.items?.[kind];
  return (id && p.items.find((x) => x.id === id)) || p.items.filter((x) => x.kind === kind && !x.learned).sort((a, b) => a.added - b.added)[0];
}

// ---------- Qur'on
export const VERSES = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];
export function parseKey(k: string): [number, number] | null {
  const m = /^(\d{1,3})\s*[:.]\s*(\d{1,3})$/.exec(k.trim());
  if (!m) return null;
  const s = +m[1], a = +m[2];
  return s >= 1 && s <= 114 && a >= 1 && a <= VERSES[s - 1] ? [s, a] : null;
}
export function nextKey(k: string, by = 1) {
  const p = parseKey(k) ?? [1, 1];
  let [s, a] = p;
  a += by;
  while (a > VERSES[s - 1]) { a -= VERSES[s - 1]; s = s === 114 ? 1 : s + 1; }
  while (a < 1) { s = s === 1 ? 114 : s - 1; a += VERSES[s - 1]; }
  return `${s}:${a}`;
}

/** O'zbek kirill → lotin (faqat ko'rsatish uchun; asl matn o'zgarmaydi). */
const MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's',
  т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: 'ʼ', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ё: 'yo',
  ў: 'oʻ', қ: 'q', ғ: 'gʻ', ҳ: 'h',
};
const VOW = 'аеёиоуэюяўАЕЁИОУЭЮЯЎ';
export function cyr2lat(s: string) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], low = ch.toLowerCase(), up = ch !== low;
    let r: string;
    if (low === 'е') {
      const prev = s[i - 1];
      r = !prev || /[\s«"'(—-]/.test(prev) || VOW.includes(prev) || prev === 'ъ' || prev === 'ь' ? 'ye' : 'e';
    } else if (low in MAP) r = MAP[low];
    else { out += ch; continue; }
    if (up && r) {
      const nextUp = s[i + 1] && s[i + 1] !== s[i + 1].toLowerCase();
      r = nextUp ? r.toUpperCase() : r[0].toUpperCase() + r.slice(1);
    }
    out += r;
  }
  return out;
}
