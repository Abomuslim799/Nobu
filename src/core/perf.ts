/**
 * perf.ts — tezlik o'lchagichi (telefonda nima sekinlashayotganini topish uchun).
 *   • Sahifa ochilishi: oxirgi teginish → yangi sahifaning birinchi kadri (ms).
 *   • Qotishlar: JS 250 ms dan ko'p band bo'lgan paytlar va o'sha paytdagi sahifa.
 * Faqat xotirada (ilova yopilsa tozalanadi). Sozlamalar → "Tezlik".
 */
import { AppState } from 'react-native';

const JS_START = Date.now();
let start = 0;                // JS yuklangandan bosh sahifaning birinchi kadrigacha (ms)
let lastTouch = 0;
let route = '/';
export interface NavRec { route: string; ms: number; at: number }
export interface StallRec { route: string; ms: number; at: number }
const navs: NavRec[] = [];
const stalls: StallRec[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const touched = () => { lastTouch = Date.now(); };

/** Yo'l o'zgardi — birinchi kadr chizilgach vaqtni yozadi. */
export function routeChanged(path: string) {
  const t0 = lastTouch;
  route = path;
  if (!t0 || Date.now() - t0 > 15000) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    navs.unshift({ route: path, ms: Date.now() - t0, at: Date.now() });
    navs.length = Math.min(navs.length, 30);
    emit();
  }));
}

// JS qotishlari: har 100 ms da kechikishni o'lchaymiz
let expect = Date.now() + 100;
let active = true;   // fonda (boshqa ilovada) vaqt o'tsa — bu qotish emas
AppState.addEventListener('change', (st) => { active = st === 'active'; expect = Date.now() + 100; });
setInterval(() => {
  const now = Date.now();
  if (!active) { expect = now + 100; return; }
  const late = now - expect;
  if (late > 250) {
    stalls.unshift({ route, ms: late, at: now });
    stalls.length = Math.min(stalls.length, 30);
    emit();
  }
  expect = now + 100;
}, 100);

export const perfData = () => ({ navs: [...navs], stalls: [...stalls], start });
/** Bosh sahifa birinchi marta chizildi. */
export function firstFrame() { if (start) return; requestAnimationFrame(() => requestAnimationFrame(() => { start = Date.now() - JS_START; emit(); })); }
export function onPerf(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }
