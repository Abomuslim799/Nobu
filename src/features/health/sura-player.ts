/**
 * sura-player.ts — butun surani tinglash (bitta umumiy pleyer: ekrandan chiqilsa ham, telefon qulflansa ham davom etadi).
 *   Uyqu taymeri (oxirgi 30 soniyada ovoz sekin pasayadi), keyingi suralar, takrorlash, qulflangan ekranda boshqaruv.
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import { audioMode } from '@/core/audio-mode';
import { useEffect, useState } from 'react';

import { audioSaved, audioSource, loadChapter, saveAudio, surahNames } from '@/features/health/quran';

export interface SuraState {
  sura: number; playing: boolean; loading: boolean; pos: number; dur: number; verse: number;
  sleepAt: number | null; chain: boolean; loop: boolean; error: string;
}
let st: SuraState = { sura: 1, playing: false, loading: false, pos: 0, dur: 0, verse: 0, sleepAt: null, chain: true, loop: false, error: '' };
const subs = new Set<(s: SuraState) => void>();
const emit = (p: Partial<SuraState>) => { st = { ...st, ...p }; subs.forEach((f) => f(st)); };
let player: AudioPlayer | null = null;
let times: { a: number; from: number; to: number }[] = [];
let names: string[] = [];

function ensure() {
  if (player) return player;
  player = createAudioPlayer(null, { updateInterval: 500 });
  player.addListener('playbackStatusUpdate', (s) => {
    const pos = s.currentTime ?? 0;
    const ms = pos * 1000;
    const v = times.find((t) => ms >= t.from && ms < t.to)?.a ?? st.verse;
    // uyqu taymeri: oxirgi 30 soniyada ovoz pasayadi, keyin to'xtaydi
    if (st.sleepAt && s.playing) {
      const left = st.sleepAt - Date.now();
      if (left <= 0) { player!.pause(); player!.volume = 1; emit({ playing: false, sleepAt: null, pos }); return; }
      player!.volume = left < 30000 ? Math.max(0.05, left / 30000) : 1;
    }
    if (s.didJustFinish) {
      if (st.loop) { player!.seekTo(0).then(() => player!.play()); return; }
      if (st.chain && st.sura < 114) { start(st.sura + 1); return; }
      emit({ playing: false, pos: 0, verse: 0 }); return;
    }
    emit({ pos, dur: s.duration ?? st.dur, verse: v, playing: s.playing });
  });
  return player;
}

export async function start(sura: number, fromSec = 0) {
  const p = ensure();
  emit({ sura, loading: true, error: '', pos: fromSec, verse: 0 });
  try {
    await audioMode();
    if (!names.length) names = await surahNames();
    const c = await loadChapter(sura);
    if (!c.url) throw new Error('audio manzili topilmadi');
    times = Object.entries(c.ts).map(([k, t]) => ({ a: +k.split(':')[1], from: t.from, to: t.to })).sort((x, y) => x.from - y.from);
    const local = audioSaved(sura);
    p.replace(await audioSource(sura, c.url));
    if (!local) saveAudio(sura, c.url).catch(() => {});             // keyingi safar internetsiz
    if (fromSec) await p.seekTo(fromSec);
    p.volume = 1;
    p.play();
    try { p.setActiveForLockScreen(true, { title: `${names[sura - 1] ?? sura} surasi`, artist: 'Mishari al-Afasy', albumTitle: "Qur'oni Karim" }); } catch { /* eski versiya */ }
    emit({ playing: true, loading: false });
  } catch (e) {
    emit({ loading: false, playing: false, error: String((e as Error).message ?? e) });
  }
}
export const suraPlayer = {
  start,
  toggle() { if (!player || st.loading) return start(st.sura); if (st.playing) { player.pause(); emit({ playing: false }); } else if (st.dur) { player.play(); emit({ playing: true }); } else start(st.sura); },
  pause() { if (player && st.playing) { player.pause(); emit({ playing: false }); } },
  seek(sec: number) { player?.seekTo(Math.max(0, sec)); },
  /** Oyat boshiga o'tish (o'ynamayotgan bo'lsa — shu joydan boshlaydi). */
  async verse(sura: number, a: number) {
    const c = await loadChapter(sura);
    const t = c.ts[`${sura}:${a}`];
    if (!t) return;
    if (st.sura === sura && st.dur) { await player?.seekTo(t.from / 1000); if (!st.playing) { player?.play(); emit({ playing: true }); } }
    else await start(sura, t.from / 1000);
  },
  select(sura: number) { const was = st.playing; emit({ sura, pos: 0, dur: 0, verse: 0 }); if (was) start(sura); else player?.pause(); },
  sleep(min: number | null) { emit({ sleepAt: min ? Date.now() + min * 60000 : null }); if (player) player.volume = 1; },
  set(p: Partial<Pick<SuraState, 'chain' | 'loop'>>) { emit(p); },
};
export function useSura() {
  const [s, setS] = useState(st);
  useEffect(() => { subs.add(setS); return () => { subs.delete(setS); }; }, []);
  return s;
}
