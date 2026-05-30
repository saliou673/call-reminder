import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Contacts from 'expo-contacts';
import * as Notifications from 'expo-notifications';
import { BorderRadius, Colors, FontFamily, Spacing } from '../../constants/theme';
import { AppSettings, ChannelType } from '../../types';
import { deleteAllData, getSettings, saveSettings } from '../../store/settingsStore';
import { getAllContacts } from '../../store/contactsStore';

// ─── Constants ────────────────────────────────────────────────────────────────

const HOURS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}h`);
const ITEM_H = 48;

const RENOTIFY_OPTIONS = [
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '1h', value: 60 },
  { label: 'Jamais', value: 0 },
];

const CHANNEL_OPTIONS: { type: ChannelType; label: string; emoji: string }[] = [
  { type: 'phone', label: 'Téléphone', emoji: '📞' },
  { type: 'whatsapp', label: 'WhatsApp', emoji: '💬' },
  { type: 'messenger', label: 'Messenger', emoji: '💙' },
  { type: 'telegram', label: 'Telegram', emoji: '✈️' },
  { type: 'facetime', label: 'FaceTime', emoji: '📱' },
];

// ─── Hour Picker Modal ────────────────────────────────────────────────────────

function HourPickerModal({
  visible,
  initialHour,
  title,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  initialHour: number;
  title: string;
  onConfirm: (hour: number) => void;
  onClose: () => void;
}) {
  const ref = useRef<ScrollView>(null);
  const [selected, setSelected] = useState(initialHour);

  useEffect(() => {
    if (visible) {
      setSelected(initialHour);
      setTimeout(() => {
        ref.current?.scrollTo({ y: initialHour * ITEM_H, animated: false });
      }, 120);
    }
  }, [visible, initialHour]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={pickerStyles.overlay} onPress={onClose}>
        <Pressable style={pickerStyles.sheet}>
          <View style={pickerStyles.handle} />
          <Text style={pickerStyles.title}>{title}</Text>

          <View style={pickerStyles.drum}>
            <View style={pickerStyles.highlight} pointerEvents="none" />
            <ScrollView
              ref={ref}
              showsVerticalScrollIndicator={false}
              snapToInterval={ITEM_H}
              decelerationRate="fast"
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
                setSelected(Math.max(0, Math.min(23, idx)));
              }}
              contentContainerStyle={{ paddingVertical: ITEM_H }}
            >
              {HOURS.map((h, i) => (
                <View key={i} style={pickerStyles.item}>
                  <Text style={[pickerStyles.itemText, i === selected && pickerStyles.itemTextActive]}>
                    {h}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>

          <TouchableOpacity
            style={pickerStyles.confirmBtn}
            onPress={() => { onConfirm(selected); onClose(); }}
            activeOpacity={0.85}
          >
            <Text style={pickerStyles.confirmText}>Confirmer</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const pickerStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    paddingBottom: Spacing.xxxl,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D0C8B8',
    alignSelf: 'center',
    marginBottom: Spacing.base,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.base,
  },
  drum: {
    height: ITEM_H * 3,
    overflow: 'hidden',
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.xl,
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
    fontSize: 22,
    color: Colors.textSecondary,
  },
  itemTextActive: {
    color: Colors.primary,
    fontFamily: FontFamily.bold,
  },
  confirmBtn: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
  },
  confirmText: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Colors.white,
  },
});

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeader({ emoji, title }: { emoji: string; title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionEmoji}>{emoji}</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

function PermissionRow({
  emoji,
  label,
  granted,
}: {
  emoji: string;
  label: string;
  granted: boolean;
}) {
  return (
    <View style={styles.permRow}>
      <Text style={styles.permEmoji}>{emoji}</Text>
      <Text style={styles.permLabel}>{label}</Text>
      <View style={{ flex: 1 }} />
      <Text style={styles.permStatus}>{granted ? '✅' : '⚠️'}</Text>
      <TouchableOpacity
        style={styles.gererBtn}
        onPress={() => Linking.openSettings()}
        activeOpacity={0.7}
      >
        <Text style={styles.gererText}>Gérer</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [contactsPerm, setContactsPerm] = useState(false);
  const [notifPerm, setNotifPerm] = useState(false);
  const [hourModal, setHourModal] = useState<'start' | 'end' | null>(null);

  useEffect(() => {
    getSettings().then(setSettings);
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    const c = await Contacts.getPermissionsAsync();
    setContactsPerm(c.status === 'granted');
    const n = await Notifications.getPermissionsAsync();
    setNotifPerm(n.status === 'granted');
  };

  const update = useCallback(
    async (patch: Partial<AppSettings>) => {
      if (!settings) return;
      const next = { ...settings, ...patch };
      setSettings(next);
      await saveSettings(next);
    },
    [settings]
  );

  const handleExport = async () => {
    const contacts = await getAllContacts();
    if (contacts.length === 0) {
      Alert.alert('Aucun contact', 'Vous n\'avez aucun contact à exporter.');
      return;
    }
    const json = JSON.stringify(contacts, null, 2);
    await Share.share({ message: json, title: 'Mes contacts CallRemind' });
  };

  const handleDeleteAll = () => {
    Alert.alert(
      'Supprimer toutes les données',
      'Cette action est irréversible. Tous vos contacts, rappels et logs seront effacés.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer définitivement',
          style: 'destructive',
          onPress: async () => {
            await deleteAllData();
            setSettings({
              silenceStart: 8,
              silenceEnd: 21,
              renotifyAfterMinutes: 30,
              defaultChannelType: undefined,
              syncNativeContacts: false,
              openCallDirectly: false,
            });
            Alert.alert('Données effacées', 'Toutes vos données ont été supprimées.');
          },
        },
      ]
    );
  };

  if (!settings) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Chargement…</Text>
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Page title */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Réglages</Text>
          <Text style={styles.pageSubtitle}>
            Personnalisez votre expérience pour des relations plus humaines.
          </Text>
        </View>

        {/* ── Section Notifications ───────────────── */}
        <SectionHeader emoji="🌙" title="Notifications" />
        <View style={styles.card}>
          {/* Silence range */}
          <Text style={styles.cardLabel}>Plage de silence</Text>
          <Text style={styles.cardSub}>Ne pas notifier entre :</Text>
          <View style={styles.timeRow}>
            <View style={styles.timeBlock}>
              <Text style={styles.timeBlockLabel}>De</Text>
              <TouchableOpacity
                style={styles.timePill}
                onPress={() => setHourModal('start')}
                activeOpacity={0.8}
              >
                <Text style={styles.timePillText}>
                  {String(settings.silenceStart).padStart(2, '0')}h
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.timeSep}>→</Text>
            <View style={styles.timeBlock}>
              <Text style={styles.timeBlockLabel}>À</Text>
              <TouchableOpacity
                style={styles.timePill}
                onPress={() => setHourModal('end')}
                activeOpacity={0.8}
              >
                <Text style={styles.timePillText}>
                  {String(settings.silenceEnd).padStart(2, '0')}h
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Divider />

          {/* Re-notify */}
          <Text style={styles.cardLabel}>Re-notifier si pas de réponse</Text>
          <View style={styles.chipRow}>
            {RENOTIFY_OPTIONS.map((o) => (
              <TouchableOpacity
                key={o.value}
                style={[
                  styles.chip,
                  settings.renotifyAfterMinutes === o.value && styles.chipActive,
                ]}
                onPress={() => update({ renotifyAfterMinutes: o.value })}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.chipText,
                    settings.renotifyAfterMinutes === o.value && styles.chipTextActive,
                  ]}
                >
                  {o.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Section Appels ──────────────────────── */}
        <SectionHeader emoji="📞" title="Appels" />
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Canal par défaut</Text>
          <View style={styles.chipRow}>
            {CHANNEL_OPTIONS.map((o) => (
              <TouchableOpacity
                key={o.type}
                style={[
                  styles.chip,
                  settings.defaultChannelType === o.type && styles.chipActive,
                ]}
                onPress={() => update({ defaultChannelType: o.type })}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.chipText,
                    settings.defaultChannelType === o.type && styles.chipTextActive,
                  ]}
                >
                  {o.emoji} {o.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Divider />

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>
                Ouvrir l'appel directement depuis la notification
              </Text>
            </View>
            <Switch
              value={settings.openCallDirectly}
              onValueChange={(v) => update({ openCallDirectly: v })}
              trackColor={{ true: Colors.primary, false: '#D4D4D4' }}
              thumbColor={Colors.white}
            />
          </View>
        </View>

        {/* ── Section Contacts ────────────────────── */}
        <SectionHeader emoji="👥" title="Contacts" />
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>
                Synchroniser les photos depuis les contacts natifs
              </Text>
            </View>
            <Switch
              value={settings.syncNativeContacts}
              onValueChange={(v) => update({ syncNativeContacts: v })}
              trackColor={{ true: Colors.primary, false: '#D4D4D4' }}
              thumbColor={Colors.white}
            />
          </View>

          <Divider />

          <Text style={styles.cardLabel}>Permissions</Text>
          <PermissionRow emoji="👥" label="Contacts" granted={contactsPerm} />
          <PermissionRow emoji="🔔" label="Notifications" granted={notifPerm} />
          <PermissionRow emoji="📞" label="Téléphone" granted={true} />
        </View>

        {/* ── Section Données ─────────────────────── */}
        <SectionHeader emoji="💾" title="Données" />
        <View style={styles.card}>
          <TouchableOpacity style={styles.actionRow} onPress={handleExport} activeOpacity={0.8}>
            <Text style={styles.exportIcon}>📤</Text>
            <Text style={styles.exportLabel}>Exporter mes contacts</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <Divider />

          <TouchableOpacity style={styles.actionRow} onPress={handleDeleteAll} activeOpacity={0.8}>
            <Text style={styles.deleteIcon}>🗑️</Text>
            <Text style={styles.deleteLabel}>Supprimer toutes les données</Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.version}>Version 1.0.0 · CallRemind © 2025</Text>
      </ScrollView>

      {/* Hour picker modals */}
      <HourPickerModal
        visible={hourModal === 'start'}
        initialHour={settings.silenceStart}
        title="Début du silence"
        onConfirm={(h) => update({ silenceStart: h })}
        onClose={() => setHourModal(null)}
      />
      <HourPickerModal
        visible={hourModal === 'end'}
        initialHour={settings.silenceEnd}
        title="Fin du silence"
        onConfirm={(h) => update({ silenceEnd: h })}
        onClose={() => setHourModal(null)}
      />
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl },

  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: { fontFamily: FontFamily.regular, fontSize: 15, color: Colors.textSecondary },

  pageHeader: { marginBottom: Spacing.xl },
  pageTitle: { fontFamily: FontFamily.bold, fontSize: 28, color: Colors.primary },
  pageSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
    marginTop: Spacing.sm,
  },
  sectionEmoji: { fontSize: 18 },
  sectionTitle: { fontFamily: FontFamily.bold, fontSize: 18, color: Colors.text },

  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.base,
    marginBottom: Spacing.xl,
    shadowColor: '#855300',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F5EDD8',
  },

  cardLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  cardSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },

  divider: { height: 1, backgroundColor: Colors.surface, marginVertical: Spacing.md },

  // Time row
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    marginBottom: Spacing.sm,
  },
  timeBlock: { alignItems: 'center', gap: Spacing.xs },
  timeBlockLabel: { fontFamily: FontFamily.medium, fontSize: 12, color: Colors.textSecondary },
  timePill: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  timePillText: { fontFamily: FontFamily.bold, fontSize: 22, color: Colors.primary },
  timeSep: { fontFamily: FontFamily.medium, fontSize: 18, color: Colors.textSecondary, marginTop: 18 },

  // Chips
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontFamily: FontFamily.medium, fontSize: 13, color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },

  // Toggle
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
  },
  toggleLabel: { fontFamily: FontFamily.medium, fontSize: 15, color: Colors.text },

  // Permissions
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  permEmoji: { fontSize: 16 },
  permLabel: { fontFamily: FontFamily.medium, fontSize: 15, color: Colors.text },
  permStatus: { fontSize: 16 },
  gererBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.sm,
    marginLeft: Spacing.xs,
  },
  gererText: { fontFamily: FontFamily.bold, fontSize: 12, color: Colors.primary },

  // Actions
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  exportIcon: { fontSize: 20 },
  exportLabel: { flex: 1, fontFamily: FontFamily.medium, fontSize: 15, color: Colors.text },
  deleteIcon: { fontSize: 20 },
  deleteLabel: { flex: 1, fontFamily: FontFamily.bold, fontSize: 15, color: Colors.error },
  chevron: { fontSize: 20, color: Colors.textSecondary },

  version: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.base,
  },
});
