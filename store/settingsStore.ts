import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings } from '../types';

const SETTINGS_KEY = '@callremind/settings';

const DEFAULT_SETTINGS: AppSettings = {
  silenceStart: 8,
  silenceEnd: 21,
  renotifyAfterMinutes: 30,
  defaultChannelType: undefined,
  syncNativeContacts: false,
  openCallDirectly: false,
};

export async function getSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_SETTINGS };
  return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function deleteAllData(): Promise<void> {
  await AsyncStorage.multiRemove([
    SETTINGS_KEY,
    '@callremind/contacts',
    '@callremind/logs',
    '@callremind/seeded',
    '@callremind/onboarding',
  ]);
}
