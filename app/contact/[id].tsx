import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, FontFamily, Spacing } from '../../constants/theme';
import {
  deleteContact,
  getAllLogs,
  getContactById,
  saveContact,
  saveLog,
} from '../../store/contactsStore';
import { Channel, ChannelType, Contact, InteractionLog, Reminder } from '../../types';

// ─── Constants ────────────────────────────────────────────────────────────────

const CHANNEL_META: Record<ChannelType, {
  label: string;
  subtitle: string;
  iconColor: string;
  iconBg: string;
  emoji: string;
}> = {
  phone:    { label: 'Appel Vocal',  subtitle: 'Via réseau mobile',    iconColor: '#2E7D32', iconBg: '#E8F5E9', emoji: '📞' },
  whatsapp: { label: 'WhatsApp',     subtitle: 'Message ou appel',     iconColor: '#25D366', iconBg: '#E8F5E9', emoji: '💬' },
  messenger:{ label: 'Messenger',    subtitle: 'Message ou appel',     iconColor: '#0084FF', iconBg: '#E3F2FF', emoji: '💙' },
  telegram: { label: 'Telegram',     subtitle: 'Message ou appel',     iconColor: '#0088CC', iconBg: '#E3F2FF', emoji: '✈️' },
  facetime: { label: 'FaceTime',     subtitle: 'Appel vidéo',          iconColor: '#34C759', iconBg: '#E8F5E9', emoji: '📱' },
  other:    { label: 'Autre',        subtitle: 'Canal personnalisé',   iconColor: Colors.textSecondary, iconBg: Colors.surface, emoji: '📡' },
};

const STATUS_DISPLAY: Record<InteractionLog['status'], { icon: string }> = {
  done:      { icon: '✅' },
  missed:    { icon: '❌' },
  postponed: { icon: '⏩' },
};

const LOG_ACTION_LABELS: Record<ChannelType, string> = {
  phone:    'Appel vocal',
  whatsapp: 'Message WhatsApp',
  messenger:'Message Messenger',
  telegram: 'Message Telegram',
  facetime: 'Appel FaceTime',
  other:    'Contact',
};

const POSTPONE_OPTIONS = [
  { label: 'Demain',          days: 1  },
  { label: 'Dans 3 jours',    days: 3  },
  { label: 'Dans 1 semaine',  days: 7  },
  { label: 'Dans 2 semaines', days: 14 },
];

const MONTHS_SHORT = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];
const MONTHS_LONG  = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0) ?? ''}`.toUpperCase();
}

function buildChannelURL(type: ChannelType, value: string): string {
  switch (type) {
    case 'phone':    return `tel:${value}`;
    case 'whatsapp': return `whatsapp://send?phone=${encodeURIComponent(value)}`;
    case 'messenger':return `fb-messenger://user/${value}`;
    case 'telegram': return `tg://resolve?domain=${value}`;
    case 'facetime': return `facetime://${value}`;
    default:         return '';
  }
}

function formatNextOccurrence(isoDate: string): string {
  const date = new Date(isoDate);
  const now  = new Date();
  const tom  = new Date(now);
  tom.setDate(now.getDate() + 1);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth()    === b.getMonth()    &&
    a.getDate()     === b.getDate();

  const t = `${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
  if (sameDay(date, now)) return `Aujourd'hui à ${t}`;
  if (sameDay(date, tom)) return `Demain à ${t}`;
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} à ${t}`;
}

function formatRecurrenceLabel(reminder: Reminder): string {
  const { recurrence } = reminder;
  const { time } = recurrence;
  const t = `${String(time.hour).padStart(2,'0')}:${String(time.minute).padStart(2,'0')}`;
  const DAY = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];

  switch (recurrence.type) {
    case 'weekly': {
      const days = (recurrence.daysOfWeek ?? []).map(d => DAY[d]).join(', ');
      return days ? `Chaque ${days} à ${t}` : `Hebdomadaire à ${t}`;
    }
    case 'interval': return `Tous les ${recurrence.intervalDays ?? 7} jours à ${t}`;
    case 'monthly':  return `Le ${recurrence.dayOfMonth ?? 1} du mois à ${t}`;
    case 'custom':   return `Jours personnalisés à ${t}`;
    default:         return `À ${t}`;
  }
}

function formatLogDate(isoDate: string): string {
  const d = new Date(isoDate);
  const t = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} • ${t}`;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

const HEADER_H = 310;

export default function ContactProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [contact, setContact]         = useState<Contact | null>(null);
  const [logs, setLogs]               = useState<InteractionLog[]>([]);
  const [loading, setLoading]         = useState(true);
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [pendingCh, setPendingCh]     = useState<Channel | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showPostpone, setShowPostpone] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      Promise.all([getContactById(id), getAllLogs()]).then(([c, all]) => {
        setContact(c);
        setLogs(
          all
            .filter(l => l.contactId === id)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
        );
        setLoading(false);
      });
    }, [id]),
  );

  const onChannelTap = useCallback((ch: Channel) => {
    if (!ch.value.trim()) return;
    const url = buildChannelURL(ch.type, ch.value);
    if (url) Linking.openURL(url).catch(() => {});
    setPendingCh(ch);
    setShowConfirm(true);
  }, []);

  const handleLogResult = useCallback(async (status: InteractionLog['status']) => {
    if (!pendingCh || !contact) return;
    const log: InteractionLog = {
      id: Crypto.randomUUID(),
      contactId: contact.id,
      channelType: pendingCh.type,
      status,
      date: new Date().toISOString(),
    };
    await saveLog(log);
    setLogs(prev => [log, ...prev]);
    setShowConfirm(false);
    setPendingCh(null);
  }, [pendingCh, contact]);

  const toggleReminder = useCallback(async () => {
    if (!contact) return;
    const updated: Contact = {
      ...contact,
      reminders: contact.reminders.map((r, i) =>
        i === 0 ? { ...r, isActive: !r.isActive } : r,
      ),
      updatedAt: new Date().toISOString(),
    };
    await saveContact(updated);
    setContact(updated);
  }, [contact]);

  const handlePostpone = useCallback(async (days: number) => {
    if (!contact) return;
    const reminder = contact.reminders[0];
    if (!reminder) return;
    const next = new Date();
    next.setDate(next.getDate() + days);
    next.setHours(reminder.recurrence.time.hour, reminder.recurrence.time.minute, 0, 0);
    const updated: Contact = {
      ...contact,
      reminders: contact.reminders.map((r, i) =>
        i === 0 ? { ...r, nextOccurrence: next.toISOString() } : r,
      ),
      updatedAt: new Date().toISOString(),
    };
    await saveContact(updated);
    setContact(updated);
    setShowPostpone(false);
  }, [contact]);

  const handleDelete = useCallback(() => {
    if (!contact) return;
    Alert.alert(
      'Supprimer le contact',
      `Voulez-vous vraiment supprimer ${contact.firstName} ${contact.lastName} ? Cette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            await deleteContact(contact.id);
            router.replace('/(tabs)');
          },
        },
      ],
    );
  }, [contact]);

  if (loading || !contact) {
    return (
      <View style={styles.loader}>
        <Text style={styles.loaderText}>Chargement...</Text>
      </View>
    );
  }

  const reminder     = contact.reminders[0] ?? null;
  const displayLogs  = showAllLogs ? logs : logs.slice(0, 10);

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.flex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
      >
        {/* ── Immersive Header ──────────────────────────────────────────── */}
        <View style={styles.headerContainer}>
          {contact.photo ? (
            <Image
              source={{ uri: contact.photo }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.headerInitialsBg]}>
              <Text style={styles.headerInitialsText}>
                {getInitials(contact.firstName, contact.lastName)}
              </Text>
            </View>
          )}

          {/* Gradient simulation */}
          <View style={styles.gradL1} pointerEvents="none" />
          <View style={styles.gradL2} pointerEvents="none" />
          <View style={styles.gradL3} pointerEvents="none" />

          {/* Name + relation + quick channels */}
          <View style={[styles.headerContent, { paddingTop: insets.top + 48 }]}>
            <Text style={styles.contactName} numberOfLines={1}>
              {contact.firstName} {contact.lastName}
            </Text>
            <View style={styles.relationChip}>
              <Text style={styles.relationChipText}>{contact.relationTag}</Text>
            </View>
            <View style={styles.quickRow}>
              {contact.channels
                .filter(ch => ch.value.trim())
                .slice(0, 4)
                .map(ch => (
                  <TouchableOpacity
                    key={ch.id}
                    style={[styles.quickBtn, { backgroundColor: CHANNEL_META[ch.type].iconBg }]}
                    onPress={() => onChannelTap(ch)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.quickEmoji}>{CHANNEL_META[ch.type].emoji}</Text>
                  </TouchableOpacity>
                ))}
            </View>
          </View>
        </View>

        {/* ── Main Content ──────────────────────────────────────────────── */}
        <View style={styles.content}>

          {/* Prochain rappel */}
          {reminder && (
            <View style={styles.reminderCard}>
              <View style={styles.reminderLeft}>
                <View style={styles.reminderIconWrap}>
                  <Text style={styles.reminderIconEmoji}>🔔</Text>
                </View>
                <View style={styles.reminderInfo}>
                  <Text style={styles.reminderSuperLabel}>PROCHAIN RAPPEL</Text>
                  <Text style={styles.reminderDate}>{formatNextOccurrence(reminder.nextOccurrence)}</Text>
                  <Text style={styles.reminderRecurrence}>{formatRecurrenceLabel(reminder)}</Text>
                </View>
              </View>
              <Switch
                value={reminder.isActive}
                onValueChange={toggleReminder}
                trackColor={{ true: Colors.primary, false: '#D4D4D4' }}
                thumbColor={Colors.white}
              />
            </View>
          )}

          {/* Contacter maintenant */}
          <Text style={styles.sectionTitle}>Contacter maintenant</Text>
          <View style={styles.channelList}>
            {contact.channels.map(ch => {
              const configured = ch.value.trim() !== '';
              const meta = CHANNEL_META[ch.type];
              return (
                <TouchableOpacity
                  key={ch.id}
                  style={[styles.channelCard, !configured && styles.channelCardOff]}
                  onPress={() => configured && onChannelTap(ch)}
                  activeOpacity={configured ? 0.78 : 1}
                >
                  <View style={[styles.channelIconWrap, { backgroundColor: configured ? meta.iconBg : Colors.surface }]}>
                    <Text style={styles.channelEmoji}>{meta.emoji}</Text>
                  </View>
                  <View style={styles.channelInfo}>
                    <Text style={[styles.channelLabel, !configured && styles.channelLabelOff]}>
                      {meta.label}
                    </Text>
                    <Text style={styles.channelSub}>
                      {configured ? meta.subtitle : 'Non configuré'}
                    </Text>
                  </View>
                  {configured && <Text style={styles.chevron}>›</Text>}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Note */}
          {!!contact.note && (
            <View style={styles.noteCard}>
              <View style={styles.noteHeader}>
                <Text style={styles.noteIcon}>≡</Text>
                <Text style={styles.noteTitle}>NOTE DU CONTACT</Text>
              </View>
              <Text style={styles.noteText}>"{contact.note}"</Text>
            </View>
          )}

          {/* Historique */}
          <View style={styles.historyHeader}>
            <Text style={styles.sectionTitle}>Historique</Text>
            {logs.length > 10 && !showAllLogs && (
              <TouchableOpacity onPress={() => setShowAllLogs(true)}>
                <Text style={styles.seeAll}>Voir tout ↗</Text>
              </TouchableOpacity>
            )}
          </View>

          {logs.length === 0 ? (
            <View style={styles.historyEmpty}>
              <Text style={styles.historyEmptyText}>Aucune interaction enregistrée</Text>
            </View>
          ) : (
            displayLogs.map(log => {
              const meta = CHANNEL_META[log.channelType];
              return (
                <View
                  key={log.id}
                  style={[styles.historyItem, log.status === 'missed' && styles.historyItemMissed]}
                >
                  <View style={[styles.historyIconWrap, { backgroundColor: meta.iconBg }]}>
                    <Text style={styles.historyEmoji}>{meta.emoji}</Text>
                  </View>
                  <View style={styles.historyInfo}>
                    <Text style={styles.historyAction}>{LOG_ACTION_LABELS[log.channelType]}</Text>
                    <Text style={styles.historyDate}>{formatLogDate(log.date)}</Text>
                  </View>
                  <Text style={styles.historyStatus}>{STATUS_DISPLAY[log.status].icon}</Text>
                </View>
              );
            })
          )}

          {/* Danger zone */}
          <View style={styles.dangerZone}>
            <TouchableOpacity onPress={handleDelete} activeOpacity={0.7}>
              <Text style={styles.deleteBtn}>Supprimer ce contact</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* ── Floating back & edit ──────────────────────────────────────────── */}
      <TouchableOpacity
        style={[styles.floatBtn, styles.floatBtnLeft, { top: insets.top + Spacing.sm }]}
        onPress={() => router.back()}
        activeOpacity={0.8}
      >
        <Text style={styles.floatBtnText}>←</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.floatBtn, styles.floatBtnRight, { top: insets.top + Spacing.sm }]}
        onPress={() => router.push(`/add-contact?contactId=${contact.id}`)}
        activeOpacity={0.8}
      >
        <Text style={styles.floatEditText}>✏️</Text>
      </TouchableOpacity>

      {/* ── Bottom action bar ─────────────────────────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={styles.modifyBtn}
          onPress={() => router.push(`/add-contact?contactId=${contact.id}`)}
          activeOpacity={0.85}
        >
          <Text style={styles.modifyBtnText}>✏️  Modifier</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.postponeBtn}
          onPress={() => setShowPostpone(true)}
          activeOpacity={0.85}
        >
          <Text style={styles.postponeBtnText}>🕐  Reporter</Text>
        </TouchableOpacity>
      </View>

      {/* ── Confirmation sheet ────────────────────────────────────────────── */}
      <Modal visible={showConfirm} transparent animationType="slide" onRequestClose={() => setShowConfirm(false)}>
        <Pressable style={styles.overlay} onPress={() => setShowConfirm(false)}>
          <Pressable style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Marquer comme contacté ?</Text>
            {pendingCh && (
              <Text style={styles.sheetSub}>
                {CHANNEL_META[pendingCh.type].emoji}  {CHANNEL_META[pendingCh.type].label}
              </Text>
            )}
            <View style={styles.confirmOptions}>
              {([
                { status: 'done'      as const, label: 'Fait',    icon: '✅', bg: '#E8F5E9' },
                { status: 'missed'   as const, label: 'Manqué',  icon: '❌', bg: '#FFEBEE' },
                { status: 'postponed'as const, label: 'Reporter', icon: '⏩', bg: '#FFF8E1' },
              ]).map(opt => (
                <TouchableOpacity
                  key={opt.status}
                  style={[styles.confirmOpt, { backgroundColor: opt.bg }]}
                  onPress={() => handleLogResult(opt.status)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.confirmOptIcon}>{opt.icon}</Text>
                  <Text style={styles.confirmOptText}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.sheetCancel} onPress={() => setShowConfirm(false)} activeOpacity={0.8}>
              <Text style={styles.sheetCancelText}>Annuler</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Postpone sheet ───────────────────────────────────────────────── */}
      <Modal visible={showPostpone} transparent animationType="slide" onRequestClose={() => setShowPostpone(false)}>
        <Pressable style={styles.overlay} onPress={() => setShowPostpone(false)}>
          <Pressable style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Reporter le rappel</Text>
            {POSTPONE_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.days}
                style={styles.postponeOpt}
                onPress={() => handlePostpone(opt.days)}
                activeOpacity={0.8}
              >
                <Text style={styles.postponeOptText}>{opt.label}</Text>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.sheetCancel} onPress={() => setShowPostpone(false)} activeOpacity={0.8}>
              <Text style={styles.sheetCancelText}>Annuler</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen:     { flex: 1, backgroundColor: Colors.background },
  flex:       { flex: 1 },
  loader:     { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background },
  loaderText: { fontFamily: FontFamily.medium, fontSize: 16, color: Colors.textSecondary },

  // Header
  headerContainer: { height: HEADER_H, overflow: 'hidden' },
  headerInitialsBg: {
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInitialsText: { fontFamily: FontFamily.bold, fontSize: 80, color: Colors.white },

  // Gradient layers (simulate top-transparent → bottom-opaque)
  gradL1: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: HEADER_H * 0.55,
    backgroundColor: Colors.background,
    opacity: 0.55,
  },
  gradL2: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: HEADER_H * 0.38,
    backgroundColor: Colors.background,
    opacity: 0.60,
  },
  gradL3: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: HEADER_H * 0.22,
    backgroundColor: Colors.background,
    opacity: 0.72,
  },

  headerContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.lg,
  },
  contactName: {
    fontFamily: FontFamily.bold,
    fontSize: 34,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  relationChip: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 3,
    marginBottom: Spacing.md,
  },
  relationChipText: { fontFamily: FontFamily.medium, fontSize: 12, color: Colors.white },
  quickRow: { flexDirection: 'row', gap: Spacing.sm },
  quickBtn: {
    width: 48, height: 48,
    borderRadius: BorderRadius.full,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14, shadowRadius: 4,
    elevation: 3,
  },
  quickEmoji: { fontSize: 22 },

  // Content
  content: { paddingHorizontal: Spacing.base, paddingTop: Spacing.lg },

  // Reminder card
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.base,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: '#FDE68A',
    shadowColor: Colors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8,
    elevation: 2,
  },
  reminderLeft:     { flexDirection: 'row', alignItems: 'center', flex: 1, gap: Spacing.md },
  reminderIconWrap: {
    width: 44, height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  reminderIconEmoji:   { fontSize: 20 },
  reminderInfo:        { flex: 1 },
  reminderSuperLabel:  { fontFamily: FontFamily.medium, fontSize: 10, color: Colors.textSecondary, letterSpacing: 0.9, marginBottom: 2 },
  reminderDate:        { fontFamily: FontFamily.bold, fontSize: 17, color: Colors.text },
  reminderRecurrence:  { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary, marginTop: 2 },

  // Section title
  sectionTitle: { fontFamily: FontFamily.bold, fontSize: 22, color: Colors.text, marginBottom: Spacing.md },

  // Channel cards
  channelList: { gap: Spacing.md, marginBottom: Spacing.xl },
  channelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 22,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#FDE68A',
    shadowColor: Colors.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05, shadowRadius: 12,
    elevation: 2,
    gap: Spacing.base,
  },
  channelCardOff:  { opacity: 0.48, borderColor: Colors.surface },
  channelIconWrap: { width: 56, height: 56, borderRadius: BorderRadius.full, alignItems: 'center', justifyContent: 'center' },
  channelEmoji:    { fontSize: 28 },
  channelInfo:     { flex: 1 },
  channelLabel:    { fontFamily: FontFamily.bold, fontSize: 17, color: Colors.text },
  channelLabelOff: { color: Colors.textSecondary },
  channelSub:      { fontFamily: FontFamily.regular, fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  chevron:         { fontSize: 26, color: Colors.textSecondary },

  // Note
  noteCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.base,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.primary + '28',
  },
  noteHeader:  { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginBottom: Spacing.xs },
  noteIcon:    { fontSize: 16, color: Colors.secondary },
  noteTitle:   { fontFamily: FontFamily.bold, fontSize: 11, color: Colors.secondary, letterSpacing: 0.9 },
  noteText:    { fontFamily: FontFamily.regular, fontSize: 15, color: Colors.textSecondary, fontStyle: 'italic', lineHeight: 22 },

  // History
  historyHeader:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.md },
  seeAll:           { fontFamily: FontFamily.medium, fontSize: 13, color: Colors.primary },
  historyEmpty:     { alignItems: 'center', paddingVertical: Spacing.xl },
  historyEmptyText: { fontFamily: FontFamily.regular, fontSize: 14, color: Colors.textSecondary },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.surface,
    gap: Spacing.base,
  },
  historyItemMissed: { opacity: 0.65 },
  historyIconWrap:   { width: 44, height: 44, borderRadius: BorderRadius.full, alignItems: 'center', justifyContent: 'center' },
  historyEmoji:      { fontSize: 20 },
  historyInfo:       { flex: 1 },
  historyAction:     { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.text },
  historyDate:       { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  historyStatus:     { fontSize: 18 },

  // Danger zone
  dangerZone: { alignItems: 'center', paddingVertical: Spacing.xl, marginTop: Spacing.base },
  deleteBtn:  { fontFamily: FontFamily.medium, fontSize: 15, color: Colors.error },

  // Floating buttons
  floatBtn: {
    position: 'absolute',
    width: 40, height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12, shadowRadius: 4,
    elevation: 4,
  },
  floatBtnLeft:  { left: Spacing.base },
  floatBtnRight: { right: Spacing.base },
  floatBtnText:  { fontSize: 20, color: Colors.text, fontFamily: FontFamily.bold },
  floatEditText: { fontSize: 16 },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
    backgroundColor: 'rgba(254,252,232,0.97)',
    borderTopWidth: 1,
    borderColor: Colors.surface,
  },
  modifyBtn: {
    flex: 1, height: 52,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  modifyBtnText: { fontFamily: FontFamily.bold, fontSize: 15, color: Colors.primary },
  postponeBtn: {
    flex: 1, height: 52,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8,
    elevation: 4,
  },
  postponeBtnText: { fontFamily: FontFamily.bold, fontSize: 15, color: Colors.white },

  // Modals
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.46)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    paddingBottom: Spacing.xxxl,
    paddingTop: Spacing.sm,
  },
  sheetHandle: {
    width: 40, height: 4,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    alignSelf: 'center',
    marginBottom: Spacing.base,
  },
  sheetTitle:    { fontFamily: FontFamily.bold, fontSize: 18, color: Colors.text, textAlign: 'center', marginBottom: Spacing.xs },
  sheetSub:      { fontFamily: FontFamily.regular, fontSize: 14, color: Colors.textSecondary, textAlign: 'center', marginBottom: Spacing.lg },
  confirmOptions:{ flexDirection: 'row', paddingHorizontal: Spacing.base, gap: Spacing.md, marginBottom: Spacing.base },
  confirmOpt:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.base, borderRadius: BorderRadius.lg, gap: Spacing.xs },
  confirmOptIcon:{ fontSize: 26 },
  confirmOptText:{ fontFamily: FontFamily.medium, fontSize: 13, color: Colors.text },
  sheetCancel: {
    alignItems: 'center',
    paddingVertical: Spacing.base,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.xs,
    borderTopWidth: 1,
    borderColor: Colors.surface,
  },
  sheetCancelText: { fontFamily: FontFamily.bold, fontSize: 15, color: Colors.textSecondary },
  postponeOpt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.base,
    borderTopWidth: 1,
    borderColor: Colors.surface,
  },
  postponeOptText: { fontFamily: FontFamily.medium, fontSize: 16, color: Colors.text },
});
