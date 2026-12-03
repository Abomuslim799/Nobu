/**
 * context.ts — Nobu suhbati uchun kontekst: dars mazmuni yoki foydalanuvchining butun statistikasi.
 */

import { getBrainLog, getChess, brainSummary } from '@/features/brain/brain';
import { getSciLog, sciSummary } from '@/features/science/log';
import { getLog, summarize } from '@/features/english/skills';
import { BOARDS } from '@/features/science/board';
import { lessonById, lessonContext, type Block } from '@/features/science/lessons';
import { drillContext } from '@/features/english/drill/context';
import { getStates, loadText, partKey, partText } from '@/features/library/ebook';
import { KEYS, readJSON } from '@/core/storage';

/** key: 'book:<bookId>:<bob>:<qism>' — kitob qismi muhokamasi. */
async function bookContext(key: string): Promise<{ topic: string; ctx: string }> {
  const [, bookId, cs, ps] = key.split(':');
  const c = Number(cs) || 0, p = Number(ps) || 0;
  const books = (await readJSON<{ books?: { id: string; ebook?: string; title: string }[] }>(KEYS.progress, {})).books ?? [];
  const book = books.find((b) => b.id === bookId);
  if (!book?.ebook) return { topic: 'Kitob', ctx: 'Kitob topilmadi.' };
  const text = await loadText(book.ebook);
  const info = { title: book.title, author: text.author ?? '' };
  const ch = text.chapters[c];
  const part = ch?.parts[p];
  if (!part) return { topic: info.title, ctx: 'Qism topilmadi.' };
  const st = (await getStates())[bookId];
  const mine = st?.notes[partKey(c, p)];
  const before = st ? ch.parts.slice(0, p).map((_, i) => st.notes[partKey(c, i)]).filter(Boolean) : [];
  return {
    topic: `${info.title} — ${ch.title} (${p + 1}/${ch.parts.length})`,
    ctx: [
      `Kitob: ${info.title} (${info.author}). Bob: ${ch.title}. Qism ${p + 1}/${ch.parts.length}.`,
      'Foydalanuvchi bu qismni INGLIZCHA o\'qidi (ingliz tili B2, o\'rganyapti). Muhokama O\'ZBEK tilida.',
      'Usul: avval o\'zi tushunganini qisqa aytib berishini so\'ra (agar hali aytmagan bo\'lsa). Uning tushunishidagi xato yoki chalkashlikni aniq ko\'rsat va to\'g\'rila.',
      'Qiyin so\'z va iboralarni o\'zbekcha izohla (inglizchasini saqlab). G\'oyani hayotiy misol bilan bog\'la, kerak bo\'lsa qarshi dalilni ham ayt.',
      'Maqtama, umumiy gap qilma — qisqa, xatoga e\'tiborli. Bir javobda bitta savol ber. Matnni to\'liq qayta yozib berma.',
      mine ? `Foydalanuvchining shu qism haqidagi yozuvi: «${mine}»` : 'Foydalanuvchi hali shu qism haqida yozmagan.',
      before.length ? `Shu bobning oldingi qismlari haqida yozganlari: ${before.map((n) => `«${n}»`).join('; ')}` : '',
      `\nQISM MATNI:\n${partText(part)}`,
    ].filter(Boolean).join('\n'),
  };
}

/** Barcha bo'limlar bo'yicha ma'lumot (Nobu tahlili va "statistikam haqida gaplashish" uchun). */
export async function allData() {
  const [skills, brain, chess, sci] = await Promise.all([getLog(), getBrainLog(), getChess(), getSciLog()]);
  return { english: summarize(skills), brain: brainSummary(brain, chess), science: sciSummary(sci) };
}

/** key: 'lesson:f2' | 'stats' | 'science' */
function stepText(b: Block): string {
  switch (b.k) {
    case 'nobu': case 'text': return b.text;
    case 'law': return `${b.title}: ${b.formula.join('; ')}. ${b.meaning}`;
    case 'example': return `${b.title}: ${b.steps.join(' ')}`;
    case 'predict': return `Savol: ${b.q} Javob: ${b.answer}. ${b.reveal}`;
    case 'choice': return `Savol: ${b.q} Javob: ${b.answer}. ${b.why}`;
    case 'sim': return `Simulyatsiya (${b.id}): ${b.task}`;
    case 'board': return `Doskada tushuntirish (${b.id}): ${(BOARDS[b.id]?.steps ?? []).map((x) => x.say).join(' ')}`;
    case 'ex': return `Mashq: ${b.q} Javob: ${b.answer}. Yechim: ${b.solution}`;
  }
}

export async function buildContext(key: string, step?: number): Promise<{ topic: string; ctx: string }> {
  if (key.startsWith('drill:')) return drillContext(key.slice(6));
  if (key.startsWith('book:')) return bookContext(key);
  if (key.startsWith('lesson:')) {
    const l = lessonById(key.slice(7));
    if (l) {
      const res = sciSummary((await getSciLog()).filter((e) => e.lesson === l.id))[0];
      const st = step !== undefined && l.blocks[step] ? `\nFoydalanuvchi aynan shu qadamni TUSHUNMADI (${step + 1}-qadam): ${stepText(l.blocks[step])}\nUni juda oddiy, kundalik misol bilan, qisqa tushuntir; atamalarni izohla; oxirida tushunganini tekshiradigan bitta oddiy savol ber.` : '';
      return { topic: l.title, ctx: lessonContext(l) + (res ? `\nFoydalanuvchi natijasi: ${JSON.stringify(res)}` : '') + st };
    }
  }
  if (key === 'science') {
    return { topic: 'Matematika, geometriya, fizika', ctx: `Science natijalari: ${JSON.stringify(sciSummary(await getSciLog()))}` };
  }
  return { topic: 'Mening statistikam', ctx: JSON.stringify(await allData()).slice(0, 11000) };
}
