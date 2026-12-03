/**
 * gloss.ts — kitob qismidagi ot va fe'llar: qaysi so'z qalin, bosilganda qaysi kartochka.
 *
 * Har qism birinchi ochilganda Nobu (server /tutor) matndagi ot va fe'llarni bir marta ajratadi:
 *   [ko'rinish, lug'aviy shakl, n|v, IPA, o'zbekcha]. Natija telefonda saqlanadi — qayta so'ralmaydi.
 * Kartochka avval so'z bazasidan (Core, filmlar, o'z so'zlaringiz, kitoblardan) olinadi — takrorlanmaydi;
 * bazada yo'q so'z bosilsa, "Kitoblardan" bazasiga yangi so'z sifatida qo'shiladi.
 */
import { api } from '@/core/server';
import { KEYS, readJSON, writeJSON } from '@/core/storage';
import type { Item } from '@/features/english/vocab/base';
import { partKey, partText, type EText } from '@/features/library/ebook';

export interface Gloss { w: string; l: string; pos: 'n' | 'v'; ipa: string; tr: string }
type Cache = Record<string, Gloss[]>;            // "c.p" → qism so'zlari

/** Taqqoslash kaliti: kichik harf, tutuq belgisi bir xil, egalik "'s" olib tashlangan. */
export const norm = (w: string) => w.toLowerCase().replace(/[’‘]/g, "'").replace(/'s$/, '').trim();

/** Server javobidagi elementlar → Gloss (noto'g'rilari tashlanadi, takrorlar bir marta). */
export function toGloss(items: unknown): Gloss[] {
  const out: Gloss[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(items)) return out;
  for (const it of items) {
    if (!Array.isArray(it) || it.length < 5) continue;
    const [sw, sl, sp, ipa, tr] = it.map((x) => String(x ?? ''));
    const w = norm(sw);
    const pos = sp.trim().toLowerCase()[0];
    if (!w || seen.has(w) || !/[a-z]/.test(w) || (pos !== 'n' && pos !== 'v')) continue;
    seen.add(w);
    out.push({ w, l: norm(sl) || w, pos, ipa: ipa.trim(), tr: tr.trim() });
  }
  return out;
}

const BATCH = 3;                                  // bitta so'rovda nechta qism
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchBatch(texts: string[]): Promise<Gloss[][]> {
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await api<{ parts: unknown[] }>('/gloss', { parts: texts }, { timeoutMs: 170_000 });
      return texts.map((_, i) => toGloss(r.parts?.[i]));
    } catch (e) {
      last = e;
      await sleep(4000 * (attempt + 1));        // Gemini band bo'lsa — biroz kutib qayta
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

export const readGloss = (bookId: string) => readJSON<Cache>(KEYS.ebookGloss(bookId), {});

/** Kitobning hamma qismlari ro'yxati (tartib bilan). */
const allKeys = (text: EText) => text.chapters.flatMap((c, ci) => c.parts.map((p, pi) => ({ key: partKey(ci, pi), part: p })));

export async function glossProgress(bookId: string, text: EText) {
  const cache = await readGloss(bookId);
  const keys = allKeys(text);
  return { done: keys.filter((k) => cache[k.key]).length, total: keys.length };
}

// ── Butun kitobni bir marta tayyorlash (ekran yopilsa ham davom etadi) ──
export interface Prep { running: boolean; done: number; total: number; error: string }
const prep: Record<string, Prep> = {};
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const prepState = (bookId: string): Prep | undefined => prep[bookId];
export const onPrep = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export async function prepareBook(bookId: string, text: EText): Promise<void> {
  if (prep[bookId]?.running) return;
  const ck = KEYS.ebookGloss(bookId);
  const keys = allKeys(text);
  const cache = await readGloss(bookId);
  const todo = keys.filter((k) => !cache[k.key]);
  prep[bookId] = { running: true, done: keys.length - todo.length, total: keys.length, error: '' };
  emit();
  try {
    for (let i = 0; i < todo.length; i += BATCH) {
      const batch = todo.slice(i, i + BATCH);
      const res = await fetchBatch(batch.map((k) => partText(k.part)));
      const fresh = await readGloss(bookId);
      batch.forEach((k, j) => { if (res[j].length) fresh[k.key] = res[j]; });
      await writeJSON(ck, fresh);
      prep[bookId] = { ...prep[bookId], done: prep[bookId].done + batch.filter((_, j) => res[j].length).length };
      emit();
    }
    prep[bookId] = { ...prep[bookId], running: false };
  } catch (e) {
    prep[bookId] = { ...prep[bookId], running: false, error: e instanceof Error ? e.message : String(e) };
  }
  emit();
}

/** Bitta qism (tayyorlash tugamagan bo'lsa — shu qismni alohida so'raydi). */
export async function loadGloss(bookId: string, key: string, text: string): Promise<Gloss[]> {
  const cache = await readGloss(bookId);
  if (cache[key]?.length) return cache[key];
  const [list] = await fetchBatch([text]);
  if (!list.length) throw new Error("so'zlar topilmadi");
  const fresh = await readGloss(bookId);
  await writeJSON(KEYS.ebookGloss(bookId), { ...fresh, [key]: list });
  return list;
}

/** Qism ichidagi bloklarni ko'rsatish: so'zlar va oraliqlar. */
export interface Tok { t: string; g?: Gloss }
/** Matnni gaplarga, gapni so'z/oraliqlarga bo'ladi; ot va fe'llarga gloss biriktiradi. */
export function tokenize(text: string, glossBy: Map<string, Gloss>): Tok[][] {
  const sentences = text.match(/[^.!?]+[.!?]+["”’)\]]*\s*|[^.!?]+$/g) ?? [text];
  return sentences.map((s) => s.split(/([A-Za-z][A-Za-z'’-]*[A-Za-z]|[A-Za-z])/).filter(Boolean)
    .map((t) => ({ t, g: glossBy.get(norm(t)) })));
}

/** So'z bazasi indeksi: kalit → birinchi uchragan so'z (filmlar > ish/IT > Core > o'zingizniki > kitoblardan). */
export function indexItems(items: Item[]): Map<string, Item> {
  const m = new Map<string, Item>();
  for (const it of items) if (it.kind === 'word') { const k = norm(it.word); if (!m.has(k)) m.set(k, it); }
  return m;
}
export const bookWordId = (lemma: string) => `bk-${lemma.replace(/[^a-z'-]/g, '')}`;
