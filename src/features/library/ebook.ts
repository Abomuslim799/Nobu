/**
 * ebook.ts — ilova ichida o'qiladigan kitoblar: matnni yuklash, qismlarga bo'lish, o'qish holati.
 *
 * Matn repoga KIRMAYDI (repo ochiq, kitob esa muallifniki). Ilova uni muallif bepul joylagan
 * rasmiy saytdan birinchi ochilishda yuklab oladi va telefonda saqlaydi (keyin internetsiz ishlaydi).
 * Qismlar ~450 so'zdan: bitta qism — 3–4 daqiqa o'qish va bitta muhokama.
 */
import { readJSON, writeJSON, KEYS } from '@/core/storage';

// ── Katalog ──────────────────────────────────────────────────────────────────
export interface EbookInfo { id: string; title: string; author: string; lang: 'en'; site: string; collection: string }
export const EBOOKS: Record<string, EbookInfo> = {
  naval: {
    id: 'naval', title: 'The Almanack of Naval Ravikant', author: 'Eric Jorgenson', lang: 'en',
    site: 'https://www.navalmanack.com', collection: '/almanack-of-naval-ravikant',
  },
};
/** Kitobning o'zi bo'lmagan sahifalar (mundarija — o'rniga ilova o'zinikini ko'rsatadi). */
const SKIP = new Set(['table-of-contents']);

// ── Matn tuzilishi ───────────────────────────────────────────────────────────
/** h — sarlavha, p — xatboshi, q — iqtibos (tvit), li — ro'yxat bandi */
export interface EBlock { k: 'h' | 'p' | 'q' | 'li'; t: string }
export interface EPart { blocks: EBlock[]; words: number }
export interface EChapter { id: string; title: string; parts: EPart[] }
export interface EText { id: string; chapters: EChapter[]; fetched: number }

const ENT: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
  mdash: '—', ndash: '–', hellip: '…', bull: '•', middot: '·', times: '×', eacute: 'é',
};
export function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}

const BLOCK = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'div', 'ul', 'ol', 'figure', 'section']);
const SKIP_TAGS = new Set(['script', 'style', 'sup', 'figcaption', 'noscript', 'button']);

/** HTML → bloklar. DOM'siz (React Native'da yo'q): teglarni ketma-ket o'qiydi. */
export function htmlToBlocks(html: string): EBlock[] {
  const out: EBlock[] = [];
  let buf = '', strong = '', kind: EBlock['k'] = 'p', quote = 0, bold = 0, skip = 0;
  const flush = () => {
    const t = buf.replace(/\s+/g, ' ').trim();
    const b = strong.replace(/\s+/g, ' ').trim();
    if (t) {
      // To'liq qalin, qisqa, nuqtasiz xatboshi — aslida kichik sarlavha.
      const k: EBlock['k'] = quote > 0 ? 'q'
        : kind === 'p' && b === t && t.length <= 90 && !/[.?!:"”]$/.test(t) ? 'h' : kind;
      out.push({ k, t });
    }
    buf = ''; strong = ''; kind = 'p';
  };
  const re = /<(\/?)([a-zA-Z0-9]+)[^>]*?(\/?)>|<!--[\s\S]*?-->|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const [, close, rawTag, selfClose, text] = m;
    if (text !== undefined) {
      if (skip) continue;
      const t = decode(text);
      buf += t;
      if (bold) strong += t;
      continue;
    }
    if (!rawTag) continue;
    const tag = rawTag.toLowerCase();
    if (SKIP_TAGS.has(tag)) { if (!selfClose) skip = Math.max(0, skip + (close ? -1 : 1)); continue; }
    if (skip) continue;
    if (tag === 'br') { buf += ' '; continue; }
    if (tag === 'strong' || tag === 'b') { bold = Math.max(0, bold + (close ? -1 : 1)); continue; }
    if (!BLOCK.has(tag)) continue;
    flush();
    if (tag === 'blockquote') quote = Math.max(0, quote + (close ? -1 : 1));
    else if (!close) kind = tag[0] === 'h' ? 'h' : tag === 'li' ? 'li' : 'p';
  }
  flush();
  // Manba belgilari ("[4]") o'qishga xalaqit beradi.
  return out.map((b) => ({ ...b, t: b.t.replace(/\s*\[\d+\]/g, '') })).filter((b) => b.t);
}

export const wordCount = (s: string) => (s.match(/\S+/g) ?? []).length;

export const PART_WORDS = 450;
/** Bloklarni qismlarga bo'ladi: xatboshi o'rtasidan kesmaydi, sarlavha qism oxirida qolmaydi. */
export function splitParts(blocks: EBlock[], target = PART_WORDS): EPart[] {
  const parts: EPart[] = [];
  let cur: EPart = { blocks: [], words: 0 };
  const close = () => {
    const tail: EBlock[] = [];
    while (cur.blocks.length > 1 && cur.blocks[cur.blocks.length - 1].k === 'h') tail.unshift(cur.blocks.pop()!);
    if (cur.blocks.length) parts.push({ blocks: cur.blocks, words: cur.blocks.reduce((a, b) => a + wordCount(b.t), 0) });
    cur = { blocks: tail, words: tail.reduce((a, b) => a + wordCount(b.t), 0) };
  };
  for (const b of blocks) {
    if (b.k === 'h' && cur.words >= target * 0.5) close();
    cur.blocks.push(b);
    cur.words += wordCount(b.t);
    if (b.k !== 'h' && cur.words >= target) close();
  }
  close();
  if (cur.blocks.length) parts.push(cur);
  // Juda kichik oxirgi qism — oldingisiga qo'shiladi.
  if (parts.length > 1 && parts[parts.length - 1].words < target * 0.3) {
    const last = parts.pop()!;
    const prev = parts[parts.length - 1];
    parts[parts.length - 1] = { blocks: [...prev.blocks, ...last.blocks], words: prev.words + last.words };
  }
  return parts;
}

const SMALL = new Set(['a', 'an', 'and', 'the', 'of', 'in', 'on', 'to', 'for', 'or', 'with', 'by', 'at', 'as', 'is']);
/** "HOW TO GET LUCKY" → "How to Get Lucky" */
export function titleCase(s: string): string {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().split(' ').map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ').replace(/\(([a-z])/g, (_, c: string) => `(${c.toUpperCase()}`).replace(/'S\b/g, "'s");
}

/** Taxminiy o'qish vaqti (daqiqa): B2 darajada inglizcha ~150 so'z/daqiqa. */
export const readMinutes = (words: number) => Math.max(1, Math.round(words / 150));

// ── Yuklash va kesh ──────────────────────────────────────────────────────────
interface SqItem { urlId: string; title: string; body?: string }
interface SqPage { items?: SqItem[]; pagination?: { nextPage?: boolean; nextPageUrl?: string } }

export function buildText(id: string, items: SqItem[]): EText {
  const chapters = items
    .filter((i) => !SKIP.has(i.urlId) && i.body)
    .map((i) => ({ id: i.urlId, title: titleCase(decode(i.title).trim()), parts: splitParts(htmlToBlocks(i.body!)) }))
    .filter((c) => c.parts.length);
  return { id, chapters, fetched: Date.now() };
}

const mem: Record<string, EText> = {};

/** Kitob matni: xotiradan → telefondan → saytdan (birinchi marta). */
export async function loadText(id: string, { refresh = false } = {}): Promise<EText> {
  if (!refresh && mem[id]) return mem[id];
  const key = KEYS.ebookText(id);
  if (!refresh) {
    const saved = await readJSON<EText | null>(key, null);
    if (saved?.chapters?.length) return (mem[id] = saved);
  }
  const info = EBOOKS[id];
  if (!info) throw new Error("Bunday kitob yo'q");
  const items: SqItem[] = [];
  let path: string | null = `${info.collection}?format=json`;
  for (let guard = 0; path && guard < 15; guard++) {
    let r: Response;
    try {
      r = await fetch(info.site + path, { headers: { Accept: 'application/json' } });
    } catch {
      throw new Error("Kitobni yuklab bo'lmadi — internetni tekshiring");
    }
    if (!r.ok) throw new Error(`Sayt javob bermadi (HTTP ${r.status})`);
    const page = (await r.json()) as SqPage;
    items.push(...(page.items ?? []));
    const next = page.pagination?.nextPage ? page.pagination.nextPageUrl : undefined;
    path = next ? `${next}${next.includes('?') ? '&' : '?'}format=json` : null;
  }
  const text = buildText(id, items);
  if (!text.chapters.length) throw new Error("Saytdan matn topilmadi");
  await writeJSON(key, text);
  return (mem[id] = text);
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
