import AsyncStorage from '@react-native-async-storage/async-storage';
import { Contact, InteractionLog } from '../types';

const CONTACTS_KEY = '@callremind/contacts';
const LOGS_KEY = '@callremind/logs';

export async function getAllContacts(): Promise<Contact[]> {
  const raw = await AsyncStorage.getItem(CONTACTS_KEY);
  if (!raw) return [];
  return JSON.parse(raw) as Contact[];
}

export async function getContactById(id: string): Promise<Contact | null> {
  const contacts = await getAllContacts();
  return contacts.find((c) => c.id === id) ?? null;
}

export async function saveContact(contact: Contact): Promise<void> {
  const contacts = await getAllContacts();
  const index = contacts.findIndex((c) => c.id === contact.id);
  if (index >= 0) {
    contacts[index] = contact;
  } else {
    contacts.push(contact);
  }
  await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
}

export async function deleteContact(id: string): Promise<void> {
  const contacts = await getAllContacts();
  await AsyncStorage.setItem(
    CONTACTS_KEY,
    JSON.stringify(contacts.filter((c) => c.id !== id))
  );
}

export async function getAllLogs(): Promise<InteractionLog[]> {
  const raw = await AsyncStorage.getItem(LOGS_KEY);
  if (!raw) return [];
  return JSON.parse(raw) as InteractionLog[];
}

export async function saveLog(log: InteractionLog): Promise<void> {
  const logs = await getAllLogs();
  const index = logs.findIndex((l) => l.id === log.id);
  if (index >= 0) {
    logs[index] = log;
  } else {
    logs.push(log);
  }
  await AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs));
}
