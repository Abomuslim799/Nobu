/**
 * quran.ts — oyat: so'zlar (quran.com), Mishari al-Afasy ovozi va so'z vaqtlari (sura audiosi + segmentlar),
 *   ma'no — Shayx Muhammad Sodiq Muhammad Yusuf tarjimasi (QuranEnc.com, uzbek_sadiq; matn o'zgartirilmaydi).
 *   Hammasi telefonda keshlanadi (KEYS.quran); tarjima versiyasi o'zgarsa — qayta yuklanadi.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';

import { KEYS, readJSON, writeJSON } from '@/core/storage';

const QC = 'https://api.quran.com/api/v4';
const ENC = 'https://quranenc.com/api/v1';
const WBW = 'https://audio.qurancdn.com/';
const RECITER = 7;                      // Mishari Rashid al-Afasy
const TR_KEY = 'uzbek_sadiq';

export interface Word { p: number; t: string; a?: string }
export interface Verse { key: string; words: Word[]; tr: string; v: string }
interface Timing { from: number; to: number; seg: [number, number, number][] }
interface Cache {
  verses: Record<string, Verse>;
  chapters: Record<string, { url: string; ts: Record<string, Timing> }>;
  names?: string[];
  trVer?: string; trChecked?: number;
}
let cache: Cache | null = null;
const load = async () => (cache ??= await readJSON<Cache>(KEYS.quran, { verses: {}, chapters: {} }));
const save = () => cache && writeJSON(KEYS.quran, cache);
const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); return r.json(); };

/** Tarjima versiyasi (haftada bir tekshiriladi). Yangisi chiqsa — tarjimalar keshi tozalanadi. */
export async function trVersion(): Promise<string> {
  const c = await load();
  if (c.trVer && c.trChecked && Date.now() - c.trChecked < 7 * 864e5) return c.trVer;
  try {
    const j = await get(`${ENC}/translations/list`);
    const t = (j.translations ?? j).find?.((x: { key: string }) => x.key === TR_KEY);
    if (t?.version) {
      if (c.trVer && c.trVer !== t.version) for (const k of Object.keys(c.verses)) delete c.verses[k];
      c.trVer = t.version; c.trChecked = Date.now(); save();
    }
  } catch { /* internet yo'q — eskisi qoladi */ }
  return c.trVer ?? '1.0.1';
}

export async function surahNames(): Promise<string[]> {
  const c = await load();
  if (c.names?.length === 114) return c.names;
  try {
    const j = await get(`${QC}/chapters?language=uz`);
    c.names = j.chapters.map((x: { name_simple: string }) => x.name_simple); save();
  } catch { /* keyin */ }
  return c.names ?? [];
}

export async function getVerse(key: string): Promise<Verse> {
  const c = await load();
  const v = await trVersion();
  const hit = c.verses[key];
  if (hit && hit.v === v) return hit;
  const [s, a] = key.split(':');
  const [w, t] = await Promise.all([
    get(`${QC}/verses/by_key/${key}?words=true&word_fields=text_uthmani`),
    get(`${ENC}/translation/aya/${TR_KEY}/${s}/${a}`),
  ]);
  const verse: Verse = {
    key, v,
    words: w.verse.words.filter((x: { char_type_name: string }) => x.char_type_name === 'word')
      .map((x: { position: number; text_uthmani: string; audio_url: string | null }) => ({ p: x.position, t: x.text_uthmani, a: x.audio_url ?? undefined })),
    tr: t.result.translation,
  };
  c.verses[key] = verse; save();
  return verse;
}

async function timing(key: string): Promise<{ url: string; t: Timing } | null> {
  const c = await load();
  const s = key.split(':')[0];
  if (!c.chapters[s]) {
    const j = await get(`${QC}/chapter_recitations/${RECITER}/${s}?segments=true`);
    const ts: Record<string, Timing> = {};
    for (const x of j.audio_file.timestamps) ts[x.verse_key] = { from: x.timestamp_from, to: x.timestamp_to, seg: x.segments };
    c.chapters[s] = { url: j.audio_file.audio_url, ts }; save();
  }
  const ch = c.chapters[s];
  return ch.ts[key] ? { url: ch.url, t: ch.ts[key] } : null;
}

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
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    p.current = createAudioPlayer(null); w.current = createAudioPlayer(null);
    return () => { if (tick.current) clearInterval(tick.current); p.current?.remove(); w.current?.remove(); };
  }, []);
  useEffect(() => () => stop(), [key]);   // eslint-disable-line react-hooks/exhaustive-deps

  const stop = () => { if (tick.current) clearInterval(tick.current); tick.current = null; p.current?.pause(); setWord(-1); setState('idle'); };

  const play = async () => {
    const pl = p.current;
    if (!pl || !key) return;
    stop();
    setState('loading');
    let tm: Awaited<ReturnType<typeof timing>>;
    try { tm = await timing(key); } catch { setState('error'); return; }
    if (!tm) { setState('error'); return; }
    const { url, t } = tm;
    pl.replace({ uri: url });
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
