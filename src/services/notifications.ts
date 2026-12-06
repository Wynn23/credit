import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppSettings, EnrichedCredit } from '../types/models';
import { formatRupiah, parseLocalDate } from '../utils/format';

const CHANNEL_ID = 'credit_due_reminders';

function hashToPositiveInt(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash % 2_000_000_000) + 1;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return true;
  }
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return true;
    const req = await LocalNotifications.requestPermissions();
    return req.display === 'granted';
  } catch {
    return false;
  }
}

export async function syncLocalDueNotifications(
  credits: EnrichedCredit[],
  settings: AppSettings,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    if (!settings.notificationsEnabled) {
      return;
    }

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      return;
    }

    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Pengingat Jatuh Tempo Kredit',
      description: 'Notifikasi jatuh tempo dan keterlambatan cicilan pelanggan',
      importance: 4,
      visibility: 1,
    });

    const now = new Date();
    const toSchedule: Parameters<typeof LocalNotifications.schedule>[0]['notifications'] = [];

    for (const credit of credits) {
      if (credit.status === 'paid' || !credit.nextDueDate) continue;

      const nextInst = credit.installments.find((i) => i.remainingAmount > 0);
      const amtDue =
        credit.paymentType === 'fixed' && nextInst
          ? nextInst.remainingAmount
          : credit.remainingDebt;

      const dueDate = parseLocalDate(credit.nextDueDate);

      // Schedule H-N reminder before due date
      if (settings.reminderDaysBefore > 0) {
        const preReminder = new Date(
          dueDate.getFullYear(),
          dueDate.getMonth(),
          dueDate.getDate() - settings.reminderDaysBefore,
          settings.reminderHour,
          0,
          0,
        );
        if (preReminder.getTime() > now.getTime() + 60_000) {
          toSchedule.push({
            id: hashToPositiveInt(`${credit.id}_pre_${credit.nextDueDate}`),
            title: `Pengingat Jatuh Tempo (${settings.reminderDaysBefore} hari lagi)`,
            body: `${credit.customerName} - ${credit.itemName}: ${formatRupiah(amtDue)}`,
            channelId: CHANNEL_ID,
            schedule: { at: preReminder },
            extra: { creditId: credit.id },
          });
        }
      }

      // Schedule on the due date itself
      const dueDayTrigger = new Date(
        dueDate.getFullYear(),
        dueDate.getMonth(),
        dueDate.getDate(),
        settings.reminderHour,
        0,
        0,
      );
      if (dueDayTrigger.getTime() > now.getTime() + 60_000) {
        toSchedule.push({
          id: hashToPositiveInt(`${credit.id}_due_${credit.nextDueDate}`),
          title: 'Tagihan Jatuh Tempo Hari Ini',
          body: `${credit.customerName} (${credit.itemName}) sebesar ${formatRupiah(amtDue)}.`,
          channelId: CHANNEL_ID,
          schedule: { at: dueDayTrigger },
          extra: { creditId: credit.id },
        });
      }

      // Schedule H+1 overdue follow-up reminder
      const overdueTrigger = new Date(
        dueDate.getFullYear(),
        dueDate.getMonth(),
        dueDate.getDate() + 1,
        settings.reminderHour,
        0,
        0,
      );
      if (overdueTrigger.getTime() > now.getTime() + 60_000) {
        toSchedule.push({
          id: hashToPositiveInt(`${credit.id}_late_${credit.nextDueDate}`),
          title: 'Kredit Lewat Jatuh Tempo',
          body: `${credit.customerName} (${credit.itemName}) melewati jatuh tempo (${formatRupiah(amtDue)}).`,
          channelId: CHANNEL_ID,
          schedule: { at: overdueTrigger },
          extra: { creditId: credit.id },
        });
      }
    }

    if (toSchedule.length > 0) {
      // Android caps scheduled alarms; keep up to 48 nearest reminders
      const sorted = toSchedule
        .sort((a, b) => {
          const ta = a.schedule?.at ? new Date(a.schedule.at).getTime() : 0;
          const tb = b.schedule?.at ? new Date(b.schedule.at).getTime() : 0;
          return ta - tb;
        })
        .slice(0, 48);

      await LocalNotifications.schedule({ notifications: sorted });
    }
  } catch {
    // Ignore scheduling errors on unsupported emulators/environments
  }
}
