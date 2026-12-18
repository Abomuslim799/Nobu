/**
 * quran.ts — oyat: so'zlar (quran.com), Mishari al-Afasy ovozi va so'z vaqtlari (sura audiosi + segmentlar),
 *   ma'no — Shayx Muhammad Sodiq Muhammad Yusuf tarjimasi (QuranEnc.com, uzbek_sadiq; matn o'zgartirilmaydi).
 *   Butun sura bitta so'rovda yuklanadi va telefonda faylga yoziladi (Documents/quran); ovoz ham saqlanishi mumkin.
 *   Tarjima versiyasi o'zgarsa — suralar qayta yuklanadi.
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import { audioMode } from '@/core/audio-mode';
import { useEffect, useRef, useState } from 'react';

import { Directory, File, Paths } from 'expo-file-system';
import * as LFS from 'expo-file-system/legacy';

import { getConfig } from '@/core/server';
import { KEYS, readJSON, writeJSON } from '@/core/storage';
import { VERSES, nextKey } from '@/features/health/model';

const QC = 'https://api.quran.com/api/v4';
const QDC = 'https://api.qurancdn.com/api/qdc';          // zaxira (quran.com saytining o'z manbasi)
const ENC = 'https://quranenc.com/api/v1';
const WBW = 'https://audio.qurancdn.com/';
const RECITER = 7;                      // Mishari Rashid al-Afasy
const TR_KEY = 'uzbek_sadiq';

const get = async (url: string) => {
  let r: Response;
  try { r = await fetch(url, { headers: { Accept: 'application/json' } }); } catch (e) { throw new Error(`${url.split('/')[2]}: ${(e as Error).message}`); }
  if (!r.ok) throw new Error(`${url.split('/')[2]}: HTTP ${r.status}`);
  return r.json();
};
/** Birinchisi bo'lmasa — keyingisi. Xato matnida hamma urinishlar. */
async function first<T>(...fs: (() => Promise<T>)[]): Promise<T> {
  const errs: string[] = [];
  for (const f of fs) { try { return await f(); } catch (e) { errs.push(String((e as Error).message ?? e)); } }
  throw new Error(errs.join(' · '));
}
export let lastError = '';

export interface Word { p: number; t: string; a?: string }
export interface Verse { key: string; words: Word[]; tr: string; v: string }
interface Timing { from: number; to: number; seg: [number, number, number][] }
/** Bitta sura fayli (Documents/quran/{s}.json): matn, tarjima, ovoz vaqtlari. */
interface Chapter { s: number; v: string; verses: Record<string, Verse>; url: string; ts: Record<string, Timing> }
export interface SuraInfo { n: number; name: string; arabic: string; meaning: string; place: 'makkah' | 'madinah'; order: number; verses: number; pages?: [number, number] }
interface Meta { names?: string[]; info?: SuraInfo[]; trVer?: string; trChecked?: number }

let meta: Meta | null = null;
const loadMeta = async () => (meta ??= await readJSON<Meta>(KEYS.quran, {}));
const saveMeta = () => meta && writeJSON(KEYS.quran, meta);
const dir = () => { const d = new Directory(Paths.document, 'quran'); if (!d.exists) d.create({ intermediates: true, idempotent: true }); return d; };
const mem = new Map<number, Chapter>();
const inflight = new Map<number, Promise<Chapter>>();

/** Tarjima versiyasi (haftada bir tekshiriladi). Yangisi chiqsa — suralar qayta yuklanadi. */
export async function trVersion(): Promise<string> {
  const m = await loadMeta();
  if (m.trVer && m.trChecked && Date.now() - m.trChecked < 7 * 864e5) return m.trVer;
  try {
    const j = await get(`${ENC}/translations/list`);
    const t = (j.translations ?? j).find?.((x: { key: string }) => x.key === TR_KEY);
    if (t?.version) { m.trVer = t.version; m.trChecked = Date.now(); saveMeta(); }
  } catch { /* internet yo'q — eskisi qoladi */ }
  return m.trVer ?? '1.0.1';
}

export async function surahNames(): Promise<string[]> {
  const m = await loadMeta();
  if (m.names?.length === 114 && m.info?.length === 114) return m.names;
  try {
    const j = await first(() => get(`${QC}/chapters?language=uz`), () => get(`${QDC}/chapters?language=uz`));
    type Ch = { id: number; name_simple: string; name_arabic: string; translated_name?: { name: string }; revelation_place: string; revelation_order: number; verses_count: number; pages?: [number, number] };
    m.names = (j.chapters as Ch[]).map((x) => x.name_simple);
    m.info = (j.chapters as Ch[]).map((x) => ({ n: x.id, name: x.name_simple, arabic: x.name_arabic, meaning: x.translated_name?.name ?? '', place: x.revelation_place === 'madinah' ? 'madinah' : 'makkah', order: x.revelation_order, verses: x.verses_count, pages: x.pages }));
    saveMeta();
  } catch { /* keyin */ }
  return m.names ?? [];
}

/** Sura haqida: nomi, arabcha, ma'nosi, Makkiy/Madaniy, nozil tartibi, oyatlar soni. */
export async function suraInfo(n: number): Promise<SuraInfo | null> {
  await surahNames();
  return meta?.info?.[n - 1] ?? null;
}

type W = { position: number; text_uthmani: string; audio_url: string | null; char_type_name: string };
const pad = (n: number | string) => String(n).padStart(3, '0');

async function fetchChapter(s: number, v: string): Promise<Chapter> {
  const pages = Math.ceil(VERSES[s - 1] / 50);
  const q = (pg: number) => `/verses/by_chapter/${s}?words=true&word_fields=text_uthmani&per_page=50&page=${pg}`;
  const [tr, words, aud] = await Promise.allSettled([
    get(`${ENC}/translation/sura/${TR_KEY}/${s}`),
    Promise.all(Array.from({ length: pages }, (_, i) => first(() => get(QC + q(i + 1)), () => get(QDC + q(i + 1))))),
    first(
      async () => { const j = await get(`${QC}/chapter_recitations/${RECITER}/${s}?segments=true`); return { url: j.audio_file.audio_url as string, list: j.audio_file.timestamps }; },
      async () => { const j = await get(`${QDC}/audio/reciters/${RECITER}/audio_files?chapter=${s}&segments=true`); return { url: j.audio_files[0].audio_url as string, list: j.audio_files[0].verse_timings }; },
    ),
  ]);
  if (tr.status === 'rejected') { lastError = `Tarjima: ${(tr.reason as Error).message}`; throw tr.reason; }
  const wmap: Record<string, Word[]> = {};
  if (words.status === 'fulfilled') {
    for (const pg of words.value) for (const x of pg.verses as { verse_key: string; words: W[] }[]) {
      wmap[x.verse_key] = x.words.filter((y) => y.char_type_name === 'word').map((y) => ({ p: y.position, t: y.text_uthmani, a: y.audio_url ?? undefined }));
    }
  } else lastError = `So'zlar: ${(words.reason as Error).message}`;
  const verses: Record<string, Verse> = {};
  for (const r of tr.value.result as { sura: string; aya: string; arabic_text: string; translation: string }[]) {
    const key = `${+r.sura}:${+r.aya}`;
    verses[key] = { key, v, tr: r.translation,
      // zaxira: QuranEnc'dagi arabcha matn so'zlarga bo'linadi (so'z ovozi — standart nom)
      words: wmap[key] ?? r.arabic_text.trim().split(/\s+/).map((t, i) => ({ p: i + 1, t, a: `wbw/${pad(r.sura)}_${pad(r.aya)}_${pad(i + 1)}.mp3` })) };
  }
  const ts: Record<string, Timing> = {};
  let url = '';
  if (aud.status === 'fulfilled') {
    url = aud.value.url;
    for (const x of aud.value.list as { verse_key: string; timestamp_from: number; timestamp_to: number; segments: [number, number, number][] }[]) ts[x.verse_key] = { from: x.timestamp_from, to: x.timestamp_to, seg: x.segments ?? [] };
  } else lastError = `Audio vaqtlari: ${(aud.reason as Error).message}`;
  return { s, v, verses, url, ts };
}

/** Sura: xotiradan → telefondagi fayldan → internetdan (keyin faylga yoziladi). */
export function loadChapter(s: number): Promise<Chapter> {
  const hit = mem.get(s);
  if (hit) return Promise.resolve(hit);
  if (inflight.has(s)) return inflight.get(s)!;
  const job = (async () => {
    const v = await trVersion();
    const f = new File(dir(), `${s}.json`);
    try {
      if (f.exists) {
        const c = JSON.parse(await f.text()) as Chapter;
        if (c.v === v && c.url && Object.keys(c.verses).length === VERSES[s - 1]) { mem.set(s, c); return c; }
      }
    } catch { /* buzilgan fayl — qayta yuklanadi */ }
    const c = await fetchChapter(s, v);
    if (c.url && Object.keys(c.verses).length === VERSES[s - 1]) { try { f.write(JSON.stringify(c)); } catch { /* joy yo'q */ } }
    mem.set(s, c);
    return c;
  })().finally(() => inflight.delete(s));
  inflight.set(s, job);
  return job;
}
export const isSaved = (s: number) => { try { return mem.has(s) || new File(dir(), `${s}.json`).exists; } catch { return false; } };
export const audioFile = (s: number) => new File(dir(), `${s}.mp3`);
/** Sura ovozini telefonga yozadi. 1-yo'l: oddiy (FOREGROUND) yuklash, baytlar bilan — iOS fon rejimi
 *  yuklashni kechiktirib yuborardi. 90 soniya hech narsa kelmasa yoki xato bo'lsa — 2-yo'l: fetch bilan to'liq olib yozish. */
const saving = new Map<number, Promise<void>>();
/** quranicaudio.com telefondan topilmasa (DNS) — true: ovoz o'z serveringiz orqali olinadi. */
export let directBad = false;
/** Server orqali (o'sha fayl): /api/quran-audio/{s}, token bilan. Server ulanmagan bo'lsa — null. */
export async function proxySource(s: number): Promise<{ uri: string; headers: Record<string, string> } | null> {
  const c = await getConfig();
  if (!c) return null;
  return { uri: `${c.url.replace(/\/+$/, '')}/api/quran-audio/${s}`, headers: { Authorization: `Bearer ${c.token.trim()}` } };
}
/** Tinglash uchun manba: telefondagi fayl → (DNS muammosi bo'lsa) server → to'g'ridan. */
export async function audioSource(s: number, url: string): Promise<{ uri: string; headers?: Record<string, string> }> {
  if (audioSaved(s)) return { uri: audioFile(s).uri };
  if (directBad) { const p = await proxySource(s); if (p) return p; }
  return { uri: url };
}
async function viaResumable(url: string, part: string, onBytes?: (d: number, t: number) => void, headers?: Record<string, string>) {
  let last = Date.now();
  const dl = LFS.createDownloadResumable(url, part, { sessionType: LFS.FileSystemSessionType.FOREGROUND, headers },
    (p) => { last = Date.now(); onBytes?.(p.totalBytesWritten, p.totalBytesExpectedToWrite); });
  const run = dl.downloadAsync();
  let t: ReturnType<typeof setInterval> | undefined;
  const watch = new Promise<never>((_, no) => {
    t = setInterval(() => { if (Date.now() - last > 90000) { dl.pauseAsync().catch(() => {}); no(new Error("90 soniya javob yo'q")); } }, 5000);
  });
  try {
    const r = await Promise.race([run, watch]);
    if (!r || r.status < 200 || r.status >= 300) throw new Error(`HTTP ${r?.status}`);
  } finally { clearInterval(t); }
}
async function viaFetch(url: string, part: string, onBytes?: (d: number, t: number) => void) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  onBytes?.(buf.length, buf.length);
  new File(part).write(buf);
}
export function saveAudio(s: number, url: string, onBytes?: (done: number, total: number) => void): Promise<void> {
  if (saving.has(s)) return saving.get(s)!;
  const job = (async () => {
    dir();                                                                 // papka bor bo'lsin
    const base = `${LFS.documentDirectory}quran/`;
    const part = `${base}${s}.part.mp3`, fin = `${base}${s}.mp3`;
    const errs: string[] = [];
    let ok = false;
    const proxy = await proxySource(s);
    const ways: [string, () => Promise<void>][] = [
      ...(directBad ? [] : [['to\'g\'ridan', () => viaResumable(url, part, onBytes)] as [string, () => Promise<void>]]),
      ...(proxy ? [['server', () => viaResumable(proxy.uri, part, onBytes, proxy.headers)] as [string, () => Promise<void>]] : []),
      ['fetch', () => viaFetch(url, part, onBytes)],
    ];
    for (const [name, how] of ways) {
      try { await LFS.deleteAsync(part, { idempotent: true }); await how(); ok = true; break; }
      catch (e) {
        const m = (e as Error)?.message ?? String(e);
        if (name !== 'server' && /hostname could not be found|-1003|not connect/i.test(m)) directBad = true;   // DNS — keyingilari darhol serverdan
        errs.push(`${name}: ${m.split('UserInfo')[0].trim()}`);
      }
    }
    if (!ok) { await LFS.deleteAsync(part, { idempotent: true }).catch(() => {}); throw new Error(`${s}-sura ovozi: ${errs.join(' · ')}`); }
    const info = await LFS.getInfoAsync(part);
    if (!info.exists || (info.size ?? 0) < 20000) { await LFS.deleteAsync(part, { idempotent: true }).catch(() => {}); throw new Error(`${s}-sura ovozi: fayl bo'sh keldi`); }
    await LFS.deleteAsync(fin, { idempotent: true }).catch(() => {});
    await LFS.moveAsync({ from: part, to: fin });
  })().finally(() => saving.delete(s));
  saving.set(s, job);
  return job;
}
export const audioSaved = (s: number) => { try { const f = audioFile(s); return f.exists && (f.size ?? 0) > 0; } catch { return false; } };

export async function getVerse(key: string): Promise<Verse> {
  const c = await loadChapter(+key.split(':')[0]);
  const v = c.verses[key];
  if (!v) throw new Error(`${key} topilmadi`);
  return v;
}
async function timing(key: string): Promise<{ url: string; t: Timing } | null> {
  const s = +key.split(':')[0];
  const c = await loadChapter(s);
  const t = c.ts[key];
  if (!t || !c.url) return null;
  return { url: c.url, t };
}

/** Keyingi n oyat suralari (matn + tarjima + vaqtlar), xohlasa — ovozi ham. */
export async function prefetch(key: string, n = 30, audio = false) {
  const set = new Set<number>();
  for (let i = 0; i < n; i++) set.add(+nextKey(key, i).split(':')[0]);
  for (const s of set) {
    try { const c = await loadChapter(s); if (audio && c.url && !audioSaved(s)) await saveAudio(s, c.url); } catch { /* keyin */ }
  }
}

/** Butun Qur'on matni va tarjimasi (ovozsiz, ~10 MB). onStep(tayyor, jami). */
/** Butun Qur'on ovozi (114 sura, Mishari). Saqlanganlar o'tkazib yuboriladi — to'xtab qolsa, qayta bosish davom ettiradi. */

/** Telefondagi Qur'on fayllari hajmi (MB). */
export function savedMB() {
  let b = 0;
  try { for (const f of dir().list()) if (f instanceof File) b += f.size ?? 0; } catch { /* */ }
  return Math.round(b / 1048576);
}
export function savedCount() { let n = 0; for (let s = 1; s <= 114; s++) if (isSaved(s)) n++; return n; }
export function audioCount() { let n = 0; for (let s = 1; s <= 114; s++) if (audioSaved(s)) n++; return n; }

/** Oyatni o'qish: so'z-so'z yoritish, takrorlash, tezlik. word — hozir o'qilayotgan so'z (p), -1 — hech biri. */
export function useRecite(key: string | null, repeat: number) {
  const p = useRef<AudioPlayer | null>(null);
  const w = useRef<AudioPlayer | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const [word, setWord] = useState(-1);
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [round, setRound] = useState(0);
  const [rate, setRateS] = useState(1);

  useEffect(() => {
    audioMode();
    p.current = createAudioPlayer(null); w.current = createAudioPlayer(null);
    return () => { if (tick.current) clearInterval(tick.current); p.current?.remove(); w.current?.remove(); };
  }, []);
  useEffect(() => () => stop(), [key]);   // eslint-disable-line react-hooks/exhaustive-deps

  const stop = () => { if (tick.current) clearInterval(tick.current); tick.current = null; p.current?.pause(); setWord(-1); setState('idle'); };

  const play = async () => {
    const pl = p.current;
    if (!pl || !key) return;
    stop();
    import('@/features/health/sura-player').then((m) => m.suraPlayer.pause()).catch(() => {});
    setState('loading');
    let tm: Awaited<ReturnType<typeof timing>>;
    try { tm = await timing(key); } catch (e) { lastError = `Audio: ${(e as Error).message}`; setState('error'); return; }
    if (!tm) { setState('error'); return; }
    const { url, t } = tm;
    pl.replace(await audioSource(+key.split(':')[0], url));
    // birinchi eshitishda sura ovozi fonda telefonga yoziladi — keyingi safar darhol va internetsiz
    const s = +key.split(':')[0];
    if (!audioSaved(s) && url.startsWith('http')) saveAudio(s, url).catch(() => {});
    pl.setPlaybackRate(rate);
    let n = 0;
    const start = async () => { await pl.seekTo(t.from / 1000); pl.play(); };
    await start();
    setRound(1); setState('playing');
    tick.current = setInterval(() => {
      const ms = pl.currentTime * 1000;
      if (ms >= t.to - 40) {
        n++;
        if (n < repeat) { setRound(n + 1); setWord(-1); start(); return; }
        stop(); return;
      }
      const s = t.seg.find((x) => ms >= x[1] && ms < x[2]);
      setWord(s ? s[0] : -1);
    }, 60);
  };
  const say = (a?: string) => { if (a && w.current) { w.current.replace({ uri: WBW + a }); w.current.play(); } };
  const setRate = (r: number) => { setRateS(r); p.current?.setPlaybackRate(r); };
  return { play, stop, say, word, state, round, rate, setRate };
}
