/**
 * quran-dl.ts — Qur'onni telefonga yuklab olish (matn+tarjima yoki ovoz). Bitta umumiy jarayon:
 *   ekrandan chiqilsa ham davom etadi, Sozlamalar va Ruhiy'da bir xil holat ko'rinadi. Ekran o'chmaydi.
 */
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useState } from 'react';

import { audioSaved, isSaved, loadChapter, saveAudio } from '@/features/health/quran';

export interface DL { kind: 'text' | 'audio' | null; done: number; cur: number; bytes: number; total: number; failed: number; err: string; msg: string }
let st: DL = { kind: null, done: 0, cur: 0, bytes: 0, total: 0, failed: 0, err: '', msg: '' };
let stopFlag = false;
const subs = new Set<(d: DL) => void>();
const emit = (p: Partial<DL>) => { st = { ...st, ...p }; subs.forEach((f) => f(st)); };

async function run(kind: 'text' | 'audio') {
  if (st.kind) return;
  stopFlag = false;
  emit({ kind, done: 0, cur: 0, bytes: 0, total: 0, failed: 0, err: '', msg: '' });
  activateKeepAwakeAsync('quran-dl').catch(() => {});
  let failed = 0, err = '';
  for (let s = 1; s <= 114 && !stopFlag; s++) {
    emit({ cur: s, done: s - 1, bytes: 0, total: 0 });
    try {
      if (kind === 'text') { if (!isSaved(s)) await loadChapter(s); }
      else if (!audioSaved(s)) {
        const c = await loadChapter(s);
        if (!c.url) throw new Error(`${s}-sura: audio manzili yo'q`);
        await saveAudio(s, c.url, (b, t) => emit({ bytes: b, total: t }));
      }
    } catch (e) { failed++; err ||= (e as Error).message ?? String(e); emit({ failed, err }); }
  }
  deactivateKeepAwake('quran-dl');
  emit({ kind: null, done: stopFlag ? st.done : 114, msg: stopFlag ? "To'xtatildi — qayta bossangiz davom etadi" : failed ? `${failed} ta sura yuklanmadi — qayta bosing (faqat yetishmaganlari yuklanadi)` : 'Tayyor ✓' });
}
export const quranDL = { text: () => run('text'), audio: () => run('audio'), stop: () => { stopFlag = true; } };
export function useQuranDL() {
  const [d, setD] = useState(st);
  useEffect(() => { subs.add(setD); return () => { subs.delete(setD); }; }, []);
  return d;
}
