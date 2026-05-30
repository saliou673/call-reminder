import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Contacts from 'expo-contacts';
import * as Notifications from 'expo-notifications';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BorderRadius, Colors, FontFamily, Spacing } from '../constants/theme';
import { getContactById, saveContact } from '../store/contactsStore';
import { Channel, ChannelType, Contact, RecurrenceRule, Reminder } from '../types';

// ─── Constants ────────────────────────────────────────────────────────────────

const RELATION_TAGS = ['Famille', 'Ami', 'Collègue', 'Autre'];
const DAY_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const HOURS_LIST = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_LIST = ['00', '15', '30', '45'];
const MINUTE_VALUES = [0, 15, 30, 45];
const RECURRENCE_TABS: Array<{ key: RecurrenceRule['type']; label: string }> = [
  { key: 'weekly', label: 'Hebdo' },
  { key: 'interval', label: 'Intervalle' },
  { key: 'monthly', label: 'Mensuel' },
  { key: 'custom', label: 'Perso' },
];

const CHANNEL_META: Record<ChannelType, { emoji: string; label: string; placeholder: string }> = {
  phone: { emoji: '📞', label: 'Téléphone', placeholder: '+33 6 12 34 56 78' },
  whatsapp: { emoji: '💬', label: 'WhatsApp', placeholder: '+33 6 12 34 56 78' },
  messenger: { emoji: '💙', label: 'Messenger', placeholder: '@pseudo' },
  telegram: { emoji: '✈️', label: 'Telegram', placeholder: '@pseudo' },
  facetime: { emoji: '📱', label: 'FaceTime', placeholder: 'email ou tél.' },
  other: { emoji: '📡', label: 'Autre', placeholder: 'Valeur...' },
};

const DEFAULT_CHANNEL_TYPES: ChannelType[] = [
  'phone', 'whatsapp', 'messenger', 'telegram', 'facetime',
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeDefaultChannels(): Channel[] {
  return DEFAULT_CHANNEL_TYPES.map((type) => ({
    id: Crypto.randomUUID(),
    type,
    value: '',
    label: CHANNEL_META[type].label,
    isActive: false,
    isDefault: false,
  }));
}

function computeNextOccurrence(rule: RecurrenceRule): string {
  const now = new Date();

  switch (rule.type) {
    case 'weekly': {
      if (!rule.daysOfWeek?.length) break;
      for (let offset = 0; offset < 8; offset++) {
        const check = new Date(now);
        check.setDate(now.getDate() + offset);
        check.setHours(rule.time.hour, rule.time.minute, 0, 0);
        // UI: 0=Mon…6=Sun; JS getDay(): 0=Sun…6=Sat
        const jsDay = check.getDay();
        const ourDay = jsDay === 0 ? 6 : jsDay - 1;
        if (rule.daysOfWeek.includes(ourDay) && check > now) {
          return check.toISOString();
        }
      }
      break;
    }
    case 'interval': {
      const next = new Date(now);
      next.setDate(now.getDate() + (rule.intervalDays ?? 7));
      next.setHours(rule.time.hour, rule.time.minute, 0, 0);
      return next.toISOString();
    }
    case 'monthly': {
      const candidate = new Date(now);
      candidate.setDate(rule.dayOfMonth ?? 1);
      candidate.setHours(rule.time.hour, rule.time.minute, 0, 0);
      if (candidate <= now) candidate.setMonth(candidate.getMonth() + 1);
      return candidate.toISOString();
    }
    case 'custom': {
      if (!rule.daysOfWeek?.length) break;
      for (let offset = 0; offset < 32; offset++) {
        const check = new Date(now);
        check.setDate(now.getDate() + offset);
        check.setHours(rule.time.hour, rule.time.minute, 0, 0);
        if (rule.daysOfWeek.includes(check.getDate()) && check > now) {
          return check.toISOString();
        }
      }
      break;
    }
  }

  const fallback = new Date(now);
  fallback.setDate(now.getDate() + 1);
  fallback.setHours(rule.time.hour, rule.time.minute, 0, 0);
  return fallback.toISOString();
}

async function scheduleContactReminders(contact: Contact): Promise<void> {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return;

  const content = {
    title: `📞 Appelle ${contact.firstName} !`,
    body: contact.note || 'Il est temps de prendre des nouvelles.',
  };

  for (const reminder of contact.reminders) {
    await Notifications.cancelScheduledNotificationAsync(reminder.id).catch(() => {});
    if (!reminder.isActive) continue;

    const { recurrence } = reminder;
    const { hour, minute } = recurrence.time;

    try {
      if (recurrence.type === 'interval' && recurrence.intervalDays) {
        await Notifications.scheduleNotificationAsync({
          identifier: reminder.id,
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: recurrence.intervalDays * 86_400,
            repeats: true,
          },
        });
      } else if (recurrence.type === 'weekly' && recurrence.daysOfWeek?.length) {
        for (const day of recurrence.daysOfWeek) {
          // UI 0=Mon→expo 2, …, UI 6=Sun→expo 1
          const weekday = day === 6 ? 1 : day + 2;
          await Notifications.scheduleNotificationAsync({
            identifier: `${reminder.id}_d${day}`,
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday,
              hour,
              minute,
            },
          });
        }
      } else {
        await Notifications.scheduleNotificationAsync({
          identifier: reminder.id,
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour,
            minute,
          },
        });
      }
    } catch (err) {
      console.warn('Notification scheduling error:', err);
    }
  }
}

// ─── ScrollPicker ─────────────────────────────────────────────────────────────

const ITEM_H = 44;

function ScrollPicker({
  items,
  selectedIndex,
  onSelect,
  width = 80,
}: {
  items: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  width?: number;
}) {
  const ref = useRef<ScrollView>(null);

  useEffect(() => {
    const t = setTimeout(
      () => ref.current?.scrollTo({ y: selectedIndex * ITEM_H, animated: false }),
      100,
    );
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[pickerS.wrap, { width }]}>
      <View style={pickerS.highlight} pointerEvents="none" />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
          onSelect(Math.max(0, Math.min(items.length - 1, idx)));
        }}
        contentContainerStyle={{ paddingVertical: ITEM_H }}
      >
        {items.map((item, i) => (
          <View key={i} style={pickerS.item}>
            <Text style={pickerS.itemText}>{item}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const pickerS = StyleSheet.create({
  wrap: {
    height: ITEM_H * 3,
    overflow: 'hidden',
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
  },
  highlight: {
    position: 'absolute',
    top: ITEM_H,
    left: 0,
    right: 0,
    height: ITEM_H,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: Colors.primary,
    zIndex: 1,
  },
  item: {
    height: ITEM_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    fontFamily: FontFamily.medium,
    fontSize: 20,
    color: Colors.text,
  },
});

// ─── Section Header ───────────────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function AddContactScreen() {
  const { contactId } = useLocalSearchParams<{ contactId?: string }>();
  const isEditing = Boolean(contactId);

  // Identity
  const [photo, setPhoto] = useState<string | undefined>();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [relationTag, setRelationTag] = useState('');
  const [note, setNote] = useState('');

  // Channels
  const [channels, setChannels] = useState<Channel[]>(makeDefaultChannels);

  // Reminder
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceRule['type']>('weekly');
  const [weekDays, setWeekDays] = useState<number[]>([]);
  const [intervalDays, setIntervalDays] = useState('7');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [customDays, setCustomDays] = useState<number[]>([]);
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [preferredChannelId, setPreferredChannelId] = useState('');
  const [reminderActive, setReminderActive] = useState(true);

  // UI state
  const [showAvatarSheet, setShowAvatarSheet] = useState(false);
  const [showContactsPicker, setShowContactsPicker] = useState(false);
  const [nativeContacts, setNativeContacts] = useState<Contacts.Contact[]>([]);
  const [contactsSearch, setContactsSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Pre-populate for edit mode
  useEffect(() => {
    if (!contactId) return;
    getContactById(contactId).then((c) => {
      if (!c) return;
      setPhoto(c.photo);
      setFirstName(c.firstName);
      setLastName(c.lastName);
      setRelationTag(c.relationTag);
      setNote(c.note ?? '');
      if (c.channels.length) setChannels(c.channels);
      const r = c.reminders[0];
      if (r) {
        setRecurrenceType(r.recurrence.type);
        setWeekDays(r.recurrence.daysOfWeek ?? []);
        setIntervalDays(String(r.recurrence.intervalDays ?? 7));
        setDayOfMonth(String(r.recurrence.dayOfMonth ?? 1));
        setCustomDays(r.recurrence.daysOfWeek ?? []);
        setHour(r.recurrence.time.hour);
        setMinute(r.recurrence.time.minute);
        setPreferredChannelId(r.preferredChannelId ?? '');
        setReminderActive(r.isActive);
      }
    });
  }, [contactId]);

  // ── Avatar ────────────────────────────────────────────────────────────────

  const pickFromCamera = useCallback(async () => {
    setShowAvatarSheet(false);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission refusée', "Activez l'accès à la caméra dans les réglages.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  }, []);

  const pickFromGallery = useCallback(async () => {
    setShowAvatarSheet(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission refusée', "Activez l'accès à la galerie dans les réglages.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  }, []);

  // ── Contacts import ───────────────────────────────────────────────────────

  const openContactsPicker = useCallback(async () => {
    setShowAvatarSheet(false);
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission refusée', "Activez l'accès aux contacts dans les réglages.");
      return;
    }
    const { data } = await Contacts.getContactsAsync({
      fields: [
        Contacts.Fields.FirstName,
        Contacts.Fields.LastName,
        Contacts.Fields.PhoneNumbers,
      ],
      sort: Contacts.SortTypes.FirstName,
    });
    setNativeContacts(data.filter((c) => c.name));
    setContactsSearch('');
    setShowContactsPicker(true);
  }, []);

  const onSelectNativeContact = useCallback(
    (c: Contacts.Contact) => {
      if (!firstName && c.firstName) setFirstName(c.firstName);
      if (!lastName && c.lastName) setLastName(c.lastName);
      const phone = c.phoneNumbers?.[0]?.number;
      if (phone) {
        setChannels((prev) =>
          prev.map((ch) =>
            ch.type === 'phone' ? { ...ch, value: phone, isActive: true } : ch,
          ),
        );
      }
      setShowContactsPicker(false);
    },
    [firstName, lastName],
  );

  // ── Channels ──────────────────────────────────────────────────────────────

  const updateChannel = useCallback((id: string, patch: Partial<Channel>) => {
    setChannels((prev) => prev.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch)));
  }, []);

  const addChannel = useCallback(() => {
    setChannels((prev) => [
      ...prev,
      {
        id: Crypto.randomUUID(),
        type: 'other',
        value: '',
        label: 'Autre',
        isActive: false,
        isDefault: false,
      },
    ]);
  }, []);

  // ── Save ──────────────────────────────────────────────────────────────────

  const handleSave = useCallback(async () => {
    if (!firstName.trim()) {
      Alert.alert('Champ requis', 'Le prénom est obligatoire.');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const id = contactId ?? Crypto.randomUUID();

      const rule: RecurrenceRule = {
        type: recurrenceType,
        time: { hour, minute },
        ...(recurrenceType === 'weekly' && { daysOfWeek: weekDays }),
        ...(recurrenceType === 'interval' && {
          intervalDays: Math.max(1, parseInt(intervalDays, 10) || 7),
        }),
        ...(recurrenceType === 'monthly' && {
          dayOfMonth: Math.min(31, Math.max(1, parseInt(dayOfMonth, 10) || 1)),
        }),
        ...(recurrenceType === 'custom' && { daysOfWeek: customDays }),
      };

      const existing = contactId ? await getContactById(contactId) : null;
      const reminder: Reminder = {
        id: existing?.reminders[0]?.id ?? Crypto.randomUUID(),
        contactId: id,
        recurrence: rule,
        preferredChannelId: preferredChannelId || undefined,
        isActive: reminderActive,
        nextOccurrence: computeNextOccurrence(rule),
      };

      const contact: Contact = {
        id,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        photo,
        relationTag: relationTag || 'Autre',
        note: note.trim() || undefined,
        channels,
        reminders: [reminder],
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      await saveContact(contact);
      await scheduleContactReminders(contact);
      router.back();
    } finally {
      setSaving(false);
    }
  }, [
    contactId, firstName, lastName, photo, relationTag, note, channels,
    recurrenceType, weekDays, intervalDays, dayOfMonth, customDays,
    hour, minute, preferredChannelId, reminderActive,
  ]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const configuredChannels = channels.filter((ch) => ch.value.trim() !== '');
  const minuteIndex = MINUTE_VALUES.indexOf(minute);
  const safeMinuteIndex = minuteIndex >= 0 ? minuteIndex : 0;
  const filteredNative = nativeContacts.filter((c) =>
    c.name?.toLowerCase().includes(contactsSearch.toLowerCase()),
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.headerBack}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.headerBackText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {isEditing ? 'Modifier le contact' : 'Nouveau Contact'}
          </Text>
          <View style={styles.headerRight}>
            <Text style={styles.headerRightIcon}>👤</Text>
          </View>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Avatar ────────────────────────────── */}
          <View style={styles.avatarSection}>
            <TouchableOpacity onPress={() => setShowAvatarSheet(true)} activeOpacity={0.85}>
              <View style={styles.avatarCircle}>
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarPlaceholder}>👤</Text>
                )}
              </View>
              <View style={styles.avatarBadge}>
                <Text style={styles.avatarBadgeIcon}>📷</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* ── Prénom / Nom ──────────────────────── */}
          <View style={styles.nameRow}>
            <View style={styles.nameField}>
              <Text style={styles.fieldLabel}>Prénom *</Text>
              <TextInput
                style={styles.input}
                placeholder="ex: Jean"
                placeholderTextColor={Colors.textSecondary}
                value={firstName}
                onChangeText={setFirstName}
                autoCapitalize="words"
              />
            </View>
            <View style={styles.nameField}>
              <Text style={styles.fieldLabel}>Nom</Text>
              <TextInput
                style={styles.input}
                placeholder="ex: Dupont"
                placeholderTextColor={Colors.textSecondary}
                value={lastName}
                onChangeText={setLastName}
                autoCapitalize="words"
              />
            </View>
          </View>

          {/* ── Relation ──────────────────────────── */}
          <SectionHeader title="Relation" />
          <View style={styles.chipsRow}>
            {RELATION_TAGS.map((tag) => (
              <TouchableOpacity
                key={tag}
                style={[styles.chip, relationTag === tag && styles.chipActive]}
                onPress={() => setRelationTag(tag)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, relationTag === tag && styles.chipTextActive]}>
                  {tag}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Note ──────────────────────────────── */}
          <SectionHeader title="Notes" />
          <TextInput
            style={styles.noteInput}
            placeholder="ex: aime parler de jardinage"
            placeholderTextColor={Colors.textSecondary}
            value={note}
            onChangeText={setNote}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />

          {/* ── Canaux de communication ───────────── */}
          <SectionHeader title="Canaux de communication" />
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.importBtn}
              onPress={openContactsPicker}
              activeOpacity={0.8}
            >
              <Text style={styles.importBtnIcon}>📋</Text>
              <Text style={styles.importBtnText}>Importer depuis mes contacts</Text>
            </TouchableOpacity>

            <View style={styles.divider} />

            {channels.map((ch, idx) => (
              <React.Fragment key={ch.id}>
                <View style={styles.channelRow}>
                  <Text style={styles.channelEmoji}>{CHANNEL_META[ch.type].emoji}</Text>
                  <View style={styles.channelCenter}>
                    <Text style={styles.channelLabel}>{CHANNEL_META[ch.type].label}</Text>
                    <TextInput
                      style={styles.channelInput}
                      placeholder={CHANNEL_META[ch.type].placeholder}
                      placeholderTextColor={Colors.textSecondary}
                      value={ch.value}
                      onChangeText={(v) => updateChannel(ch.id, { value: v })}
                      keyboardType={
                        ch.type === 'phone' || ch.type === 'whatsapp' || ch.type === 'facetime'
                          ? 'phone-pad'
                          : 'default'
                      }
                      autoCapitalize="none"
                    />
                  </View>
                  <TouchableOpacity
                    style={styles.testBtn}
                    onPress={() =>
                      Alert.alert('Tester', `Action de test pour ${CHANNEL_META[ch.type].label}`)
                    }
                    activeOpacity={0.7}
                  >
                    <Text style={styles.testBtnText}>TESTER</Text>
                  </TouchableOpacity>
                  <Switch
                    value={ch.isActive}
                    onValueChange={(v) => updateChannel(ch.id, { isActive: v })}
                    trackColor={{ true: Colors.primary, false: '#D4D4D4' }}
                    thumbColor={Colors.white}
                  />
                </View>
                {idx < channels.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}

            <TouchableOpacity style={styles.addChannelBtn} onPress={addChannel} activeOpacity={0.8}>
              <Text style={styles.addChannelText}>+ Ajouter un canal</Text>
            </TouchableOpacity>
          </View>

          {/* ── Rappels récurrents ────────────────── */}
          <SectionHeader title="Rappels récurrents" />
          <View style={styles.card}>
            {/* Segmented control */}
            <View style={styles.segmented}>
              {RECURRENCE_TABS.map(({ key, label }) => (
                <TouchableOpacity
                  key={key}
                  style={[styles.segment, recurrenceType === key && styles.segmentActive]}
                  onPress={() => setRecurrenceType(key)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.segmentText, recurrenceType === key && styles.segmentTextActive]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Conditional recurrence inputs */}
            {recurrenceType === 'weekly' && (
              <View style={styles.recBlock}>
                <Text style={styles.recLabel}>Jours de rappel</Text>
                <View style={styles.dayChips}>
                  {DAY_LABELS.map((d, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.dayChip, weekDays.includes(i) && styles.dayChipActive]}
                      onPress={() =>
                        setWeekDays((prev) =>
                          prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i],
                        )
                      }
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[styles.dayChipText, weekDays.includes(i) && styles.dayChipTextActive]}
                      >
                        {d}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {recurrenceType === 'interval' && (
              <View style={styles.recBlock}>
                <Text style={styles.recLabel}>Intervalle</Text>
                <View style={styles.intervalRow}>
                  <Text style={styles.intervalText}>Tous les</Text>
                  <TextInput
                    style={styles.intervalInput}
                    value={intervalDays}
                    onChangeText={setIntervalDays}
                    keyboardType="number-pad"
                    maxLength={3}
                  />
                  <Text style={styles.intervalText}>jours</Text>
                </View>
              </View>
            )}

            {recurrenceType === 'monthly' && (
              <View style={styles.recBlock}>
                <Text style={styles.recLabel}>Jour du mois</Text>
                <View style={styles.intervalRow}>
                  <Text style={styles.intervalText}>Le</Text>
                  <TextInput
                    style={styles.intervalInput}
                    value={dayOfMonth}
                    onChangeText={setDayOfMonth}
                    keyboardType="number-pad"
                    maxLength={2}
                  />
                  <Text style={styles.intervalText}>du mois</Text>
                </View>
              </View>
            )}

            {recurrenceType === 'custom' && (
              <View style={styles.recBlock}>
                <Text style={styles.recLabel}>Jours du mois</Text>
                <View style={styles.customGrid}>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <TouchableOpacity
                      key={d}
                      style={[styles.dayChip, customDays.includes(d) && styles.dayChipActive]}
                      onPress={() =>
                        setCustomDays((prev) =>
                          prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
                        )
                      }
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[styles.dayChipText, customDays.includes(d) && styles.dayChipTextActive]}
                      >
                        {d}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Time picker */}
            <View style={styles.recBlock}>
              <Text style={styles.recLabel}>Heure</Text>
              <View style={styles.timeRow}>
                <ScrollPicker
                  items={HOURS_LIST}
                  selectedIndex={hour}
                  onSelect={setHour}
                  width={80}
                />
                <Text style={styles.timeColon}>:</Text>
                <ScrollPicker
                  items={MINUTES_LIST}
                  selectedIndex={safeMinuteIndex}
                  onSelect={(idx) => setMinute(MINUTE_VALUES[idx])}
                  width={80}
                />
              </View>
            </View>

            {/* Canal préféré */}
            {configuredChannels.length > 0 && (
              <View style={styles.recBlock}>
                <Text style={styles.recLabel}>Canal préféré</Text>
                <View style={styles.prefChips}>
                  {configuredChannels.map((ch) => (
                    <TouchableOpacity
                      key={ch.id}
                      style={[styles.prefChip, preferredChannelId === ch.id && styles.prefChipActive]}
                      onPress={() => setPreferredChannelId(ch.id)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.prefChipText,
                          preferredChannelId === ch.id && styles.prefChipTextActive,
                        ]}
                      >
                        {CHANNEL_META[ch.type].emoji} {CHANNEL_META[ch.type].label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Active toggle */}
            <View style={styles.activeRow}>
              <Text style={styles.activeLabel}>Activer ce rappel</Text>
              <Switch
                value={reminderActive}
                onValueChange={setReminderActive}
                trackColor={{ true: Colors.primary, false: '#D4D4D4' }}
                thumbColor={Colors.white}
              />
            </View>
          </View>

          <View style={{ height: Spacing.xxxl }} />
        </ScrollView>

        {/* ── Save button ──────────────────────────── */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Enregistrement...' : 'Enregistrer le contact'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* ── Avatar ActionSheet ──────────────────── */}
      <Modal
        visible={showAvatarSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAvatarSheet(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setShowAvatarSheet(false)}>
          <Pressable style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Photo de profil</Text>
            {[
              { label: '📷   Prendre une photo', onPress: pickFromCamera },
              { label: '🖼   Choisir depuis la galerie', onPress: pickFromGallery },
              { label: '👤   Importer depuis les contacts', onPress: openContactsPicker },
            ].map(({ label, onPress: op }) => (
              <TouchableOpacity key={label} style={styles.sheetOption} onPress={op} activeOpacity={0.8}>
                <Text style={styles.sheetOptionText}>{label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.sheetCancel}
              onPress={() => setShowAvatarSheet(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.sheetCancelText}>Annuler</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Contacts Picker Modal ───────────────── */}
      <Modal
        visible={showContactsPicker}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setShowContactsPicker(false)}
      >
        <SafeAreaView style={styles.contactsScreen} edges={['top', 'bottom']}>
          <View style={styles.contactsHeader}>
            <Text style={styles.contactsTitle}>Importer un contact</Text>
            <TouchableOpacity
              onPress={() => setShowContactsPicker(false)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={styles.contactsClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.contactsSearch}>
            <Text style={styles.contactsSearchIcon}>🔍</Text>
            <TextInput
              style={styles.contactsSearchInput}
              placeholder="Rechercher..."
              placeholderTextColor={Colors.textSecondary}
              value={contactsSearch}
              onChangeText={setContactsSearch}
              autoFocus
            />
          </View>
          <FlatList
            data={filteredNative}
            keyExtractor={(item, index) => `${item.name ?? 'contact'}_${index}`}
            contentContainerStyle={styles.contactsList}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.contactsItem}
                onPress={() => onSelectNativeContact(item)}
                activeOpacity={0.8}
              >
                <View style={styles.contactsAvatar}>
                  <Text style={styles.contactsInitial}>
                    {(item.firstName?.[0] ?? item.name?.[0] ?? '?').toUpperCase()}
                  </Text>
                </View>
                <View style={styles.contactsInfo}>
                  <Text style={styles.contactsName}>{item.name}</Text>
                  {item.phoneNumbers?.[0] && (
                    <Text style={styles.contactsPhone}>{item.phoneNumbers[0].number}</Text>
                  )}
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={styles.contactsEmpty}>
                <Text style={styles.contactsEmptyText}>Aucun contact trouvé</Text>
              </View>
            }
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  headerBack: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBackText: {
    fontSize: 24,
    color: Colors.primary,
    fontFamily: FontFamily.bold,
  },
  headerTitle: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: Colors.primary,
    textAlign: 'center',
  },
  headerRight: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRightIcon: {
    fontSize: 18,
  },

  // Scroll
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xl,
  },

  // Avatar
  avatarSection: {
    alignItems: 'center',
    marginVertical: Spacing.xl,
  },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 2.5,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 96,
    height: 96,
  },
  avatarPlaceholder: {
    fontSize: 40,
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.white,
  },
  avatarBadgeIcon: {
    fontSize: 14,
  },

  // Name row
  nameRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  nameField: {
    flex: 1,
    gap: Spacing.xs,
  },
  fieldLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  input: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.text,
  },

  // Section header
  sectionHeader: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: Colors.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },

  // Relation chips
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  chip: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.textSecondary,
    backgroundColor: Colors.white,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  chipTextActive: {
    color: Colors.white,
  },

  // Note
  noteInput: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.surface,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.text,
    minHeight: 100,
    marginBottom: Spacing.md,
  },

  // Card
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    shadowColor: Colors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: Spacing.md,
  },

  // Import button
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.base,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderStyle: 'dashed',
  },
  importBtnIcon: {
    fontSize: 18,
  },
  importBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Colors.primary,
  },

  divider: {
    height: 1,
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.base,
    marginVertical: Spacing.xs,
  },

  // Channel row
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  channelEmoji: {
    fontSize: 22,
    width: 30,
    textAlign: 'center',
  },
  channelCenter: {
    flex: 1,
    gap: 2,
  },
  channelLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Colors.text,
  },
  channelInput: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    padding: 0,
  },
  testBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  testBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: Colors.primary,
    letterSpacing: 0.5,
  },

  // Add channel link
  addChannelBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    marginTop: Spacing.xs,
  },
  addChannelText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Colors.primary,
  },

  // Segmented control
  segmented: {
    flexDirection: 'row',
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.base,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: 3,
  },
  segment: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
  },
  segmentActive: {
    backgroundColor: Colors.white,
    shadowColor: Colors.text,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  segmentText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.primary,
    fontFamily: FontFamily.bold,
  },

  // Recurrence blocks
  recBlock: {
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.base,
  },
  recLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },

  // Day chips
  dayChips: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  dayChip: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipActive: {
    backgroundColor: Colors.primary,
  },
  dayChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  dayChipTextActive: {
    color: Colors.white,
  },

  // Interval / month input
  intervalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  intervalText: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Colors.text,
  },
  intervalInput: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Colors.text,
    minWidth: 56,
    textAlign: 'center',
  },

  // Custom day grid
  customGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },

  // Time picker
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  timeColon: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    color: Colors.text,
  },

  // Preferred channel
  prefChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  prefChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  prefChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  prefChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  prefChipTextActive: {
    color: Colors.white,
  },

  // Reminder toggle
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderColor: Colors.surface,
  },
  activeLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Colors.text,
  },

  // Bottom bar
  bottomBar: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.base,
    paddingBottom: Spacing.xl,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderColor: Colors.surface,
  },
  saveBtn: {
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.base + 2,
    alignItems: 'center',
    shadowColor: Colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Colors.white,
    letterSpacing: 0.3,
  },

  // Avatar sheet
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    paddingBottom: Spacing.xxxl,
    paddingTop: Spacing.sm,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    alignSelf: 'center',
    marginBottom: Spacing.base,
  },
  sheetTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  sheetOption: {
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.xl,
    borderTopWidth: 1,
    borderColor: Colors.surface,
  },
  sheetOptionText: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    color: Colors.text,
  },
  sheetCancel: {
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.sm,
    borderTopWidth: 1,
    borderColor: Colors.surface,
    alignItems: 'center',
  },
  sheetCancelText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Colors.error,
  },

  // Contacts picker modal
  contactsScreen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  contactsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderColor: Colors.surface,
  },
  contactsTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: Colors.text,
  },
  contactsClose: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: Colors.textSecondary,
  },
  contactsSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: Spacing.base,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
  },
  contactsSearchIcon: {
    fontSize: 16,
    marginRight: Spacing.xs,
  },
  contactsSearchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.text,
    padding: 0,
  },
  contactsList: {
    paddingBottom: Spacing.xl,
  },
  contactsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderColor: Colors.surface,
    gap: Spacing.md,
  },
  contactsAvatar: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactsInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: Colors.white,
  },
  contactsInfo: {
    flex: 1,
  },
  contactsName: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: Colors.text,
  },
  contactsPhone: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  contactsEmpty: {
    alignItems: 'center',
    paddingTop: Spacing.xxxl,
  },
  contactsEmptyText: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.textSecondary,
  },
});
