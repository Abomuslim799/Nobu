/**
 * archive.ts — vaqtincha yashirilgan bo'limlar. Kod va foydalanuvchi ma'lumotlari saqlanadi;
 * bo'lim qayta ko'rib chiqilgach shu yerda false qilinadi va yana ko'rinadi.
 *   science    — Matematika, Geometriya, Fizika (eski metodika) va v2 Qiyalik sinovi
 *   it         — IT yo'nalishlari (eski metodika)
 *   brainGames — Miya o'yinlari (shaxmatdan tashqari)
 *   uzAudio    — so'zlar tarjimasining o'zbekcha ovozi (Sardor): kartochka tugmasi va testdagi audioUz savoli
 */
export const ARCHIVE = { science: true, it: true, brainGames: true, uzAudio: true } as const;
