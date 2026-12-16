/** kv.ts — bitta kalitli umumiy holat: hamma ekranlar bir nusxani ko'radi, har o'zgarish saqlanadi. */
import { useEffect, useState } from 'react';

import { readJSON, writeJSON } from '@/core/storage';

export function makeStore<T>(key: string, empty: () => T, migrate: (x: T) => T = (x) => x) {
  let state: T | null = null;
  let loading: Promise<T> | null = null;
  const subs = new Set<(v: T) => void>();
  const load = () => (loading ??= readJSON<Partial<T> | null>(key, null).then((x) => { state = migrate({ ...empty(), ...(x ?? {}) } as T); return state; }));
  const set = (f: (v: T) => T) => {
    const go = (cur: T) => { state = f(cur); writeJSON(key, state); subs.forEach((s) => s(state!)); };
    if (state) go(state); else load().then(go);
  };
  function useStore() {
    const [v, setV] = useState<T | null>(state);
    useEffect(() => { subs.add(setV); if (!state) load().then(setV); return () => { subs.delete(setV); }; }, []);
    return v;
  }
  return { set, useStore, load, get: () => state };
}
