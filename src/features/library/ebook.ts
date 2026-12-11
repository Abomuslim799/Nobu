/**
 * ebook.ts — ilova ichida o'qiladigan kitoblar: tuzilishi, telefondagi nusxa, o'qish holati.
 *
 * Matn repoga KIRMAYDI (repo ochiq, kitob esa muallifniki). Server uni muallif bepul joylagan
 * rasmiy saytdan oladi, ~450 so'zli qismlarga bo'ladi va so'zlarini belgilaydi; telefon tayyor
 * nusxani bir marta yuklab oladi (gloss.ts → downloadBook) va keyin internetsiz ishlaydi.
 */
import { readJSON, writeJSON, KEYS } from '@/core/storage';
import type { ChapterNotes } from '@/features/library/chapter-notes';

// ── Katalog ──────────────────────────────────────────────────────────────────
// Kitoblarni SERVER tayyorlaydi (daily-tracking-/farobiy_books.py → BOOKS): matn + qismlardagi ot/fe'llar.
// Bu ro'yxat — server javob bermaganda ham kutubxonada ko'rinishi uchun. Yangi kitob serverga qo'shiladi.
export interface EbookInfo { id: string; title: string; author: string; lang: 'en' }
export const EBOOKS: Record<string, EbookInfo> = {
  naval: { id: 'naval', title: 'The Almanack of Naval Ravikant', author: 'Eric Jorgenson', lang: 'en' },
};

// ── Matn tuzilishi ───────────────────────────────────────────────────────────
/** h — sarlavha, p — xatboshi, q — iqtibos (tvit), li — ro'yxat bandi */
export interface EBlock {
  k: 'h' | 'p' | 'q' | 'li'; t: string;
  // Tarjima qilingan kitob (PDF tarjimon): o — asli, s — serverdagi xatboshi raqami, f — shubhali belgisi, x — tuzatilgan
  o?: string; s?: number; f?: string; x?: 1;
}
export interface EPart { blocks: EBlock[]; words: number }
export interface EChapter { id: string; title: string; parts: EPart[]; notes?: ChapterNotes }   // notes — o'zbekcha bob tahlili
export interface EText {
  id: string; chapters: EChapter[]; fetched: number;
  title?: string; author?: string; quoteAuthor?: string;
  server?: boolean;                  // serverda tayyorlangan nusxa (so'zlari bilan)
  glossV?: number;                   // so'zlar belgilash versiyasi (gloss.ts GLOSS_V)
}

// Matnni bo'lish (HTML → bloklar → ~450 so'zli qismlar) serverda: farobiy_books.py.

/** Taxminiy o'qish vaqti (daqiqa): B2 darajada inglizcha ~150 so'z/daqiqa. */
export const readMinutes = (words: number) => Math.max(1, Math.round(words / 150));

// ── Telefondagi nusxa ────────────────────────────────────────────────────────
const mem: Record<string, EText> = {};

/** Telefondagi kitob matni (serverdan yuklangan). Yo'q bo'lsa — null. */
export async function savedText(id: string): Promise<EText | null> {
  if (mem[id]) return mem[id];
  const saved = await readJSON<EText | null>(KEYS.ebookText(id), null);
  if (saved?.chapters?.length) mem[id] = saved;
  return mem[id] ?? null;
}
export async function saveText(text: EText) {
  mem[text.id] = text;
  await writeJSON(KEYS.ebookText(text.id), text);
}
/** Matn kerak bo'lgan joylar uchun: telefonda bo'lmasa — xato (avval o'quvchida yuklab olinadi). */
export async function loadText(id: string): Promise<EText> {
  const t = await savedText(id);
  if (!t) throw new Error("Kitob hali telefonga yuklanmagan — o'qishni bosing");
  return t;
}

/** Bitta qism matni (Nobu muhokamasi uchun). */
export const partText = (p: EPart) => p.blocks.map((b) => (b.k === 'h' ? `## ${b.t}` : b.k === 'q' ? `> ${b.t}` : b.t)).join('\n');

// ── O'qish holati (zaxiraga kiradi) ──────────────────────────────────────────
export interface Pos { c: number; p: number; y?: number }
export interface Mark extends Pos { at: number; label: string }
export interface EState {
  pos: Pos;
  done: Record<string, number>;      // "c.p" → tugatilgan vaqt
  notes: Record<string, string>;     // "c.p" → shu qism haqida o'z fikringiz
  marks: Mark[];
  font: number;                      // shrift o'lchami
  serif: boolean;
}
export const partKey = (c: number, p: number) => `${c}.${p}`;
export const freshState = (): EState => ({ pos: { c: 0, p: 0 }, done: {}, notes: {}, marks: [], font: 19, serif: true });

export async function getStates(): Promise<Record<string, EState>> {
  return readJSON<Record<string, EState>>(KEYS.ebook, {});
}
export async function getState(bookId: string): Promise<EState> {
  return { ...freshState(), ...(await getStates())[bookId] };
}
export async function saveState(bookId: string, st: EState) {
  const all = await getStates();
  await writeJSON(KEYS.ebook, { ...all, [bookId]: st });
}

/** Butun kitob bo'yicha qismlar soni va tugatilgani → 0..1 */
export function doneShare(text: EText, st: EState) {
  const total = text.chapters.reduce((a, c) => a + c.parts.length, 0);
  const done = text.chapters.reduce((a, c, ci) => a + c.parts.filter((_, pi) => st.done[partKey(ci, pi)]).length, 0);
  return total ? done / total : 0;
}
/** "3-bob · 2/4" — sessiya yozuvi uchun. */
export const posLabel = (text: EText, pos: Pos) =>
  `${pos.c + 1}-bob (${text.chapters[pos.c]?.title ?? ''}) · ${pos.p + 1}/${text.chapters[pos.c]?.parts.length ?? 1}`;
