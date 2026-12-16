/**
 * store.ts — vazifalar telefonda (KEYS.todo). Har o'zgarishda eslatma qayta rejalashtiriladi.
 *   Kunlik reja nusxalari bugun va ertaga uchun ochilganda yaratiladi.
 *   Birinchi ochilishda eski kundalik saytidan hamma narsa olinadi (importKundalik).
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { dayKey } from '@/core/date';
import { api } from '@/core/server';
import { KEYS, readJSON, writeJSON } from '@/core/storage';
import {
  EMPTY, addDays, ensureRoutines, routinesFromPlan, uid, type ListId, type Routine, type Todo, type TodoData,
} from '@/features/todo/model';
import { cancel, schedule } from '@/features/todo/notify';

export async function loadTodos(): Promise<TodoData> {
  return { ...EMPTY, ...(await readJSON<Partial<TodoData>>(KEYS.todo, EMPTY)) };
}

/** Bosh sahifa uchun: bugungi holat (o'qish arzon — bitta kalit). */
export async function todaySummary() {
  const d = ensureRoutines(await loadTodos(), [dayKey()]);
  const t = d.todos.filter((x) => x.day === dayKey());
  return { done: t.filter((x) => x.done).length, total: t.length, next: t.filter((x) => !x.done && x.time).sort((a, b) => (a.time! < b.time! ? -1 : 1))[0] };
}

export interface KundalikDump { plan: { weekday: number; kind: string; title: string; target: number }[]; tasks: unknown[]; sport: unknown[]; [k: string]: unknown }

export function useTodos() {
  const [d, setD] = useState<TodoData | null>(null);
  const ref = useRef<TodoData | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const put = useCallback((next: TodoData) => {
    ref.current = next;
    setD(next);
    writeJSON(KEYS.todo, next);
  }, []);

  useEffect(() => {
    loadTodos().then((x) => {
      const today = dayKey(), old = addDays(today, -60);
      const todos = x.todos.filter((t) => !(t.done && t.day && t.day < old));   // 2 oydan eski bajarilganlar — kundalik arxivida
      put(ensureRoutines({ ...x, todos }, [today, addDays(today, 1)]));
    });
  }, [put]);

  // Bir martalik: kundalik saytidan hammasini olish (arxivga to'liq, haftalik reja → kunlik reja)
  useEffect(() => {
    if (!d || d.imported) return;
    let off = false;
    api<KundalikDump>('/api/kundalik/export', undefined, { timeoutMs: 30_000 })
      .then(async (dump) => {
        if (off || !ref.current) return;
        await writeJSON(KEYS.kundalik, dump);
        const have = new Set(ref.current.routines.map((r) => r.title));
        const add = routinesFromPlan(dump.plan ?? []).filter((r) => !have.has(r.title));
        const today = dayKey();
        put(ensureRoutines({ ...ref.current, routines: [...ref.current.routines, ...add], imported: today }, [today, addDays(today, 1)]));
        setNote(`Kundalikdan olindi: ${add.length} ta kunlik reja, ${(dump.tasks ?? []).length} ta eski vazifa, ${(dump.sport ?? []).length} ta sport yozuvi (arxivda).`);
      })
      .catch(() => { /* server ulanmagan — keyingi ochilishda yana urinadi */ });
    return () => { off = true; };
  }, [d, put]);

  const update = useCallback(async (t: Todo) => {
    const cur = ref.current;
    if (!cur) return;
    const notif = await schedule(t);
    const next = { ...t, notif };
    const exists = cur.todos.some((x) => x.id === t.id);
    put({ ...ref.current!, todos: exists ? ref.current!.todos.map((x) => (x.id === t.id ? next : x)) : [...ref.current!.todos, next] });
  }, [put]);

  const add = useCallback((title: string, day: string | null, time?: string, list: ListId = 'shaxsiy') => {
    if (!title.trim()) return;
    update({ id: uid(), title: title.trim(), day, time, remind: time ? 15 : null, list, done: false, created: Date.now() });
  }, [update]);

  const toggle = useCallback((id: string) => {
    const t = ref.current?.todos.find((x) => x.id === id);
    if (t) update({ ...t, done: !t.done, doneAt: t.done ? undefined : Date.now() });
  }, [update]);

  const remove = useCallback((id: string) => {
    const cur = ref.current;
    const t = cur?.todos.find((x) => x.id === id);
    if (!cur || !t) return;
    cancel(t.notif);
    put({ ...cur, todos: cur.todos.filter((x) => x.id !== id), skipped: t.routine ? [...(cur.skipped ?? []).slice(-300), id] : cur.skipped });
  }, [put]);

  /** Kunlik reja: yaratish/o'zgartirish. Kelajakdagi bajarilmagan nusxalar yangilanadi. */
  const saveRoutine = useCallback((r: Routine) => {
    const cur = ref.current;
    if (!cur) return;
    const today = dayKey();
    const routines = cur.routines.some((x) => x.id === r.id) ? cur.routines.map((x) => (x.id === r.id ? r : x)) : [...cur.routines, r];
    const keep = cur.todos.filter((x) => !(x.routine === r.id && !x.done && (x.day ?? '') >= today));
    cur.todos.filter((x) => !keep.includes(x)).forEach((x) => cancel(x.notif));
    const next = ensureRoutines({ ...cur, routines, todos: keep }, [today, addDays(today, 1)]);
    put(next);
    next.todos.filter((x) => x.routine === r.id && !x.done).forEach((x) => update(x));
  }, [put, update]);

  const removeRoutine = useCallback((id: string) => {
    const cur = ref.current;
    if (!cur) return;
    const today = dayKey();
    cur.todos.filter((x) => x.routine === id && !x.done).forEach((x) => cancel(x.notif));
    put({ ...cur, routines: cur.routines.filter((r) => r.id !== id), todos: cur.todos.filter((x) => !(x.routine === id && !x.done && (x.day ?? '') >= today)) });
  }, [put]);

  return { d, note, add, update, toggle, remove, saveRoutine, removeRoutine };
}
