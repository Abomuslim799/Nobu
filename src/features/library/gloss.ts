/**
 * gloss.ts — kitob qismidagi ot va fe'llar: qaysi so'z qalin, bosilganda qaysi kartochka.
 *
 * Server (farobiy_books.py) har qismdagi ot va fe'llarni oldindan ajratib qo'yadi:
 *   [ko'rinish, lug'aviy shakl, n|v, IPA, o'zbekcha]. Telefon kitob bilan birga bir marta yuklab oladi.
 * Kartochka avval so'z bazasidan (Core, filmlar, o'z so'zlaringiz, kitoblardan) olinadi — takrorlanmaydi;
 * bazada yo'q so'z bosilsa, "Kitoblardan" bazasiga yangi so'z sifatida qo'shiladi.
 */
import { api } from '@/core/server';
import { KEYS, readJSON, writeJSON } from '@/core/storage';
import type { Item } from '@/features/english/vocab/base';
import { saveText, type EText } from '@/features/library/ebook';

/** n — ot, v — fe'l (qalin, o'rganiladigan); a — sifat, r — ravish, x — yordamchi va boshqa so'zlar (bosib turilsa). */
export type Pos = 'n' | 'v' | 'a' | 'r' | 'x';
export interface Gloss { w: string; l: string; pos: Pos; ipa: string; tr: string }
export const isStudy = (g: Gloss) => g.pos === 'n' || g.pos === 'v';
/** Serverdagi kitob versiyasi — eskisi bo'lsa kitob qayta yuklanadi (3: barcha so'zlar tarjimasi, 5: bob tahlillari). */
export const GLOSS_V = 5;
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
    const pos = sp.trim().toLowerCase()[0] as Pos;
    if (!w || seen.has(w) || !/[a-z]/.test(w) || !'nvarx'.includes(pos || '-')) continue;
    seen.add(w);
    out.push({ w, l: norm(sl) || w, pos, ipa: ipa.trim(), tr: tr.trim() });
  }
  return out;
}

export const readGloss = (bookId: string) => readJSON<Cache>(KEYS.ebookGloss(bookId), {});

// ── Serverdan: katalog, holat, yuklab olish ──────────────────────────────────
export interface ServerBook { id: string; title: string; author: string; lang: 'en'; ready: boolean; done: number; total: number; running: boolean; error: string }

/** Serverdagi kitoblar (yangi kitob qo'shilsa — kutubxonada o'zi chiqadi). */
export async function serverBooks(): Promise<ServerBook[]> {
  return (await api<{ books: ServerBook[] }>('/books', undefined, { timeoutMs: 20_000 })).books ?? [];
}

type SrvState = { ready: boolean; done: number; total: number; running: boolean; error: string };
/** Sayt serverni to'sib qo'ygan bo'lsa: telefonda bor matnni serverga yuboradi (server so'zlarini tayyorlaydi). */
export async function uploadBookText(id: string, chapters: EText['chapters']): Promise<SrvState> {
  const r = await api<Partial<SrvState>>(`/book/${id}/text`, { chapters }, { timeoutMs: 60_000 });
  return { ready: !!r.ready, done: r.done ?? 0, total: r.total ?? 0, running: true, error: r.error ?? '' };
}

interface ServerText {
  ready: boolean; done?: number; total?: number; running?: boolean; error?: string;
  id: string; title?: string; author?: string; quote_author?: string;
  chapters?: EText['chapters']; gloss?: Record<string, unknown>; gloss_v?: number;
}

/**
 * Serverdan kitobni so'raydi: tayyor bo'lsa — matn va so'zlarni telefonga yozadi;
 * tayyor bo'lmasa — server qancha tayyorlaganini qaytaradi (server o'zi fonda davom etadi).
 */
export async function downloadBook(id: string): Promise<{ ready: boolean; done: number; total: number; running: boolean; error: string }> {
  const r = await api<ServerText>(`/book/${id}`, undefined, { timeoutMs: 120_000 });
  if (!r.ready || !r.chapters?.length) {
    return { ready: false, done: r.done ?? 0, total: r.total ?? 0, running: !!r.running, error: r.error ?? '' };
  }
  const gloss: Cache = {};
  for (const [k, v] of Object.entries(r.gloss ?? {})) gloss[k] = toGloss(v);
  await writeJSON(KEYS.ebookGloss(id), gloss);
  await saveText({
    id, chapters: r.chapters, fetched: Date.now(), server: true, glossV: r.gloss_v ?? 0,
    title: r.title, author: r.author, quoteAuthor: r.quote_author,
  });
  const total = r.chapters.reduce((a, c) => a + c.parts.length, 0);
  return { ready: true, done: total, total, running: false, error: '' };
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
