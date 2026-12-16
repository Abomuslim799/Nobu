/** breath.tsx — nafas mashqi: 4 s olish · 4 s ushlash · 6 s chiqarish; doira kengayib-qisqaradi, bosqichda titraydi. */
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { C } from '@/core/theme';
import { L } from '@/features/life/parts';

const PH = [{ t: 'Nafas oling', s: 4, to: 1 }, { t: 'Ushlab turing', s: 4, to: 1 }, { t: 'Sekin chiqaring', s: 6, to: 0.55 }];

export function Breath({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (sec: number) => void }) {
  const [len, setLen] = useState<number | null>(null);
  const [ph, setPh] = useState(0);
  const [left, setLeft] = useState(0);
  const k = useSharedValue(0.55);
  const t0 = useRef(0);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));

  useEffect(() => {
    if (!len) return;
    t0.current = Date.now();
    let i = 0, alive = true, timer: ReturnType<typeof setTimeout>;
    const run = () => {
      if (!alive) return;
      const el = (Date.now() - t0.current) / 1000;
      if (el >= len && i % 3 === 0) { onDone(Math.round(el)); setLen(null); return; }
      const p = PH[i % 3];
      setPh(i % 3);
      Haptics.selectionAsync().catch(() => {});
      k.value = withTiming(p.to, { duration: p.s * 1000, easing: Easing.inOut(Easing.sin) });
      i++;
      timer = setTimeout(run, p.s * 1000);
    };
    run();
    const c = setInterval(() => setLeft(Math.max(0, Math.ceil(len - (Date.now() - t0.current) / 1000))), 500);
    return () => { alive = false; clearTimeout(timer); clearInterval(c); k.value = 0.55; };
  }, [len]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal visible={open} animationType="fade" onRequestClose={() => { setLen(null); onClose(); }}>
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 40, padding: 24 }}>
        <View style={{ width: 260, height: 260, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: C.goldSoft, borderWidth: 2, borderColor: C.gold }, st]} />
          <Text style={{ color: C.text, fontSize: 22, fontWeight: '700' }}>{len ? PH[ph].t : 'Nafas mashqi'}</Text>
          {len ? <Text style={L.dim}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</Text> : null}
        </View>
        {!len ? (
          <View style={{ width: '100%', gap: 10 }}>
            <Text style={[L.dim, { textAlign: 'center' }]}>4 soniya olish · 4 ushlash · 6 chiqarish. Telefon har bosqichda titraydi — ko'zni yumsangiz ham bo'ladi.</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[1, 2, 5].map((m) => (
                <Pressable key={m} onPress={() => setLen(m * 60)} style={[L.seg, { borderColor: C.gold }]}><Text style={[L.segT, { color: C.gold }]}>{m} daqiqa</Text></Pressable>
              ))}
            </View>
          </View>
        ) : null}
        <Pressable onPress={() => { setLen(null); onClose(); }} style={{ padding: 12 }}><Text style={L.dim}>{len ? "To'xtatish" : 'Yopish'}</Text></Pressable>
      </View>
    </Modal>
  );
}
