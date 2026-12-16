/**
 * keys.ts — telefon xotirasi kalitlari va eski nomlardan ko'chirish qoidasi (sof, testlanadi).
 */

export const KEYS = {
  progress: 'farobiy.progress.v1',      // darslar, kunlar, kartochkalar, kitoblar, iqtiboslar
  rating: 'farobiy.rating.v1',          // FR, darajalar, faol vaqt, XP, streak, muz, testlar
  brainLog: 'farobiy.brain.log.v1',
  brainLevels: 'farobiy.brain.levels.v1',
  chess: 'farobiy.brain.chess.v1',
  chessLook: 'farobiy.chess.look',        // doska, donalar, tovush
  chessSprint: 'farobiy.chess.sprint',    // sprint rekordi
  chessBot: 'farobiy.chess.bot',          // Farobiy bot: reytingingiz, o'yinlar tarixi
  chessGame: 'farobiy.chess.game',        // tugallanmagan o'yin (davom ettirish uchun)
  chessOwn: 'farobiy.chess.own',          // o'z xatolaringizdan yasalgan masalalar
  chessCom: 'farobiy.chess.com',          // chess.com o'yinlari (username, yurishlar, soat)
  chessComAn: 'farobiy.chess.com.an',     // ularning tahlili (yig'ilib boradi)
  chessOpen: 'farobiy.chess.open',        // debyut darslari: takrorlash qutilari
  chessDay: 'farobiy.chess.day',          // bugungi masalalar, kun boshidagi reyting, ketma-ket kunlar
  scienceLog: 'farobiy.science.v1',
  skills: 'farobiy.skills.v1',          // ingliz tili ko'nikmalar jurnali
  vocab: 'farobiy.vocab.v1',            // so'z bazasi: hard/normal/easy holatlari, kunlik reja, bazalar
  drill: 'farobiy.drill.v1',            // 6 oylik grammar reja: sessiyalar, mistake bank, qabul qilingan javoblar
  guideLevel: 'farobiy.guide.level',   // qo'llanma darajasi: 0 hammasi, 1 Asos, 2 O'rta, 3 Advanced
  guideEx: (guide: string) => `farobiy.guide.ex.${guide}`,   // qo'llanma misollari: tarjima + so'zlar (serverdan; zaxiraga kirmaydi)
  tts: 'farobiy.tts.v1',                // Ustoz ovozi manzillari keshi
  autoread: 'farobiy.sci.autoread',
  speakRate: 'farobiy.speak.rate',
  server: 'farobiy.server',             // server manzili va token (zaxiraga kirmaydi)
  backupLast: 'farobiy.backup.last',    // oxirgi zaxira kuni (zaxiraga kirmaydi)
  sciPos: (lesson: string) => `farobiy.sci.pos.${lesson}`,
  writing: (unit: string) => `farobiy.writing.${unit}`,
  v2: (topic: string) => `farobiy.v2.${topic}`,   // v2 dars: o'tilgan rejimlar, Feynman bahosi
  v2feyn: 'farobiy.v2.feyn',                      // + .<kun> — kunlik Feynman sessiyalari soni
  todo: 'farobiy.todo.v1',                        // vazifalar: ro'yxat, kunlik reja (takrorlanuvchi), eslatmalar
  life: 'farobiy.life.v1',
  body: 'farobiy.body.v1',                        // jismoniy: uyqu, mashqlar
  psyche: 'farobiy.psyche.v1',                    // ruhiy (shaxsiy): namoz, qazo, zikr, oyat, hadis/duo/ism, vaqt — faqat Psyche ichida ko'rinadi
  mental: 'farobiy.mental.v1',                    // kunlik holat (kayfiyat/energiya/stress), shukr, fikr yozuvlari — faqat Mental ichida
  quran: 'farobiy.quran.cache',                   // oyat matni, tarjima, audio vaqtlari keshi (qayta yuklanadi — zaxiraga kirmaydi)                        // hayot nazorati: ishlar, vaqt yozuvlari, 3 ta vazifa, tahlil, baholash
  kundalik: 'farobiy.kundalik.v1',                // eski kundalik saytidan olingan to'liq arxiv (vazifalar, sport, xarajatlar)
  ebook: 'farobiy.ebook.v1',                      // ilova ichidagi kitoblar: joy, belgilar, qism fikrlari
  ebookGloss: (book: string) => `farobiy.ebook.gloss.${book}`, // qism → ot/fe'llar (serverdan kitob bilan; zaxiraga kirmaydi)
  ebookText: (book: string) => `farobiy.ebook.text.${book}`,   // kitob matni keshi (saytdan qayta yuklanadi — zaxiraga kirmaydi)
} as const;

/** Zaxiraga kirmaydigan kalitlar (qurilmaga xos). */
export const LOCAL_ONLY = new Set<string>([KEYS.server, KEYS.backupLast, KEYS.quran]);
/** Kalit zaxiraga kirmaydimi: qurilmaga xos yoki qayta yuklanadigan kesh. */
export const localOnly = (key: string) => LOCAL_ONLY.has(key) || key.startsWith('farobiy.ebook.text.') || key.startsWith('farobiy.ebook.gloss.') || key.startsWith('farobiy.guide.ex.');

const RENAMED: Record<string, string> = {
  'dojo.progress.v1': KEYS.progress,
  'nobu.meta.v1': KEYS.rating,
  'dojo.rate': KEYS.speakRate,
  'nobu.sync.config': KEYS.server,
};
/** Eski kalit → yangi kalit (yoki null — eski emas). */
export function legacyTarget(key: string): string | null {
  if (key in RENAMED) return RENAMED[key];
  if (key.startsWith('nobu.') || key.startsWith('dojo.')) return `farobiy.${key.slice(key.indexOf('.') + 1)}`;
  return null;
}
