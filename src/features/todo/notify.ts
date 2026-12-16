/**
 * notify.ts — vazifa eslatmalari (telefonning mahalliy bildirishnomalari; internet kerak emas).
 * Brauzerda — jim (hech narsa qilmaydi).
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { fireAt, type Todo } from '@/features/todo/model';

const OK = Platform.OS !== 'web';
let asked: Promise<boolean> | null = null;

if (OK) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function allowed() {
  if (!OK) return false;
  asked ??= Notifications.getPermissionsAsync()
    .then((p) => (p.granted ? p : Notifications.requestPermissionsAsync()))
    .then((p) => p.granted)
    .catch(() => false);
  return asked;
}

/** Vazifa uchun eslatmani (qayta) qo'yadi — eskisini bekor qiladi. Yangi notif id qaytaradi. */
export async function schedule(t: Todo): Promise<string | undefined> {
  await cancel(t.notif);
  const at = fireAt(t);
  if (!at || !(await allowed())) return undefined;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title: t.title, body: t.remind ? `${t.time} — ${t.remind} daqiqadan keyin` : `${t.time} — vaqti bo'ldi`, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at) },
    });
  } catch {
    return undefined;
  }
}

export async function cancel(id?: string) {
  if (!OK || !id) return;
  try { await Notifications.cancelScheduledNotificationAsync(id); } catch { /* allaqachon o'tgan */ }
}
