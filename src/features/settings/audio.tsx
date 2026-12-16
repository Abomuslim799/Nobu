/** audio.tsx — Ingliz tili ovozlari: tezlik va telefonga saqlash (Sozlamalardan ko'chirildi). */
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { C } from '@/core/theme';
import { Bar, Button, T } from '@/core/ui/kit';
import { SCOPES, clearAudio, compare, syncAudio, usage, type Scope, type SyncState } from '@/features/english/audioCache';
import { RATES, useRate } from '@/features/english/speak';

/** 🔊 Ovoz: tezlik + ovozlarni telefonga saqlash (bazani server bilan solishtirib yangilash). */
export function AudioBox() {
  const [rate, setRate] = useRate();
  const [scope, setScope] = useState<Scope>('examples');
  const [info, setInfo] = useState<{ missing: number; changed: number; total: number; online: boolean } | null>(null);
  const [st, setSt] = useState<SyncState | null>(null);
  const [disk, setDisk] = useState(() => usage());
  const stop = useRef(false);

  useEffect(() => {
    let alive = true;
    compare(scope).then((c) => { if (alive) setInfo({ missing: c.missing.length, changed: c.changed.length, total: c.need.length, online: c.online }); });
    return () => { alive = false; };
  }, [scope, st?.running]);

  const run = async () => {
    stop.current = false;
    const r = await syncAudio(scope, setSt, () => stop.current);
    setDisk(usage());
    Alert.alert(r.failed ? 'Qisman yangilandi' : 'Baza yangilandi ✓',
      r.failed ? `${r.done - r.failed} ta yuklandi, ${r.failed} ta yuklanmadi — internetni tekshirib, qayta bosing.` : `${r.done} ta fayl yuklandi.`);
  };

  const sel = SCOPES.find((x) => x.id === scope)!;
  const todo = info ? info.missing + info.changed : 0;
  const running = !!st?.running;

  return (
    <View style={{ gap: 10 }}>
      <T dim size={13}>Tezlik</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {RATES.map((r) => (
          <View key={r} style={{ flex: 1 }}>
            <Button kind={rate === r ? 'primary' : 'ghost'} label={`${r}×`} onPress={() => setRate(r)} />
          </View>
        ))}
      </View>

      <T dim size={13}>Telefonga saqlash — ovoz internetsiz, darhol chalinadi</T>
      {SCOPES.map((x) => (
        <Pressable key={x.id} disabled={running} onPress={() => setScope(x.id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: scope === x.id ? C.green : C.cardBorder }}>
          <T size={16}>{scope === x.id ? '●' : '○'}</T>
          <View style={{ flex: 1 }}>
            <T bold size={15}>{x.label}</T>
            <T dim size={12}>{x.sub}</T>
          </View>
        </Pressable>
      ))}

      {info ? (
        <T size={13}>
          {info.total - info.missing}/{info.total} telefonda
          {todo ? ` · ${info.missing} ta yetishmaydi${info.changed ? `, ${info.changed} ta eskirgan` : ''} (~${Math.ceil((todo * sel.avgKB) / 1024)} MB)` : ' · ✅ hammasi bor'}
          {!info.online ? ' · server bilan aloqa yo\'q' : ''}
        </T>
      ) : <T dim size={13}>Solishtirilmoqda…</T>}

      {running && st && (
        <View style={{ gap: 6 }}>
          <Bar value={st.todo ? st.done / st.todo : 1} />
          <T dim size={12}>{st.done}/{st.todo} yuklandi{st.failed ? ` · ${st.failed} xato` : ''}</T>
          <Button kind="ghost" label="To'xtatish" onPress={() => { stop.current = true; }} />
        </View>
      )}
      {!running && <Button label={todo ? `🔄 Bazani yangilash (${todo} ta)` : '🔄 Qayta tekshirish'} disabled={!info}
        onPress={todo ? run : () => setSt(null)} />}

      <T dim size={12}>Telefonda: {disk.count} ta fayl, {disk.mb.toFixed(1)} MB. Wi-Fi'da yangilash tavsiya etiladi.</T>
      {disk.count > 0 && !running && (
        <Button kind="ghost" label="Ovozlarni telefondan o'chirish" onPress={() => Alert.alert("O'chirish", 'Saqlangan ovozlar o\'chiriladi (keyin qayta yuklash mumkin).', [
          { text: 'Bekor', style: 'cancel' },
          { text: "O'chirish", style: 'destructive', onPress: () => { clearAudio().then(() => { setDisk(usage()); setSt(null); }); } },
        ])} />
      )}
    </View>
  );
}
