/**
 * translate.ts — PDF tarjimon (Kutubxona → Tarjima): server bilan aloqa.
 *   PDF yuklash (diskdan oqim bilan, hajm cheklanmaydi) → server navbatda tarjima qiladi (daily-tracking-/farobiy_pdf.py)
 *   → tayyor PDF yuklab olinadi yoki kitob ilova o'quvchisiga qo'shiladi (ebook id: "tr-<ish>").
 *   O'quvchida har xatboshi: tarjima (t) + asli (o) + server raqami (s) + shubhali belgisi (f).
 */

import { File, Paths, UploadType } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { api, getConfig } from '@/core/server';
import { saveText, type EBlock, type EChapter, type EText } from '@/features/library/ebook';

export const P = '/pdf';
export const LANG_NAMES: Record<string, string> = {
  uz: "O'zbekcha", en: 'English', ru: 'Русский', tr: 'Türkçe', kk: 'Қазақша', ky: 'Кыргызча', tg: 'Тоҷикӣ',
  az: 'Azərbaycan', de: 'Deutsch', fr: 'Français', es: 'Español', it: 'Italiano', pt: 'Português', pl: 'Polski',
};
export const STAGES = ["O'qish", 'Atamalar', 'Tarjima', 'Imlo', 'PDF'] as const;

export interface Job {
  id: string; title: string; name: string; lang: string; status: 'queued' | 'running' | 'paused' | 'error' | 'done' | 'rebuild' | 'building';
  stage?: string; done?: number; total?: number; pages?: number | null; bytes?: number; created: number; updated?: number;
  error?: string | null; pause_until?: number; fixes?: number; dirty?: boolean; out_pages?: number;
  stats?: { segments: number; words: number; flags: Record<string, number>; unknown_per_1000: number | null };
  glossary?: Term[] | null; has_file?: boolean;
  note?: string | null; wait_until?: number | null; now?: number; busy?: boolean;
  heads?: Mode; terms?: Mode;
}
/** Sarlavha/atama ko'rinishi: tr — tarjima, orig — asli, both — ikkalasi */
export type Mode = 'tr' | 'orig' | 'both';
export const HEAD_MODES: [Mode, string][] = [['tr', 'Tarjima'], ['orig', 'Asli'], ['both', 'Ikkalasi']];
export const TERM_MODES: [Mode, string][] = [['tr', 'Tarjima'], ['orig', 'Asli'], ['both', 'Tarjima (asli)']];
export const setOptions = (id: string, o: { heads?: Mode; terms?: Mode }) => api<Job>(`${P}/job/${id}/options`, o);

export interface Term { src: string; tr: string; note?: string }
export interface Seg { i: number; page: number; kind: 'h' | 'p' | 'li' | 'img'; src: string; tr: string | null; fix: string | null; flag: string | null; unknown: string[] }
export interface EvalResult {
  date: string; model: string; sentences: number; chrf: number; errors_per_100: number; major_per_100: number;
  clean_sentences_pct: number; by_category: Record<string, number>; unknown_per_1000_words: number;
  unknown_per_1000_words_reference: number; prompt_v?: number; review?: boolean;
  prev?: { date: string; prompt_v?: number; chrf: number; errors_per_100: number; major_per_100: number; clean_sentences_pct: number };
  worst?: { en: string; ref: string; mt: string; chrf: number; errors: { cat: string; sev: string; span?: string; fix?: string }[] }[];
}

/** Jarayon holati so'z bilan: nima bo'lyapti, nima kutilyapti, qotib qolganmi. now — server vaqti (soniya). */
export function health(j: Job, now?: number): { text: string; tone: 'ok' | 'wait' | 'bad'; stuck: boolean } {
  const t = now ?? j.now ?? Date.now() / 1000;
  const ago = j.updated ? Math.max(0, t - j.updated) : 0;
  const hhmm = (sec: number) => new Date(sec * 1000).toLocaleTimeString('uz', { hour: '2-digit', minute: '2-digit' });
  if (j.status === 'paused') {
    return { text: `Gemini kunlik limiti tugadi. ${j.pause_until ? `${hhmm(j.pause_until)} da` : 'Keyinroq'} o'zi davom etadi — hech narsa qilish shart emas.`, tone: 'wait', stuck: false };
  }
  if (j.status === 'error') return { text: `Xato: ${j.error ?? 'nomaʼlum'}`, tone: 'bad', stuck: false };
  if (j.status === 'queued') return { text: j.note ?? "Navbatda — oldingi ish tugashini kutyapti", tone: 'wait', stuck: false };
  if (j.status === 'running' && ago > 15 * 60) {
    return { text: `${Math.round(ago / 60)} daqiqadan beri o'zgarish yo'q — jarayon qotib qolgan bo'lishi mumkin. 30 daqiqada server o'zi qayta boshlaydi yoki hozir "Qayta boshlash" ni bosing.`, tone: 'bad', stuck: true };
  }
  if (j.note) {
    const left = j.wait_until ? Math.max(0, Math.round(j.wait_until - t)) : 0;
    return { text: `${j.note}${left ? ` · ${left} s` : ''}`, tone: 'wait', stuck: false };
  }
  const agoTxt = ago < 60 ? 'hozirgina' : `${Math.round(ago / 60)} daqiqa oldin`;
  return { text: `Ishlayapti · oxirgi qadam ${agoTxt}`, tone: 'ok', stuck: false };
}

/** Bosqich raqami (0..5) — ekrandagi qadamlar uchun. */
export function stageIndex(j: Job) {
  if (j.status === 'done') return 5;
  return ({ queued: 0, read: 0, ocr: 0, glossary: 1, translate: 2, spell: 3, build: 4 } as Record<string, number>)[j.stage ?? ''] ?? 0;
}
export function percent(j: Job) {
  if (j.status === 'done') return 100;
  const st = stageIndex(j);
  const inner = j.total ? Math.min(1, (j.done ?? 0) / j.total) : 0;
  // og'irlik: o'qish 10%, atamalar 3%, tarjima 80%, imlo 4%, PDF 3%
  const w = [10, 3, 80, 4, 3];
  const before = w.slice(0, st).reduce((a, b) => a + b, 0);
  return Math.round(before + (w[st] ?? 0) * inner);
}
export const ERR_NAMES: Record<string, string> = {
  empty: "tarjima bo'sh", untranslated: 'tarjima qilinmagan joy bor', numbers: 'raqamlar mos emas',
  length: "uzunlik shubhali (tushib qolgan bo'lishi mumkin)", count: 'bo\'lak soni mos kelmadi',
};

export const listJobs = () => api<{ jobs: Job[]; busy: string | null; langs: string[]; now?: number }>(`${P}/jobs`);
export const getJob = (id: string) => api<Job>(`${P}/job/${id}`);
export const resumeJob = (id: string) => api<Job>(`${P}/job/${id}/resume`, {});
export const rebuildJob = (id: string) => api<Job>(`${P}/job/${id}/rebuild`, {});
export const saveGlossary = (id: string, terms: Term[]) => api<{ ok: boolean }>(`${P}/job/${id}/glossary`, { terms });
export const saveFix = (id: string, i: number, fix: string) => api<{ ok: boolean; fixes: number }>(`${P}/job/${id}/seg/${i}`, { fix });
export const getEval = () => api<{ status: string; stage?: string; done?: number; total?: number; error?: string; result: EvalResult | null }>(`${P}/eval`);
export const startEval = () => api<{ status: string }>(`${P}/eval`, {});

async function base() {
  const c = await getConfig();
  if (!c) throw new Error("Server ulanmagan: Nobu → 🔗 Server bo'limini to'ldiring");
  return { url: c.url.trim().replace(/\/+$/, ''), auth: { Authorization: `Bearer ${c.token.trim()}` } };
}

export async function deleteJob(id: string) {
  const b = await base();
  const r = await fetch(`${b.url}/api/farobiy${P}/job/${id}`, { method: 'DELETE', headers: b.auth });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
}

/** PDF'ni diskdan oqim bilan yuklash (RAM'ga o'qilmaydi). onProgress: 0..1 */
export async function uploadPdf(uri: string, name: string, lang: string, opts: { heads: Mode; terms: Mode }, onProgress?: (p: number) => void): Promise<Job> {
  const b = await base();
  const q = `name=${encodeURIComponent(name)}&lang=${lang}&heads=${opts.heads}&terms=${opts.terms}`;
  const res = await new File(uri).upload(`${b.url}/api/farobiy${P}/upload?${q}`, {
    httpMethod: 'POST', uploadType: UploadType.BINARY_CONTENT, mimeType: 'application/pdf', headers: b.auth,
    sessionType: 'background', onProgress: (d) => onProgress?.(d.totalBytes ? d.bytesSent / d.totalBytes : 0),
  });
  let data: Job & { error?: string };
  try { data = JSON.parse(res.body); } catch { throw new Error(`Server javobi noto'g'ri (HTTP ${res.status})`); }
  if (res.status !== 200) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

/** Tayyor PDF'ni telefonga yuklab olish (keshga). */
export async function downloadPdf(j: Job): Promise<File> {
  const b = await base();
  const safe = (j.title || 'tarjima').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 60).trim() || 'tarjima';
  const dest = new File(Paths.cache, `${safe} (${j.lang}).pdf`);
  if (dest.exists) dest.delete();
  return File.downloadFileAsync(`${b.url}/api/farobiy${P}/job/${j.id}/file`, dest, { headers: b.auth });
}
/** Ko'rish (iOS QuickLook), bo'lmasa — ulashish oynasi (Fayllarga saqlash, Telegram va h.k.). */
export async function openPdf(f: File) {
  try {
    if (await File.canPreview(f)) return await File.preview(f);
  } catch { /* ulashishga o'tamiz */ }
  await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
export const sharePdf = (f: File) => Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });

// ── Ilova o'quvchisi uchun matn ──────────────────────────────────────────────
export const ebookIdOf = (job: string) => `tr-${job}`;
export const jobOfEbook = (ebook?: string) => (ebook?.startsWith('tr-') ? ebook.slice(3) : null);

export async function fetchSegs(job: string): Promise<Seg[]> {
  const out: Seg[] = [];
  for (let from = 0; ; from += 500) {
    const r = await api<{ segs: Seg[]; total: number }>(`${P}/job/${job}/segs?from=${from}&n=500`, undefined, { timeoutMs: 60_000 });
    out.push(...r.segs);
    if (out.length >= r.total || !r.segs.length) break;
  }
  return out;
}

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** Xatboshilardan kitob: har sarlavha — yangi bob, bob ~450 so'zli qismlarga bo'linadi. */
export function toText(job: Job, segs: Seg[]): EText {
  const chapters: EChapter[] = [];
  let part: EBlock[] = [], pw = 0;
  const cur = () => chapters[chapters.length - 1] as EChapter | undefined;
  const flush = () => { const ch = cur(); if (ch && part.length) { ch.parts.push({ blocks: part, words: pw }); part = []; pw = 0; } };
  const newCh = (title: string) => { flush(); chapters.push({ id: `c${chapters.length}`, title, parts: [] }); };
  for (const s of segs) {
    if (s.kind === 'img') continue;
    const t = (s.fix ?? s.tr ?? s.src).trim();
    if (!t) continue;
    const ch = cur();
    const empty = !!ch && ch.parts.length === 0 && part.length === 0;
    // Sarlavha — yangi bob (bob hali bo'sh bo'lsa, ketma-ket sarlavhalar bitta bobda qoladi)
    const heads = job.heads ?? 'tr';
    const head = heads === 'orig' ? s.src : heads === 'both' && s.src.trim() !== t ? `${t} · ${s.src}` : t;
    if (s.kind === 'h' && t.length < 140 && !empty) { newCh(head); continue; }
    if (!cur()) newCh(job.title);
    if (pw > 450 && s.kind !== 'li') flush();
    part.push({ k: s.kind === 'li' ? 'li' : s.kind === 'h' ? 'h' : 'p', t: s.kind === 'h' ? head : t, o: s.src, s: s.i, f: s.flag ?? undefined, x: s.fix ? 1 : undefined });
    pw += words(t);
  }
  flush();
  return {
    id: ebookIdOf(job.id), chapters: chapters.filter((c) => c.parts.length), fetched: Date.now(),
    title: job.title, author: `${LANG_NAMES[job.lang] ?? job.lang} tarjimasi`,
  };
}

/** Tarjimani telefonga yuklab, o'quvchi uchun saqlash. */
export async function downloadTranslation(job: Job): Promise<EText> {
  const t = toText(job, await fetchSegs(job.id));
  if (!t.chapters.length) throw new Error("Kitobda o'qiladigan matn topilmadi");
  await saveText(t);
  return t;
}
