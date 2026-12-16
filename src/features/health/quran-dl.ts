/**
 * quran-dl.ts — Qur'onni telefonga yuklab olish (matn+tarjima yoki ovoz). Bitta umumiy jarayon:
 *   ekrandan chiqilsa ham davom etadi, Sozlamalar va Ruhiy'da bir xil holat ko'rinadi. Ekran o'chmaydi.
 */
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useState } from 'react';

import { audioSaved, isSaved, loadChapter, saveAudio } from '@/features/health/quran';

export interface Active { s: number; bytes: number; total: number }
export interface DL { kind: 'text' | 'audio' | null; ready: number; active: Active[]; failed: number; err: string; msg: string }
let st: DL = { kind: null, ready: 0, active: [], failed: 0, err: '', msg: '' };
let stopFlag = false;
const subs = new Set<(d: DL) => void>();
const emit = (p: Partial<DL>) => { st = { ...st, ...p }; subs.forEach((f) => f(st)); };
const PAR = 6;                                   // bir vaqtda 6 ta sura (iOS bitta saytga ko'pi bilan 6 ta ulanish ochadi)

async function one(kind: 'text' | 'audio', s: number) {
  if (kind === 'text') { await loadChapter(s); return; }
  const c = await loadChapter(s);
  if (!c.url) throw new Error(`${s}-sura: audio manzili yo'q`);
  await saveAudio(s, c.url, (b, t) => emit({ active: st.active.map((x) => (x.s === s ? { ...x, bytes: b, total: t } : x)) }));
}

async function run(kind: 'text' | 'audio') {
  if (st.kind) return;
  stopFlag = false;
  const has = kind === 'text' ? isSaved : audioSaved;
  const queue = Array.from({ length: 114 }, (_, i) => i + 1).filter((s) => !has(s));
  const tries: Record<number, number> = {};
  emit({ kind, ready: 114 - queue.length, active: [], failed: 0, err: '', msg: '' });
  activateKeepAwakeAsync('quran-dl').catch(() => {});
  let failed = 0, err = '';
  const worker = async () => {
    while (!stopFlag && queue.length) {
      const s = queue.shift()!;
      emit({ active: [...st.active, { s, bytes: 0, total: 0 }] });
      try { await one(kind, s); emit({ ready: st.ready + 1 }); }
      catch (e) {
        tries[s] = (tries[s] ?? 0) + 1;
        if (tries[s] < 2) queue.push(s);                     // xato bo'lsa — oxirida yana bir marta
        else { failed++; err ||= (e as Error).message ?? String(e); emit({ failed, err }); }
      }
      emit({ active: st.active.filter((x) => x.s !== s) });
    }
  };
  await Promise.all(Array.from({ length: kind === 'text' ? 4 : PAR }, worker));
  deactivateKeepAwake('quran-dl');
  emit({ kind: null, active: [], msg: stopFlag ? "To'xtatildi — qayta bossangiz qolganidan davom etadi" : failed ? `${failed} ta sura yuklanmadi — qayta bosing (faqat yetishmaganlari yuklanadi)` : 'Tayyor ✓' });
}
export const quranDL = { text: () => run('text'), audio: () => run('audio'), stop: () => { stopFlag = true; } };
export function useQuranDL() {
  const [d, setD] = useState(st);
  useEffect(() => { subs.add(setD); return () => { subs.delete(setD); }; }, []);
  return d;
}
