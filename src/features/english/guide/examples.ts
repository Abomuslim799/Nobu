/**
 * examples.ts — qo'llanmadagi inglizcha misollar: gap tarjimasi va har so'zning ma'nosi.
 *   Misol = "EN:" bloklari + matn, ro'yxat va jadval ichidagi inglizcha gaplar (pieces() ajratadi).
 *   Tarjima serverdan (/examples, Gemini) bir marta olinadi va mavzu bo'yicha telefonda saqlanadi.
 *   Server bo'lmasa ham so'z bosilsa eshitiladi; ma'nosi Core lug'atidan (bo'lsa).
 */

import { useEffect, useState } from 'react';

import { api, getConfig } from '@/core/server';
import { KEYS, readJSON, writeJSON } from '@/core/storage';
import { AUDIO } from '@/features/english/data/audio';
import { CORE_WORDS } from '@/features/english/data/core';
import type { Guide } from '@/features/english/guide/guide';
import { say } from '@/features/english/speak';

/** [ko'rinishi, lug'aviy shakli, IPA, o'zbekcha] */
export type WordGloss = [string, string, string, string];
export interface ExInfo { tr: string; words: WordGloss[] }
type Cache = { v: 1; items: Record<string, ExInfo> };

const FUNC = "a an the i you he she it we they me him her us them my your his its our their this that these those to of in on at for with by from as if when while than then and or but not no so be am is are was were been being have has had do does did will would can could shall should may might must i'm you're he's she's it's we're they're i've you've we've they've i'd you'd he'd she'd we'd they'd i'll you'll he'll she'll we'll they'll isn't aren't wasn't weren't don't doesn't didn't haven't hasn't hadn't won't wouldn't can't couldn't shouldn't mustn't there here what who which where why how";
const CORE = new Map(CORE_WORDS.map((w) => [w.word.toLowerCase(), w]));
const EN = new Set<string>([...FUNC.split(' '), ...CORE.keys()]);
// O'zbekcha belgilar: o', g' va eng ko'p uchraydigan so'zlar — bunday bo'lak inglizcha emas
const UZ = /[oOgG]['‘’ʻ]|\b(va|bu|emas|uchun|bilan|qilib|kerak|ham|yoki|deb|agar|lekin|hozir|keyin|avval|bo'lsa|degani|misol)\b/;

export const plain = (x: string) => x.replace(/\*\*|~~|\*/g, '');
const lc = (w: string) => w.toLowerCase().replace(/[’‘]/g, "'");
const stem = (w: string) => [w, w.replace(/'s$/, ''), w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ed$/, ''),
  w.replace(/d$/, ''), w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/ied$/, 'y'), w.replace(/ies$/, 'y')];
const known = (w: string) => stem(lc(w)).some((x) => EN.has(x));
export const tokens = (x: string) => x.match(/[A-Za-z][A-Za-z'’]*/g) ?? [];

/** Bo'lak inglizcha gapmi: kamida 3 so'z, o'zbekcha belgisi yo'q, so'zlarning 75%+ i inglizcha lug'atda. */
export function isEnglish(x: string) {
  const t = tokens(x);
  if (t.length < 3 || UZ.test(x)) return false;
  return t.filter(known).length / t.length >= 0.75;
}

/** Matnni bo'laklarga ajratish (ajratgichlar ham saqlanadi). en — o'rganiladigan inglizcha misol (xato misol ~~…~~ emas). */
export interface Piece { raw: string; key: string; en: boolean }
const SPLIT = /(\s[—→]\s|\s\(|\)|\s\|\s|:\s|;\s|["“”]|\/\s|\s↔\s)/;
export function pieces(raw: string): Piece[] {
  return raw.split(SPLIT).filter((x) => x !== '').map((r) => {
    const key = plain(r).trim();
    return { raw: r, key, en: !r.includes('~~') && isEnglish(key) };
  });
}

/** Mavzudagi barcha misollar (takrorsiz). */
export function collect(g: Guide): string[] {
  const out = new Set<string>();
  const add = (x: string) => pieces(x).forEach((p) => { if (p.en) out.add(p.key); });
  for (const sec of g.sections) {
    for (const b of sec.blocks) {
      if (b.t === 'ex') { const k = plain(b.en).trim(); if (k) out.add(k); }
      else if (b.t === 'p' || b.t === 'tip' || b.t === 'warn') add(b.x);
      else if (b.t === 'list') b.items.forEach(add);
      else if (b.t === 'table') b.rows.forEach((r) => r.forEach(add));
    }
  }
  return [...out];
}

/** Mavzu misollari: keshdan, yetishmaganlari serverdan (60 tadan). */
export function useExamples(g: Guide | undefined) {
  const [items, setItems] = useState<Record<string, ExInfo>>({});
  const [state, setState] = useState<'idle' | 'loading' | 'error' | 'offline'>('idle');
  const id = g?.id ?? '';
  useEffect(() => {
    if (!g) return;
    let alive = true;
    (async () => {
      const cache = await readJSON<Cache>(KEYS.guideEx(g.id), { v: 1, items: {} });
      if (!alive) return;
      setItems(cache.items);
      const missing = collect(g).filter((k) => !cache.items[k]);
      if (!missing.length) return;
      if (!(await getConfig())) { if (alive) setState('offline'); return; }
      setState('loading');
      try {
        for (let i = 0; i < missing.length; i += 60) {
          const part = missing.slice(i, i + 60);
          const r = await api<{ items: ExInfo[] }>('/examples', { items: part });
          part.forEach((k, j) => { const it = r.items?.[j]; if (it?.tr) cache.items[k] = { tr: it.tr, words: it.words ?? [] }; });
          await writeJSON(KEYS.guideEx(g.id), cache);
          if (alive) setItems({ ...cache.items });
        }
        if (alive) setState('idle');
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => { alive = false; };
  }, [g, id]);
  return { items, state };
}

/** Bosilgan so'z haqida: gapdagi ma'nosi (serverdan) yoki Core lug'atidan. */
export interface WordInfo { surface: string; lemma: string; ipa: string; uz: string; audioId: string | null }
export function wordInfo(surface: string, ex?: ExInfo): WordInfo {
  const w = lc(surface);
  const g = ex?.words.find((x) => lc(x[0]) === w) ?? ex?.words.find((x) => lc(x[1]) === w);
  const lemma = g ? lc(g[1]) || w : (stem(w).find((x) => CORE.has(x)) ?? w);
  const core = CORE.get(lemma) ?? CORE.get(w);
  const audioId = core && AUDIO[core.id]?.includes('w') ? core.id : null;
  return { surface, lemma, ipa: g?.[2] || core?.ipa || '', uz: g?.[3] || core?.translation || '', audioId };
}

/** So'zni eshitish: Core'da bo'lsa — Ryan (mp3), aks holda telefon ovozi (britancha). */
export function sayWord(info: WordInfo) {
  if (info.audioId && info.lemma === lc(info.surface)) return say(info.audioId, 'w', info.lemma);
  return say('guide', 'en', info.surface);
}
