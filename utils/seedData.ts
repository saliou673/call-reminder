import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Contact } from '../types';
import { saveContact } from '../store/contactsStore';
import { computeNextOccurrence } from './recurrence';

const SEED_FLAG = '@callremind/seeded';

export async function seedIfFirstLaunch(): Promise<void> {
  const already = await AsyncStorage.getItem(SEED_FLAG);
  if (already) return;

  const now = new Date().toISOString();

  const aminataId = Crypto.randomUUID();
  const aminata: Contact = {
    id: aminataId,
    firstName: 'Aminata',
    lastName: 'Diallo',
    relationTag: 'Famille',
    note: 'Appeler le dimanche matin',
    channels: [
      {
        id: Crypto.randomUUID(),
        type: 'phone',
        value: '+33 6 12 34 56 78',
        isActive: true,
        isDefault: true,
      },
      {
        id: Crypto.randomUUID(),
        type: 'whatsapp',
        value: '+33 6 12 34 56 78',
        isActive: true,
        isDefault: false,
      },
    ],
    reminders: [
      {
        id: Crypto.randomUUID(),
        contactId: aminataId,
        recurrence: {
          type: 'weekly',
          daysOfWeek: [0], // dimanche
          time: { hour: 10, minute: 0 },
        },
        isActive: true,
        nextOccurrence: computeNextOccurrence({
          type: 'weekly',
          daysOfWeek: [0],
          time: { hour: 10, minute: 0 },
        }).toISOString(),
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  const kebaId = Crypto.randomUUID();
  const keba: Contact = {
    id: kebaId,
    firstName: 'Keba',
    lastName: 'Sow',
    relationTag: 'Ami',
    channels: [
      {
        id: Crypto.randomUUID(),
        type: 'whatsapp',
        value: '+221 77 123 45 67',
        isActive: true,
        isDefault: true,
      },
    ],
    reminders: [
      {
        id: Crypto.randomUUID(),
        contactId: kebaId,
        recurrence: {
          type: 'interval',
          intervalDays: 14,
          time: { hour: 18, minute: 30 },
        },
        isActive: true,
        nextOccurrence: computeNextOccurrence({
          type: 'interval',
          intervalDays: 14,
          time: { hour: 18, minute: 30 },
        }).toISOString(),
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  await saveContact(aminata);
  await saveContact(keba);
  await AsyncStorage.setItem(SEED_FLAG, '1');
}
