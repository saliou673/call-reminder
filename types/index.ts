export type ChannelType =
  | 'phone'
  | 'whatsapp'
  | 'messenger'
  | 'telegram'
  | 'facetime'
  | 'other';

export interface Channel {
  id: string;
  type: ChannelType;
  value: string;
  label?: string;
  isActive: boolean;
  isDefault: boolean;
}

export interface RecurrenceRule {
  type: 'weekly' | 'interval' | 'monthly' | 'custom';
  daysOfWeek?: number[];
  intervalDays?: number;
  dayOfMonth?: number;
  time: { hour: number; minute: number };
}

export interface Reminder {
  id: string;
  contactId: string;
  recurrence: RecurrenceRule;
  preferredChannelId?: string;
  isActive: boolean;
  nextOccurrence: string; // ISO date string
}

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  photo?: string;
  relationTag: string;
  note?: string;
  channels: Channel[];
  reminders: Reminder[];
  linkedNativeContactId?: string;
  createdAt: string; // ISO date string
  updatedAt: string; // ISO date string
}

export interface InteractionLog {
  id: string;
  contactId: string;
  channelType: ChannelType;
  status: 'done' | 'missed' | 'postponed';
  date: string; // ISO date string
  note?: string;
}

export interface AppSettings {
  silenceStart: number;
  silenceEnd: number;
  renotifyAfterMinutes: number;
  defaultChannelType?: ChannelType;
  syncNativeContacts: boolean;
  openCallDirectly: boolean;
}
