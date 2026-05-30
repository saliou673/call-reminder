import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Contact, Reminder, ChannelType, AppSettings } from '../types';
import { getAllContacts } from '../store/contactsStore';
import { getSettings } from '../store/settingsStore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Rappels CallRemind',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export function isInSilenceRange(hour: number, settings: AppSettings): boolean {
  const { silenceStart, silenceEnd } = settings;
  if (silenceStart <= silenceEnd) {
    return hour >= silenceStart && hour < silenceEnd;
  }
  // Overnight range (e.g., 22h–08h)
  return hour >= silenceStart || hour < silenceEnd;
}

export async function scheduleReminderNotification(
  contact: Contact,
  reminder: Reminder
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(reminder.id).catch(() => {});

  const channel =
    contact.channels.find((c) => c.id === reminder.preferredChannelId && c.isActive) ??
    contact.channels.find((c) => c.isActive);

  const preferredChannelType: ChannelType = channel?.type ?? 'phone';
  const settings = await getSettings();

  // If the notification time falls within the silence range, delay to silenceEnd
  const { hour } = reminder.recurrence.time;
  if (isInSilenceRange(hour, settings)) {
    const fireAt = new Date();
    fireAt.setHours(settings.silenceEnd, 0, 0, 0);
    if (fireAt.getTime() <= Date.now()) {
      fireAt.setDate(fireAt.getDate() + 1);
    }
    await Notifications.scheduleNotificationAsync({
      identifier: `${reminder.id}_delay`,
      content: {
        title: 'CallRemind',
        body: `Tu dois appeler ${contact.firstName} ${contact.lastName}`,
        data: { contactId: contact.id, preferredChannelType },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireAt,
      } as Notifications.NotificationTriggerInput,
    });
    return;
  }

  const trigger = buildTrigger(reminder);
  if (!trigger) return;

  await Notifications.scheduleNotificationAsync({
    identifier: reminder.id,
    content: {
      title: 'CallRemind',
      body: `Tu dois appeler ${contact.firstName} ${contact.lastName}`,
      data: { contactId: contact.id, preferredChannelType },
      sound: 'default',
    },
    trigger,
  });
}

function buildTrigger(reminder: Reminder): Notifications.NotificationTriggerInput | null {
  const { recurrence } = reminder;
  const { hour, minute } = recurrence.time;

  switch (recurrence.type) {
    case 'weekly': {
      const weekday = ((recurrence.daysOfWeek?.[0] ?? 0) % 7) + 1;
      return { weekday, hour, minute, repeats: true } as Notifications.NotificationTriggerInput;
    }
    case 'interval':
    case 'custom': {
      const seconds = (recurrence.intervalDays ?? 7) * 86_400;
      return { seconds, repeats: true } as Notifications.NotificationTriggerInput;
    }
    case 'monthly': {
      const day = recurrence.dayOfMonth ?? 1;
      return { day, hour, minute, repeats: true } as Notifications.NotificationTriggerInput;
    }
    default:
      return null;
  }
}

export async function cancelReminderNotification(reminderId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(reminderId).catch(() => {});
}

export async function rescheduleAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const contacts = await getAllContacts();
  for (const contact of contacts) {
    for (const reminder of contact.reminders) {
      if (reminder.isActive) {
        await scheduleReminderNotification(contact, reminder);
      }
    }
  }
}
