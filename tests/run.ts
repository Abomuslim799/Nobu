import { autoRank } from '@/features/assessment/rating';
/**
 * run.ts — mantiq testlari (CI'da, har nashrdan oldin): fizika, darslar javoblari, test savollari, FR/XP, xotira ko'chirishi, sana.
 * Ishga tushirish: npm test
 */
import {
  checkNumber, FUNCS, motionV, motionX, pendulumPeriodSmall, pendulumStep, projectile, projectileDrag, riemann, secantSlope, polar, add, len,
} from '@/features/science/engine';
import { LESSONS } from '@/features/science/lessons';
import { sayText } from '@/features/science/speech';
import m0b from '@content/science/boards/m0.json';
import m1b from '@content/science/boards/m1.json';
import { GENS, makeQ, dailyTest, seeded } from '@/features/assessment/questions';
import { KEYS, legacyTarget, localOnly } from '@/core/keys';
import { addDays, lastDays } from '@/core/date';
import { update, START, dayXP, streakBonus, overall, rankOf } from '@/features/assessment/rating';
import { TOPICS2 } from '@/features/lesson2/topics';
import { botParams, classify, gameAccuracy, rateGame, winPct } from '@/features/chess/analysis';
import { openingName, practiceNext, inPractice } from '@/features/chess/openings';
import { bestGrab, evalText, mateIn1 } from '@/features/chess/review';
import { decide, freshMem, hanging, intentOf, openKind } from '@/features/chess/talk';
import phrasesJ from '@content/chess/phrases.json';
import { LESSONS as OPEN, deviation, matches, nextBox, nextMoves, noteFor } from '@/features/chess/lessons';
import { MODES, feynScore, parseNum, slope, standalone, type XY } from '@/features/lesson2/types';
import { addMistake, answerMistake, dayPlan, drillCount, matches as enMatch, statusOf, weekOf, weekday } from '@/features/english/drill/logic';
import { TOPICS as DRILL } from '@/features/english/drill/topics';
import { DAY_EXTRA, guideOf, spans, visibleSections } from '@/features/english/guide/guide';
import { ALL_CONTENT as DRILL_C } from '@/features/english/drill/content';
import { decay, fromBox, grade, learned as vLearned, newPlan, reviewOrder } from '@/features/english/vocab/srs';
import { ITEMS as V_ITEMS, pickNew } from '@/features/english/vocab/base';
import { makeQuestion } from '@/features/english/vocab/question';
import { toGloss, tokenize, norm } from '@/features/library/gloss';
import { doneShare, freshState, posLabel, readMinutes, type EText } from '@/features/library/ebook';
const BOARDS: Record<string, { steps: { say: string; draw: { t: string; ids?: string[]; id?: string }[] }[] }> = { m0: m0b, m1: m1b };

let fails = 0;
const ok = (cond: boolean, msg: string) => { if (!cond) { fails++; console.error('✗ ' + msg); } };
const near = (a: number, b: number, rel: number, msg: string, abs = 1e-9) => ok(Math.abs(a - b) <= Math.abs(b) * rel + abs, `${msg}: ${a} ≠ ${b}`);
const g = 9.81;

// 1) Hosila: h → 0 da kesuvchi qiyaligi hosilaga yaqinlashadi (hamma funksiya, bir necha nuqta)
for (const f of FUNCS) for (const x of [-1.2, 0, 0.7, 1.5]) near(secantSlope(f.f, x, 1e-6), f.df(x), 1e-4, `hosila ${f.id} x=${x}`, 1e-5);
// 2) Integral: n katta bo'lganda Riman yig'indisi aniq integralga teng; F′ = f
for (const f of FUNCS) {
  near(riemann(f.f, 0, 2, 4000, 'mid').sum, f.F(2) - f.F(0), 1e-5, `integral ${f.id}`);
  for (const x of [-1, 0.3, 1.1]) near(secantSlope(f.F, x, 1e-6), f.f(x), 1e-4, `F′=f ${f.id}`, 1e-5);
}
// 3) Vektorlar
const s = add(polar(3, 0), polar(4, 90)); near(len(s), 5, 1e-9, 'vektor 3-4-5');
// 4) Kinematika: x(t) hosilasi = v(t)
for (const t of [0, 1.3, 4]) near((motionX(0, 4, -2, t + 1e-6) - motionX(0, 4, -2, t)) / 1e-6, motionV(4, -2, t), 1e-4, `x′=v t=${t}`);
// 5) Otilgan jism: analitik vs RK4 (k=0) va formulalar
for (const deg of [15, 30, 45, 60, 80]) {
  const p = projectile({ v0: 20, deg, g });
  near(p.range, (400 * Math.sin((2 * deg * Math.PI) / 180)) / g, 1e-9, `L formula ${deg}`);
  near(p.pos(p.tFlight).y + 1, 1, 1e-9, `yerga tushish ${deg}`);
  const d = projectileDrag({ v0: 20, deg, g }, 0);
  near(d.range, p.range, 2e-3, `RK4 k=0 masofa ${deg}`);
  near(d.hMax, p.hMax, 2e-3, `RK4 k=0 balandlik ${deg}`);
}
near(projectile({ v0: 20, deg: 30, g }).range, projectile({ v0: 20, deg: 60, g }).range, 1e-9, '30° = 60°');
// Havo qarshiligi: masofa kamayadi va eng yaxshi burchak < 45°
const best = [30, 35, 40, 45, 50].map((d) => ({ d, r: projectileDrag({ v0: 30, deg: d, g }, 0.02).range })).sort((a, b) => b.r - a.r)[0];
ok(best.d < 45, `qarshilik bilan eng yaxshi burchak ${best.d}`);
ok(projectileDrag({ v0: 30, deg: 45, g }, 0.02).range < projectile({ v0: 30, deg: 45, g }).range, 'qarshilik masofani kamaytiradi');
// 6) Mayatnik: kichik burchakda davr formulaga mos, energiya saqlanadi, katta burchakda davr uzunroq
function period(L: number, deg: number) {
  let th = (deg * Math.PI) / 180, w = 0, t = 0, last = 0; const dt = 1e-4; const ps: number[] = [];
  const E0 = 0.5 * L * L * w * w + g * L * (1 - Math.cos(th)); let maxDE = 0;
  while (ps.length < 3 && t < 60) {
    const pw = w; [th, w] = pendulumStep(th, w, g, L, dt); t += dt;
    maxDE = Math.max(maxDE, Math.abs(0.5 * L * L * w * w + g * L * (1 - Math.cos(th)) - E0) / E0);
    if (pw > 0 && w <= 0) { ps.push(t - last); last = t; }
  }
  return { T: ps[ps.length - 1], maxDE };
}
for (const L of [0.25, 1, 2]) { const r = period(L, 5); near(r.T, pendulumPeriodSmall(g, L), 2e-3, `mayatnik T L=${L}`); ok(r.maxDE < 1e-6, `energiya L=${L}: ${r.maxDE}`); }
const big = period(1, 160).T / pendulumPeriodSmall(g, 1); ok(big > 1.9 && big < 2.2, `160° davr nisbati ${big}`);
// Simulyatsiyadagi kabi katta qadam (60 fps, 20 bo'lak): energiya baribir saqlanadi
{ let th = 2.8, w = 0; const E0 = g * (1 - Math.cos(th)); for (let i = 0; i < 60 * 60 * 20; i++) [th, w] = pendulumStep(th, w, g, 1, 1 / 1200);
  ok(Math.abs(0.5 * w * w + g * (1 - Math.cos(th)) - E0) / E0 < 1e-3, 'mayatnik 1 daqiqa energiya'); }

// 7) Darslar: tuzilish va sonli javoblar mustaqil hisob bilan
const expect: Record<string, number> = {
  'm0-1': 3, 'm0-2': (8 - 2) / (3 - 1), 'm0-3': 120 / 2,
  'm1-1': (3.1 ** 2 - 9) / 0.1, 'm1-2': 10 * 2 - 4, 'm1-3': 8 * 3, 'm1-4': Math.cos(0),
  'm2-1': 9, 'm2-2': 2 ** 3, 'm2-3': riemann((x) => x * x, 0, 2, 2, 'left').sum,
  'g1-1': Math.sin((210 * Math.PI) / 180), 'g1-2': Math.PI / 2, 'g1-3': Math.cos((300 * Math.PI) / 180), 'g1-4': Math.sqrt(1 - 0.36),
  'g2-1': 5 * Math.cos((53.13 * Math.PI) / 180), 'g2-2': len({ x: 4, y: 3 }), 'g2-3': Math.hypot(6, 8), 'g2-4': polar(20, 60).y,
  'f1-1': motionX(0, 0, 3, 4), 'f1-2': (72 * 1000) / 3600, 'f1-3': 20 / 5, 'f1-4': motionX(0, 20, -5, 4),
  'f2-1': projectile({ v0: 20, deg: 30, g }).tFlight, 'f2-2': projectile({ v0: 15, deg: 45, g }).range,
  'f2-3': projectile({ v0: 2, deg: 0, g, h0: 1.25 }).range,
  'f3-1': pendulumPeriodSmall(g, 0.25), 'f3-2': g * (3 / (2 * Math.PI)) ** 2, 'f3-3': pendulumPeriodSmall(1.62, 1),
};
const ids = new Set<string>();
for (const l of LESSONS) {
  ok(!ids.has(l.id), `takror dars ${l.id}`); ids.add(l.id);
  for (const n of l.needs ?? []) ok(LESSONS.some((x) => x.id === n), `${l.id}: yo'q dars ${n}`);
  for (const b of l.blocks) {
    if (b.k === 'predict' || b.k === 'choice') ok(b.options.includes(b.answer), `${l.id}: javob variantlarda yo'q — ${b.q}`);
    if (b.k === 'sim') ok(['slope', 'derivative', 'integral', 'unitcircle', 'vectors', 'motion', 'projectile', 'pendulum'].includes(b.id), `${l.id}: sim ${b.id}`);
    if (b.k === 'board') {
      const bd = BOARDS[b.id]; ok(!!bd, `${l.id}: doska ${b.id} yo'q`);
      if (bd) { const seen = new Set<string>(); for (const st of bd.steps) { ok(st.say.length > 10 && !/[²³√Δπθ]/.test(st.say), `doska ${b.id}: ovoz matnida belgi (o'qilmaydi): ${st.say.slice(0, 40)}`);
        for (const a of st.draw) { if (a.id) seen.add(a.id); for (const h of a.ids ?? []) ok(seen.has(h), `doska ${b.id}: yashiriladigan '${h}' hali chizilmagan`); } } }
    }
    if (b.k === 'ex') {
      ok(b.id in expect, `${b.id}: mustaqil tekshiruv yo'q`);
      if (b.id in expect) {
        ok(checkNumber(String(expect[b.id]), b.answer, b.tol ?? 0.02), `${b.id}: javob ${b.answer}, hisob ${expect[b.id]}`);
        ok(checkNumber(String(Number(expect[b.id].toFixed(2))), b.answer, b.tol ?? 0.02), `${b.id}: 2 xonali javob qabul qilinmaydi (tol juda kichik)`);
      }
    }
  }
}
ok(checkNumber('6,1', 6.1, 0.003) && !checkNumber('6.3', 6.1, 0.003) && !checkNumber('abc', 1), 'checkNumber');

// Ovoz matni: o'zbekcha so'zlar buzilmasin, oʻ/gʻ to'g'ri, yolg'iz harflar nomi bilan
ok(sayText("yaxshi xona yo'l") === 'yaxshi xona yoʻl', `sayText 1: ${sayText("yaxshi xona yo'l")}`);
ok(sayText("Δy bo'linsin x") === 'delta igrek boʻlinsin iks', `sayText 2: ${sayText("Δy bo'linsin x")}`);
ok(sayText("ma'no") === 'maʼno', 'sayText 3');

// Test savollari: har generator 40 marta — 4 ta noyob variant, to'g'ri javob ichida, son cheksiz emas
{
  const r = seeded('test');
  for (const [area, gens] of Object.entries(GENS)) for (const g of gens) for (let i = 0; i < 40; i++) {
    const x = g.make(r);
    ok(x.opts.length === 4 && new Set(x.opts).size === 4, `${area}/${g.id}: variantlar ${x.opts}`);
    ok(x.ans >= 0 && x.ans < 4, `${area}/${g.id}: javob yo'q ${x.q} ${x.opts}`);
    ok(x.opts.every((o) => !/NaN|Infinity|undefined/.test(o)), `${area}/${g.id}: ${x.opts}`);
  }
  for (let i = 0; i < 200; i++) {
    const q = makeQ('en', r, 800 + (i % 10) * 100);
    ok(q.opts.length >= 2 && q.ans >= 0 && new Set(q.opts).size === q.opts.length, `en: ${q.key} ${q.q} ${q.opts}`);
  }
  const t = dailyTest(seeded('2026-11-01'), START);
  ok(t.length === 10 && new Set(t.map((q) => q.key)).size === 10, 'kunlik test 10 noyob savol');
  ok(JSON.stringify(dailyTest(seeded('d'), START).map((q) => q.key)) === JSON.stringify(dailyTest(seeded('d'), START).map((q) => q.key)), 'kunlik test bir kunda bir xil');
}
// FR va XP
{
  const a = update(START.math, 1000, 1, 'daily');
  ok(a.r > 1000 && a.r < 1011, `FR o'sishi ${a.r}`);
  ok(update(START.math, 1000, 0, 'daily').r < 1000, 'FR tushishi');
  ok(dayXP(4) === 0 && dayXP(5) === 1 && dayXP(19) === 1 && dayXP(20) === 2 && dayXP(35) === 5, 'dayXP');
  ok(streakBonus(1) === 5 && streakBonus(3) === 10 && streakBonus(7) === 15 && streakBonus(14) === 20 && streakBonus(30) === 20 && streakBonus(2) === 0, 'streakBonus');
  ok(overall(START) === 1067 && overall({ ...START, math: { ...START.math, r: 900 } }) < 1067 && rankOf(1250).title === 'Mutaallim', `overall/rank ${overall(START)}`);
}

// Xotira: eski kalitlar yangisiga to'g'ri ko'chadi, yangilari tegilmaydi
{
  ok(legacyTarget('dojo.progress.v1') === KEYS.progress && legacyTarget('nobu.meta.v1') === KEYS.rating, 'migratsiya: asosiy omborlar');
  ok(legacyTarget('nobu.sync.config') === KEYS.server && legacyTarget('dojo.rate') === KEYS.speakRate, 'migratsiya: sozlamalar');
  ok(legacyTarget('nobu.sci.pos.m1') === KEYS.sciPos('m1') && legacyTarget('nobu.writing.fg1') === KEYS.writing('fg1'), 'migratsiya: dars joyi, yozuv');
  ok(legacyTarget('nobu.brain.chess.v1') === KEYS.chess && legacyTarget('nobu.tts.v1') === KEYS.tts, 'migratsiya: miya, ovoz');
  ok(legacyTarget(KEYS.progress) === null && legacyTarget('boshqa') === null, 'migratsiya: yangi kalitga tegmaydi');
  const all = Object.values(KEYS).map((v) => (typeof v === 'string' ? v : v('x')));
  ok(all.every((k) => k.startsWith('farobiy.')) && new Set(all).size === all.length, 'kalitlar: farobiy. va takrorsiz');
}

// v2 darslar: kasr/minus kiritish; har savol to'g'ri tuzilgan (javob variantlarda, tap nishoni doskada, drag boshida javob emas);
// shablon mashqlarda javob = chizilgan nuqtalar qiyaligi
ok(parseNum('−3/4') === -0.75 && parseNum('-0,75') === -0.75 && parseNum('1 000') === 1000 && parseNum('abc') === null && parseNum('-6/8=-0.75') === -0.75
  && parseNum('18:00') === 18 && parseNum('−10%') === -10 && parseNum('40 km/soat') === 40 && parseNum("1 000 so'm") === 1000 && parseNum('6/8-1') === null, 'parseNum');
{
  const f = feynScore('BALL: 25, 10, 0, 0\nYetishmadi...', 4);
  ok(!!f && f.total === 35 && f.items.join() === '25,10,0,0' && feynScore('BAHO: 75', 4) === null && feynScore('BALL: 24,9,1,3', 4)?.total === 35, 'feynScore');
}
for (const t of Object.values(TOPICS2)) for (const m of MODES) {
  const steps = t.modes[m]();
  steps.forEach((st, i) => { if (st.ask) { const s = standalone(steps, i); const sc = (s.draw ?? []).filter((a) => a.t === 'scene').length;
    ok(sc <= 1 && (sc === 1 || !steps.slice(0, i + 1).some((x) => (x.draw ?? []).some((a) => a.t === 'scene'))), `${t.id}/${m}/${i}: mustaqil doska`); } });
}
for (const t of Object.values(TOPICS2)) for (const m of MODES) for (let rep = 0; rep < 25; rep++) {
  const steps = [t.recap, ...t.modes[m]()];
  let ids = new Set<string>();
  steps.forEach((st, k) => {
    for (const a of st.draw ?? []) { if (a.t === 'scene') ids = new Set(); else if ('id' in a) ids.add(a.id); }
    const q = st.ask?.q, w = `${t.id}/${m}/${k}`;
    if (!q) return;
    if (q.t === 'choice') ok(q.options.includes(q.answer), `${w}: variant`);
    if (q.t === 'tap') ok(q.targets.includes(q.answer) && q.targets.every((x) => ids.has(x)), `${w}: tap nishon`);
    if (q.t === 'drag') ok(!q.ok(q.start), `${w}: drag boshida javob`);
    if (q.t === 'steps') ok(q.wrong >= 0 && q.wrong < q.lines.length, `${w}: xato qadam`);
    if (q.t === 'num') {
      ok(Number.isFinite(q.answer) && !(q.traps ?? []).some((tr) => tr.v === q.answer), `${w}: son/tuzoq`);
      const pts = (st.draw ?? []).filter((a) => a.t === 'point' && (a.id === 'A' || a.id === 'B')).map((a) => (a as { at: XY }).at);
      if (/^(Mashq|Yakuniy test 1)/.test(st.sub ?? '') && pts.length === 2) near(slope(pts[0], pts[1]), q.answer, 1e-9, `${w}: shablon qiyalik`);
    }
  });
}

// Shaxmat: baholash, aniqlik, bot kuchi, debyut bazasi
{
  ok(Math.abs(winPct(0) - 50) < 1e-9 && winPct(300) > 70 && winPct(-300) < 30, 'winPct');
  const st = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const b = { cp: 30, depth: 12, pv: ['e2e4'], best: 'e2e4' };
  ok(classify({ fenBefore: st, played: 'e2e4', before: b, after: { cp: -30, depth: 12, pv: ['e7e5'], best: 'e7e5' } }).label === 'best', 'classify best');
  ok(classify({ fenBefore: st, played: 'g2g4', before: b, after: { cp: 600, depth: 12, pv: ['d7d5'], best: 'd7d5' } }).label === 'blunder', 'classify blunder');
  ok(classify({ fenBefore: st, played: 'a2a3', before: b, after: { cp: 60, depth: 12, pv: ['e7e5'], best: 'e7e5' } }).label === 'inaccuracy', 'classify inaccuracy');
  ok(classify({ fenBefore: st, played: 'a2a3', before: { cp: 400, depth: 12, pv: ['e2e4'], best: 'e2e4' }, after: { cp: -50, depth: 12, pv: ['e7e5'], best: 'e7e5' } }).label === 'miss', 'classify miss');
  ok(gameAccuracy([0, 0]) >= 99 && gameAccuracy([30]) < 30, 'accuracy');
  ok(botParams(800).skill === 0 && botParams(2200).skill === 16 && botParams(1275).depth > botParams(800).depth, 'botParams');
  ok(rateGame(1000, 0, 1275, 1) > 1020 && rateGame(1000, 0, 1275, 0) > 990 && rateGame(1000, 0, 1275, 0) < 1000, 'rateGame: yutsa ko\'p, yutqazsa oz');
  ok(openingName('rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3')?.startsWith('Indian') || !!openingName('rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3'), 'openingName');
  ok(practiceNext('kid', []) === 'd2d4' && inPractice('kid', ['d2d4', 'g8f6']) && !inPractice('kid', ['e2e4']), 'practice KID');
  ok(practiceNext('austrian', ['e2e4']) === 'd7d6', 'practice Austrian');
  // Tahlil izohi: osilgan dona va bir yurishda mat
  ok(bestGrab('rnb1kbnr/pppp1ppp/8/4p1q1/4P3/3P4/PPP2PPP/RNBQKBNR w KQkq - 0 3')?.piece === 'farzin', 'bestGrab: farzin osilgan');
  ok(bestGrab('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2') === null, 'bestGrab: hech narsa');
  ok(mateIn1('rnbqkbnr/ppppp2p/5p2/6p1/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3') === 'Qh5#', 'mateIn1');
  // Debyut darslari: hamma variant qonuniy (yuklanishda o'giriladi), izohlar variant ichida, mos kelish va chiqish joyi
  for (const l of OPEN) for (const x of l.lines) {
    ok(x.uci.length === x.san.length, `dars ${l.id}/${x.name}`);
    for (const k of Object.keys(x.notes)) ok(Number(k) >= 1 && Number(k) <= x.uci.length, `izoh ${l.id}/${x.name} #${k}`);
  }
  const it = OPEN.find((l) => l.id === 'italian')!;
  ok(nextMoves(it, ['e2e4', 'e7e5']).join() === 'g1f3' && noteFor(it, ['e2e4']) !== null, 'italian nextMoves/noteFor');
  const gm = { color: 'w' as const, moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'b1c3'] };
  ok(matches(it, gm) && deviation(it, { ...gm, id: 'x', url: '', at: 0, result: 'win', me: 0, opp: 0, oppName: '', tc: '', base: 0, clocks: [] })?.ply === 6, 'deviation: 4.Nc3 (c3 emas)');
  ok(nextBox(undefined, true).box === 1 && nextBox({ box: 2, due: 0, done: 1 }, true).box === 3 && nextBox({ box: 4, due: 0, done: 1 }, false).box === 1, 'Leitner');
  // Farobiy gaplari: maqsad, osilgan dona, bo'laklar mavjud
  const S0 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  ok(intentOf(S0, 'e2e4', 0) === 'center' && intentOf('rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2', 'e4e5', 2) === 'knight', 'intentOf');
  ok(hanging('rnbqkbnr/pppp1ppp/8/4p1B1/4P3/8/PPPP1PPP/RN1QKBNR b KQkq - 1 2') === 'b', 'hanging bishop');
  ok(openKind('Italian Game: Giuoco Pianissimo') === 'open_italian' && openKind('Mieses Opening') === 'open_any', 'openKind');
  const sb = decide({ mode: 'review', ply: 20, mine: true, fenBefore: 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2', fenAfter: 'rnbqkb1r/pppppppp/5n2/4P3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2', u: 'e4e5', label: 'mistake', leftBook: false, opening: null, rnd: () => 0 }, freshMem());
  ok(sb?.parts.join() === 'v_mistake,r_knight,e_defence', 'decide mistake parts');
  const PJ = phrasesJ as Record<string, string[]>;
  for (const k of ['short', 'great', 'outbook', 'middle', 'endgame', 'lowtime', 'oppblunder', 'try', 'v_good', 'e_tactic', 'open_any', 'hang_q', 'r_check', 'i_check', 'i_push', 'i_trade', 'i_promote', 'r_center', 'r_castle'])
    ok((PJ[k] ?? []).length > 0, `phrase ${k}`);
  for (const k of ['center', 'knight', 'bishop', 'rook', 'queen', 'king', 'check', 'castle', 'trade', 'push', 'promote']) ok(!!PJ[`i_${k}`] && !!PJ[`r_${k}`], `intent ${k}`);
  ok(evalText(winPct(150)) === '+1.5' && evalText(50) === '+0.0' && evalText(100) === 'M', 'evalText');
}
// Sana
ok(addDays('2026-02-28', 1) === '2026-03-01' && addDays('2026-01-01', -1) === '2025-12-31', 'addDays oy/yil');
ok(lastDays(3, '2026-11-02').join() === '2026-10-31,2026-11-01,2026-11-02', 'lastDays');

// Grammar drill: javob solishtirish, sikl, holat, mistake bank, kontent
ok(enMatch("I'm not working!", ['I am not working.']) && enMatch('i dont drink coffee', ["I don't drink coffee."]), 'drill: qisqartma va tinish');
ok(enMatch("He's lost it", ['He has lost it.']) && !enMatch('I work', ['I am working.']), "drill: he's = has; noto'g'ri zamon o'tmaydi");
ok(enMatch("I can't", ['I cannot']) && enMatch("won't go", ['will not go']), "drill: can't, won't");
ok(weekday('2026-11-23') === 1 && weekday('2026-11-29') === 7 && weekOf('2026-11-22') === 0 && weekOf('2026-11-23') === 1 && weekOf('2026-11-30') === 2, 'drill: hafta kuni va hafta raqami');
ok([1, 2, 3, 4, 5, 6, 7].every((d) => dayPlan(d as 1).b1.length > 0 && dayPlan(d as 1).b2.length > 0) && DRILL.length === 25, 'drill: har kunda B1 va B2, 25 mavzu');
{
  const r = (acc: number, avgSec = 5) => ({ topic: 'x', at: Math.random(), day: '2026-11-23', acc, avgSec, limit: 25, n: 10 });
  ok(statusOf([], 'x') === 'new' && statusOf([r(60)], 'x') === 'zaif' && statusOf([r(80)], 'x') === 'orta' && statusOf([r(95)], 'x') === 'mustahkam' && statusOf([r(95, 22)], 'x') === 'orta', 'drill: holat (aniqlik + tezlik)');
  let b = addMistake([], { topic: 'x', uz: 'a', en: ['A'], wrong: 'b' });
  b = answerMistake(b, 'x', 'a', true); ok(b.length === 1 && b[0].hits === 1, 'drill: 1 marta to\'g\'ri — bankda qoladi');
  b = answerMistake(b, 'x', 'a', false); ok(b[0].hits === 0, 'drill: xato — hisob nolga');
  b = answerMistake(answerMistake(b, 'x', 'a', true), 'x', 'a', true); ok(b.length === 0, 'drill: 2 marta ketma-ket to\'g\'ri — chiqadi');
  ok(drillCount(8) === 19 && drillCount(2) === 6, 'drill: savollar soni');
}
for (const c of DRILL_C) {
  ok(DRILL.some((t) => t.id === c.id) && c.items.length >= 20 && c.items.every((i) => i.uz && i.en.length && i.en.every((e) => enMatch(e, i.en))), `drill kontent ${c.id}`);
  ok(new Set(c.items.map((i) => i.uz)).size === c.items.length, `drill kontent ${c.id}: takroriy gap yo'q`);
}

// So'z bazasi: status, navbat, kvota, yagona baza, savol
{
  const D = 86_400_000, t = 1_800_000_000_000;
  const a = vLearned(t);
  ok(a.st === 'hard' && grade(a, 'normal', t + 60_000).st === 'normal' && grade(a, 'easy', t).easySince === t, "vocab: status — foydalanuvchi tanlovi");
  const n = grade(a, 'normal', t), e = grade(n, 'easy', t + 86_400_000);
  ok(grade(e, 'easy', t + 5 * 86_400_000).easySince === e.easySince && grade(e, 'hard', t + D).easySince === undefined, 'vocab: easySince saqlanadi / tozalanadi');
  ok(decay(e, t + D + 31 * D).st === 'normal' && decay(e, t + D + 10 * D).st === 'easy', 'vocab: easy 30 kundan keyin normal');
  const states = { h: { ...a, last: t }, nn: { ...n, last: t }, ee: { ...e, last: t - 3 * D } };
  const ord = reviewOrder(states, ['h', 'nn', 'ee'], t + 5 * 3_600_000);
  ok(ord.indexOf('h') < ord.indexOf('nn') && ord.includes('ee') && reviewOrder(states, ['h', 'nn'], t + 60_000).length === 0, 'vocab: hard birinchi, kutish vaqti ishlaydi');
  const p = newPlan('word', '2026-11-22', '2026-11-24', 40, 10);
  ok(p.left === 50 && p.debt === 30 && newPlan('word', '2026-11-22', '2026-11-22', 30, 30).left === 0, 'vocab: kunlik kvota va qarz');
  ok(fromBox(0, t).st === 'hard' && fromBox(3, t).st === 'normal' && fromBox(4, t).st === 'easy', 'vocab: eski qutilar ko\'chadi');
  const ids = new Set(V_ITEMS.map((w) => `${w.kind}|${w.word.toLowerCase()}`));
  ok(ids.size === V_ITEMS.length && new Set(V_ITEMS.map((w) => w.id)).size === V_ITEMS.length, 'vocab: yagona bazada takror yo\'q');
  const fresh = pickNew(V_ITEMS, 'word', new Set(), {}, 30);
  ok(fresh.length === 30 && new Set(fresh.map((w) => w.base)).size >= 3, 'vocab: yangi so\'zlar bazalar aralash');
  ok(pickNew(V_ITEMS, 'colloc', new Set(), {}, 10).every((w) => w.kind === 'colloc') && pickNew(V_ITEMS, 'word', new Set(), { core: false, film: false, work: false, it: false }, 5).length === 0, 'vocab: collocation alohida, bazani o\'chirish');
  const q = makeQuestion(fresh[0], () => 0.9);
  ok(q.type === 'meaning' && q.prompt === fresh[0].translation, 'vocab: savol — ma\'no (variantsiz)');
}

{
  const miss = [...DRILL.map((t) => t.id), ...Object.values(DAY_EXTRA).flatMap((d) => [d.speak, d.pron, d.skill]), 'vocab'].filter((id) => !guideOf(id));
  ok(!miss.length, `guide: har mavzu va kun bandi uchun qo'llanma bor (${miss.join(', ')})`);
  const g = guideOf('pres-simple-cont')!;
  ok(visibleSections(g, 1).length < g.sections.length && visibleSections(g, 0).length === g.sections.length, 'guide: daraja filtri');
  const sp = spans('a **b** ~~c~~ *d*');
  ok(sp.length === 6 && !!sp[1].b && !!sp[3].s && !!sp[5].i, 'guide: inline qalin/o\'chirilgan/kursiv');
}
{
  // Ilova ichidagi kitob (matnni server bo'ladi — farobiy_books.py; bu yerda holat hisoblari)
  const p = (w: number) => ({ blocks: [{ k: 'p' as const, t: 'x' }], words: w });
  const t: EText = { id: 'x', fetched: 0, chapters: [{ id: 'a', title: 'Be Patient', parts: [p(450), p(300)] }, { id: 'b', title: 'B', parts: [p(500)] }] };
  const st = { ...freshState(), done: { '0.0': 1, '1.0': 2 } };
  ok(Math.abs(doneShare(t, st) - 2 / 3) < 1e-9, 'ebook: o\'qilgan ulush');
  ok(posLabel(t, { c: 0, p: 1 }) === '1-bob (Be Patient) · 2/2', 'ebook: joy yozuvi');
  ok(readMinutes(450) === 3 && readMinutes(10) === 1, 'ebook: o\'qish vaqti');
  const gl = toGloss([['Earns', 'earn', 'v', '/ɜːn/', 'ishlab topmoq'], ['wealth', 'wealth', 'noun', '/welθ/', 'boylik'], ['earns', 'earn', 'v', '', ''],
    ["owner's", 'owner', 'n', '/ˈəʊ.nə/', 'ega'], ['bad'], ['quickly', 'quickly', 'z', '', ''], ['very', 'very', 'r', '/ˈveri/', 'juda'], 'x']);
  ok(gl.length === 4 && gl[3].pos === 'r' && gl[0].w === 'earns' && gl[0].l === 'earn' && gl[1].pos === 'n' && gl[2].w === 'owner', `gloss: server javobi tekshiriladi ${gl.map((g) => g.w)}`);
  ok(toGloss(null).length === 0 && toGloss({}).length === 0, 'gloss: buzuq javob yiqitmaydi');
  const toks = tokenize('Wealth grows. It earns while you sleep!', new Map(gl.map((g) => [g.w, g])));
  ok(toks.length === 2 && toks.map((x) => x.map((t) => t.t).join('')).join('') === 'Wealth grows. It earns while you sleep!', 'gloss: gaplarga bo\'lishda matn yo\'qolmaydi');
  ok(toks[0][0].g?.l === 'wealth' && toks[1].find((t) => t.t === 'earns')?.g?.l === 'earn' && !toks[1].find((t) => t.t === 'while')?.g, 'gloss: so\'zga kartochka biriktiriladi');
  ok(norm('Owner’s') === 'owner', 'gloss: egalik va tutuq belgisi');
  ok(localOnly('farobiy.ebook.text.naval') && !localOnly('farobiy.ebook.v1'), 'ebook: matn keshi zaxiraga kirmaydi, holat kiradi');
}
if (fails) { console.error(`\n${fails} ta xato`); process.exit(1); }
{
  ok(autoRank('shogird', 1405) === 'mudarris' && autoRank('mudarris', 1380) === 'mudarris' && autoRank('mudarris', 1340) === 'mutaallim' && autoRank('shogird', 1000) === 'shogird', 'autoRank: ko\'tarilish va 50 ballik zaxira');
}
console.log(`OK — ${LESSONS.length} dars, ${Object.keys(expect).length} mashq; fizika, savollar, FR, xotira, sana testlari o'tdi`);

// ---- hayot nazorati
import { EMPTY_LIFE, byArea, hasLife, minutesOn, verdict, weekOf as lifeWeek } from '../src/features/life/model';
{
  const l = EMPTY_LIFE();
  const sport = l.acts.find((a) => a.title === 'Sport')!, ish = l.acts.find((a) => a.title === 'Ish')!;
  l.logs.push({ id: '1', act: sport.id, day: '2026-12-16', min: 30, at: 0 }, { id: '2', act: ish.id, day: '2026-12-16', min: 120, at: 0 });
  const m = minutesOn(l, '2026-12-16', 20);
  const a = byArea(l, m);
  if (a.sog !== 30 || a.ish !== 120 || a.osi !== 20) throw new Error('life: byArea ' + JSON.stringify(a));
  if (lifeWeek('2026-12-16') !== '2026-12-14' || lifeWeek('2026-12-20') !== '2026-12-14') throw new Error('life: weekOf');
  if (verdict({ imp: true, use: false }) !== 'usul' || verdict({ imp: false, use: false }) !== 'tashla') throw new Error('life: verdict');
  if (hasLife(l, [{ id: 'a', title: 'Ish', act: ish.id, done: false }])) throw new Error('life: hasLife');
  if (!hasLife(l, [{ id: 'b', title: 'Hujjat', done: false }])) throw new Error('life: hasLife bir martalik');
}

// ---- health
import { cyr2lat, nextKey, parseKey, sleepMin } from '../src/features/health/model';
{
  const eq = (a: unknown, b: unknown, m: string) => { if (a !== b) throw new Error(`health: ${m}: ${a} ≠ ${b}`); };
  eq(cyr2lat('Айт: «У Аллоҳ ягонадир.'), 'Ayt: «U Alloh yagonadir.', 'cyr2lat 1');
  eq(cyr2lat('Ўзбек тили ва ғайрат, қалб, ер, келди'), 'Oʻzbek tili va gʻayrat, qalb, yer, keldi', 'cyr2lat 2');
  eq(nextKey('1:7'), '2:1', 'nextKey'); eq(nextKey('114:6'), '1:1', 'nextKey oxiri'); eq(nextKey('2:1', -1), '1:7', 'nextKey orqa');
  eq(parseKey('2:287'), null, 'parseKey chegara'); eq(parseKey(' 2 : 255')?.join(':'), '2:255', 'parseKey');
  eq(sleepMin({ bed: '23:30', wake: '06:30' }), 420, 'sleepMin');
}

// ---- mental
import { link as mLink, lowStreak } from '../src/features/health/mental';
{
  const days: Record<string, { mood: number }> = {};
  ['01', '02', '03', '04', '05', '06'].forEach((d, i) => { days[`2026-12-${d}`] = { mood: i < 3 ? 4 : 2 }; });
  const r = mLink(days, 'x', (d) => d <= '2026-12-03');
  if (!r || r.yes !== 4 || r.no !== 2) throw new Error('mental: link');
  if (mLink(days, 'y', (d) => d === '2026-12-01')) throw new Error('mental: link kam kun');
  const low: Record<string, { mood: number }> = {};
  for (let i = 1; i <= 10; i++) low[`2026-12-${String(i).padStart(2, '0')}`] = { mood: 2 };
  if (!lowStreak(low, '2026-12-10') || lowStreak(days, '2026-12-10')) throw new Error('mental: lowStreak');
}
