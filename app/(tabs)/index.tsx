import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import ChannelSelectorSheet from '../../components/ChannelSelectorSheet';
import { BorderRadius, Colors, FontFamily, Spacing } from '../../constants/theme';
import { getAllContacts, getAllLogs } from '../../store/contactsStore';
import { ChannelType, Contact, InteractionLog, Reminder } from '../../types';
import { getRecurrenceLabel } from '../../utils/recurrence';

// ─── helpers ─────────────────────────────────────────────────────────────────

function getGreeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Bonjour 👋';
  if (h >= 12 && h < 18) return 'Bon après-midi 👋';
  return 'Bonsoir 👋';
}

const FR_MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const FR_WEEKDAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

function ordinal(n: number) {
  return n === 1 ? '1er' : `${n}`;
}

function formatTodayFR(): string {
  const d = new Date();
  return `${ordinal(d.getDate())} ${FR_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatNextOccurrenceFR(iso: string): string {
  const d = new Date(iso);
  const min = d.getMinutes().toString().padStart(2, '0');
  return `${FR_WEEKDAYS[d.getDay()]} ${ordinal(d.getDate())} ${FR_MONTHS[d.getMonth()]} · ${d.getHours()}h${min}`;
}

function formatShortDateFR(iso: string): string {
  const d = new Date(iso);
  return `${ordinal(d.getDate())} ${FR_MONTHS[d.getMonth()].slice(0, 3)}.`;
}

function getInitials(c: Contact): string {
  return `${c.firstName[0] ?? ''}${c.lastName[0] ?? ''}`.toUpperCase();
}

const CHANNEL_ICONS: Record<ChannelType, React.ComponentProps<typeof Ionicons>['name']> = {
  phone: 'call',
  whatsapp: 'logo-whatsapp',
  messenger: 'chatbubble',
  telegram: 'send',
  facetime: 'videocam',
  other: 'ellipsis-horizontal',
};

const CHANNEL_LABELS: Record<ChannelType, string> = {
  phone: 'Appel',
  whatsapp: 'WhatsApp',
  messenger: 'Messenger',
  telegram: 'Telegram',
  facetime: 'FaceTime',
  other: 'Autre',
};

const STATUS_ICON: Record<InteractionLog['status'], string> = {
  done: '✅',
  missed: '❌',
  postponed: '⏩',
};

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function Skeleton({ style }: { style: object }) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 750, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);
  return <Animated.View style={[{ backgroundColor: Colors.surface }, style, { opacity }]} />;
}

function ReminderCardSkeleton() {
  return (
    <View style={skeletonStyles.card}>
      <View style={skeletonStyles.header}>
        <Skeleton style={skeletonStyles.avatar} />
        <View style={{ flex: 1, gap: 8 }}>
          <Skeleton style={skeletonStyles.lineLg} />
          <Skeleton style={skeletonStyles.lineSm} />
        </View>
      </View>
      <Skeleton style={skeletonStyles.lineFull} />
      <Skeleton style={[skeletonStyles.lineFull, { marginTop: 4 }]} />
      <Skeleton style={skeletonStyles.btn} />
    </View>
  );
}

const skeletonStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  lineLg: { height: 14, borderRadius: 7, width: '55%' },
  lineSm: { height: 11, borderRadius: 6, width: '38%' },
  lineFull: { height: 11, borderRadius: 6, width: '100%' },
  btn: { height: 36, borderRadius: 8, width: '100%', marginTop: 4 },
});

// ─── sub-components ───────────────────────────────────────────────────────────

function ContactAvatar({ contact, size = 52 }: { contact: Contact; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>{getInitials(contact)}</Text>
    </View>
  );
}

function ChannelBadge({ type }: { type: ChannelType }) {
  return (
    <View style={styles.badge}>
      <Ionicons name={CHANNEL_ICONS[type]} size={11} color={Colors.textSecondary} />
      <Text style={styles.badgeText}>{CHANNEL_LABELS[type]}</Text>
    </View>
  );
}

function ReminderCard({
  contact,
  reminder,
  onContact,
}: {
  contact: Contact;
  reminder: Reminder;
  onContact: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <ContactAvatar contact={contact} />
        <View style={styles.cardMeta}>
          <Text style={styles.cardName}>
            {contact.firstName} {contact.lastName}
          </Text>
          <View style={styles.cardRecurrenceRow}>
            <Ionicons name="sync-outline" size={12} color={Colors.textSecondary} />
            <Text style={styles.cardRecurrenceText}>{getRecurrenceLabel(reminder.recurrence)}</Text>
          </View>
        </View>
      </View>

      {contact.note ? (
        <Text style={styles.cardNote} numberOfLines={1}>
          "{contact.note}"
        </Text>
      ) : null}

      <View style={styles.cardDateRow}>
        <Ionicons name="calendar-outline" size={13} color={Colors.textSecondary} />
        <Text style={styles.cardDateText}>{formatNextOccurrenceFR(reminder.nextOccurrence)}</Text>
      </View>

      {contact.channels.filter((c) => c.isActive).length > 0 && (
        <View style={styles.badgeRow}>
          {contact.channels.filter((c) => c.isActive).map((ch) => (
            <ChannelBadge key={ch.id} type={ch.type} />
          ))}
        </View>
      )}

      <TouchableOpacity style={styles.contactBtn} onPress={onContact} activeOpacity={0.85}>
        <Text style={styles.contactBtnText}>Contacter</Text>
      </TouchableOpacity>
    </View>
  );
}

function LogItem({ log, contact }: { log: InteractionLog; contact: Contact | undefined }) {
  if (!contact) return null;
  return (
    <View style={styles.logItem}>
      <ContactAvatar contact={contact} size={36} />
      <View style={styles.logInfo}>
        <Text style={styles.logName}>
          {contact.firstName} {contact.lastName}
        </Text>
        <View style={styles.logMeta}>
          <Ionicons name={CHANNEL_ICONS[log.channelType]} size={12} color={Colors.textSecondary} />
          <Text style={styles.logDate}>{formatShortDateFR(log.date)}</Text>
        </View>
      </View>
      <Text style={styles.logStatus}>{STATUS_ICON[log.status]}</Text>
    </View>
  );
}

// ─── screen ───────────────────────────────────────────────────────────────────

type ReminderPair = { reminder: Reminder; contact: Contact };

export default function HomeScreen() {
  const router = useRouter();
  const [upcoming, setUpcoming] = useState<ReminderPair[]>([]);
  const [recentLogs, setRecentLogs] = useState<InteractionLog[]>([]);
  const [contactMap, setContactMap] = useState<Record<string, Contact>>({});
  const [sheetVisible, setSheetVisible] = useState(false);
  const [sheetContact, setSheetContact] = useState<Contact | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    const [contacts, logs] = await Promise.all([getAllContacts(), getAllLogs()]);

    const map: Record<string, Contact> = {};
    contacts.forEach((c) => (map[c.id] = c));
    setContactMap(map);

    const pairs: ReminderPair[] = [];
    contacts.forEach((c) =>
      c.reminders.filter((r) => r.isActive).forEach((r) => pairs.push({ reminder: r, contact: c }))
    );
    pairs.sort(
      (a, b) =>
        new Date(a.reminder.nextOccurrence).getTime() -
        new Date(b.reminder.nextOccurrence).getTime()
    );
    setUpcoming(pairs.slice(0, 3));

    setRecentLogs(
      [...logs]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 5)
    );
    setIsLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openSheet = (contact: Contact) => {
    setSheetContact(contact);
    setSheetVisible(true);
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.greeting}>{getGreeting()}</Text>
          <Text style={styles.subtitle}>{formatTodayFR()}</Text>
        </View>

        {/* Prochains rappels */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Prochains rappels</Text>

          {isLoading ? (
            <>
              <ReminderCardSkeleton />
              <ReminderCardSkeleton />
            </>
          ) : upcoming.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={52} color={Colors.primary} />
              <Text style={styles.emptyTitle}>Aucun rappel configuré</Text>
              <Text style={styles.emptyBody}>
                Ajoutez un contact et configurez votre premier rappel pour ne plus oublier personne.
              </Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={() => router.push('/add-contact')}
                activeOpacity={0.85}
              >
                <Text style={styles.emptyBtnText}>Configurez votre premier rappel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            upcoming.map(({ reminder, contact }) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                contact={contact}
                onContact={() => openSheet(contact)}
              />
            ))
          )}
        </View>

        {/* Interactions récentes */}
        {recentLogs.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Interactions récentes</Text>
            {recentLogs.map((log) => (
              <LogItem key={log.id} log={log} contact={contactMap[log.contactId]} />
            ))}
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/add-contact')}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={30} color={Colors.white} />
      </TouchableOpacity>

      <ChannelSelectorSheet
        contact={sheetContact}
        isVisible={sheetVisible}
        onClose={() => setSheetVisible(false)}
      />
    </View>
  );
}

// ─── styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.base, paddingBottom: 80 },

  header: { marginBottom: Spacing.xl },
  greeting: { fontFamily: FontFamily.bold, fontSize: 28, color: Colors.text },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },

  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontFamily: FontFamily.bold, fontSize: 18, color: Colors.text, marginBottom: Spacing.md },

  // card
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  cardMeta: { flex: 1, marginLeft: Spacing.md },
  cardName: { fontFamily: FontFamily.bold, fontSize: 17, color: Colors.text },
  cardRecurrenceRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  cardRecurrenceText: { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary },
  cardNote: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    marginBottom: Spacing.sm,
  },
  cardDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  cardDateText: { fontFamily: FontFamily.medium, fontSize: 13, color: Colors.textSecondary },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginBottom: Spacing.md },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    gap: 3,
  },
  badgeText: { fontFamily: FontFamily.medium, fontSize: 11, color: Colors.textSecondary },
  contactBtn: {
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.sm,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  contactBtnText: { fontFamily: FontFamily.bold, fontSize: 15, color: Colors.white },

  // avatar
  avatar: {
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: FontFamily.bold, color: Colors.primary },

  // log list
  logItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surface,
    gap: Spacing.md,
  },
  logInfo: { flex: 1 },
  logName: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.text },
  logMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: 2 },
  logDate: { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary },
  logStatus: { fontSize: 16 },

  // empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xxxl,
    gap: Spacing.md,
  },
  emptyTitle: { fontFamily: FontFamily.bold, fontSize: 18, color: Colors.text, textAlign: 'center' },
  emptyBody: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  emptyBtn: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    marginTop: Spacing.sm,
  },
  emptyBtnText: { fontFamily: FontFamily.bold, fontSize: 14, color: Colors.white },

  // FAB
  fab: {
    position: 'absolute',
    bottom: Spacing.xl,
    right: Spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 8,
  },

});
