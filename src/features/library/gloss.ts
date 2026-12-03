/**
 * gloss.ts — kitob qismidagi ot va fe'llar: qaysi so'z qalin, bosilganda qaysi kartochka.
 *
 * Har qism birinchi ochilganda Nobu (server /tutor) matndagi ot va fe'llarni bir marta ajratadi:
 *   [ko'rinish, lug'aviy shakl, n|v, IPA, o'zbekcha]. Natija telefonda saqlanadi — qayta so'ralmaydi.
 * Kartochka avval so'z bazasidan (Core, filmlar, o'z so'zlaringiz, kitoblardan) olinadi — takrorlanmaydi;
 * bazada yo'q so'z bosilsa, "Kitoblardan" bazasiga yangi so'z sifatida qo'shiladi.
 */
import { nobuChat } from '@/features/assistant/ai';
import { KEYS, readJSON, writeJSON } from '@/core/storage';
import type { Item } from '@/features/english/vocab/base';

export interface Gloss { w: string; l: string; pos: 'n' | 'v'; ipa: string; tr: string }
type Cache = Record<string, Gloss[]>;            // "c.p" → qism so'zlari

/** Taqqoslash kaliti: kichik harf, tutuq belgisi bir xil, egalik "'s" olib tashlangan. */
export const norm = (w: string) => w.toLowerCase().replace(/[’‘]/g, "'").replace(/'s$/, '').trim();

const PROMPT = [
  "VAZIFA: lug'at ajratish. Faqat JSON massiv qaytar, boshqa hech narsa yozma (izoh, salom, markdown yo'q).",
  "Quyidagi inglizcha matndagi barcha OT va FE'Llarni top (atoqli otlar, be/have/do, modal fe'llar, olmoshlar — kerak emas).",
  "Har bir element: [\"matndagi ko'rinishi\", \"lug'aviy shakli\", \"n\" yoki \"v\", \"britancha IPA (lug'aviy shakl)\", \"o'zbekcha qisqa tarjima (shu matndagi ma'nosi)\"].",
  'Bir xil ko\'rinish bir marta. Misol: [["earns","earn","v","/ɜːn/","ishlab topmoq"],["wealth","wealth","n","/welθ/","boylik"]]',
].join('\n');

/** AI javobidan elementlarni ajratadi (javob kesilib qolsa ham to'liqlarini oladi). */
export function parseGloss(reply: string): Gloss[] {
  const out: Gloss[] = [];
  const seen = new Set<string>();
  const re = /\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*"([nv])"\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(reply))) {
    const w = norm(m[1]);
    if (!w || seen.has(w) || !/[a-z]/.test(w)) continue;
    seen.add(w);
    out.push({ w, l: norm(m[2]) || w, pos: m[3] as 'n' | 'v', ipa: m[4].trim(), tr: m[5].trim() });
  }
  return out;
}

const inflight: Record<string, Promise<Gloss[]> | undefined> = {};

export async function loadGloss(bookId: string, key: string, text: string): Promise<Gloss[]> {
  const ck = KEYS.ebookGloss(bookId);
  const cache = await readJSON<Cache>(ck, {});
  if (cache[key]?.length) return cache[key];
  const id = `${bookId}:${key}`;
  inflight[id] ??= (async () => {
    try {
      const reply = await nobuChat('lugat', `${PROMPT}\n\nMATN:\n${text}`, [{ role: 'user', text: 'JSON' }]);
      const list = parseGloss(reply);
      if (!list.length) throw new Error("Nobu so'zlarni ajrata olmadi");
      const fresh = await readJSON<Cache>(ck, {});
      await writeJSON(ck, { ...fresh, [key]: list });
      return list;
    } finally {
      inflight[id] = undefined;
    }
  })();
  return inflight[id]!;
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
