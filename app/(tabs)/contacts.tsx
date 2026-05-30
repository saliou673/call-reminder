import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import ChannelSelectorSheet from '../../components/ChannelSelectorSheet';
import { BorderRadius, Colors, FontFamily, Spacing } from '../../constants/theme';
import { deleteContact, getAllContacts } from '../../store/contactsStore';
import { Channel, ChannelType, Contact, Reminder } from '../../types';

// ─── Skeleton ─────────────────────────────────────────────────────────────────

const skeletonStyles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  row: { flexDirection: 'row', gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  name: { height: 14, borderRadius: 7, width: '55%' },
  tag: { height: 11, borderRadius: 6, width: '30%' },
  btn: { height: 32, borderRadius: 8, width: '65%', marginTop: 2 },
});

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
  return <Animated.View style={[{ backgroundColor: '#F3ECD8' }, style, { opacity }]} />;
}

function ContactCardSkeleton() {
  return (
    <View style={skeletonStyles.card}>
      <View style={skeletonStyles.row}>
        <Skeleton style={skeletonStyles.avatar} />
        <View style={{ flex: 1, gap: 10 }}>
          <Skeleton style={skeletonStyles.name} />
          <Skeleton style={skeletonStyles.tag} />
          <Skeleton style={skeletonStyles.btn} />
        </View>
      </View>
    </View>
  );
}

// ─── Constants ────────────────────────────────────────────────────────────────

const FILTER_TAGS = ['Tous', 'Famille', 'Ami', 'Collègue', 'Autre'];
const SWIPE_WIDTH = 160;

const CHANNEL_META: Record<ChannelType, { emoji: string; color: string }> = {
  phone: { emoji: '📞', color: '#16A34A' },
  whatsapp: { emoji: '💬', color: '#25D366' },
  messenger: { emoji: '💬', color: '#0084FF' },
  telegram: { emoji: '✈️', color: '#2AABEE' },
  facetime: { emoji: '📱', color: '#34AADC' },
  other: { emoji: '📡', color: Colors.textSecondary },
};

const DAY_NAMES = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const FULL_DAY_NAMES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(contact: Contact): string {
  return `${contact.firstName[0] ?? ''}${contact.lastName[0] ?? ''}`.toUpperCase();
}

function formatNextReminder(reminder: Reminder | undefined): { text: string; isPast: boolean } {
  if (!reminder) return { text: 'Aucun rappel', isPast: false };
  const date = new Date(reminder.nextOccurrence);
  const now = new Date();
  const isPast = date < now;
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);

  let dayLabel: string;
  if (target.getTime() === today.getTime()) dayLabel = 'Aujourd\'hui';
  else if (target.getTime() === tomorrow.getTime()) dayLabel = 'Demain';
  else dayLabel = FULL_DAY_NAMES[date.getDay()];

  return { text: `${dayLabel} · ${h}h${m}`, isPast };
}

function daysSince(isoDate: string): string {
  const diff = Math.floor((Date.now() - new Date(isoDate).getTime()) / 86_400_000);
  if (diff <= 0) return "Vu aujourd'hui";
  if (diff === 1) return 'Vu hier';
  return `Vu il y a ${diff}j`;
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({ contact }: { contact: Contact }) {
  const activeChannels = contact.channels.filter((c) => c.isActive).slice(0, 2);

  return (
    <View style={styles.avatarWrapper}>
      <View style={styles.avatar}>
        <Text style={styles.avatarInitials}>{getInitials(contact)}</Text>
      </View>
      {activeChannels.map((ch, i) => (
        <View
          key={ch.id}
          style={[
            styles.channelBadge,
            { backgroundColor: CHANNEL_META[ch.type].color, right: i * 18 },
          ]}
        >
          <Text style={styles.channelBadgeEmoji}>{CHANNEL_META[ch.type].emoji}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Contact Card Content ─────────────────────────────────────────────────────

function ContactCardContent({ contact, onContact }: { contact: Contact; onContact: () => void }) {
  const nextReminder = contact.reminders.find((r) => r.isActive);
  const { text: reminderText, isPast } = formatNextReminder(nextReminder);
  const sinceText = daysSince(contact.updatedAt);

  return (
    <View style={styles.cardContent}>
      <Avatar contact={contact} />
      <View style={styles.cardBody}>
        <View style={styles.cardNameRow}>
          <Text style={styles.cardName} numberOfLines={1}>
            {contact.firstName} {contact.lastName}
          </Text>
          {nextReminder && (
            <View style={styles.reminderBadge}>
              <Text style={[styles.reminderLabel, isPast && styles.reminderLabelPast]}>
                {isPast ? 'RAPPEL PASSÉ' : 'PROCHAIN RAPPEL'}
              </Text>
              <Text style={[styles.reminderText, isPast && styles.reminderTextPast]}>
                {reminderText}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.tagRow}>
          <View style={styles.relationTag}>
            <Text style={styles.relationTagText}>{contact.relationTag.toUpperCase()}</Text>
          </View>
        </View>

        <View style={styles.sinceRow}>
          <Text style={styles.sinceIcon}>🔁</Text>
          <Text style={styles.sinceText}>{sinceText}</Text>
        </View>

        <TouchableOpacity
          style={styles.contactBtn}
          onPress={onContact}
          activeOpacity={0.85}
        >
          <Text style={styles.contactBtnText}>Contacter</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Swipeable Card ───────────────────────────────────────────────────────────

function SwipeableCard({
  contact,
  onEdit,
  onDelete,
  onPress,
  onContact,
}: {
  contact: Contact;
  onEdit: () => void;
  onDelete: () => void;
  onPress: () => void;
  onContact: () => void;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);

  const close = useCallback(() => {
    Animated.spring(translateX, { toValue: 0, useNativeDriver: true, tension: 80, friction: 12 }).start();
    isOpen.current = false;
  }, [translateX]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > Math.abs(g.dy) && Math.abs(g.dx) > 6,
      onPanResponderMove: (_, g) => {
        const base = isOpen.current ? -SWIPE_WIDTH : 0;
        const next = base + g.dx;
        translateX.setValue(Math.max(-SWIPE_WIDTH, Math.min(0, next)));
      },
      onPanResponderRelease: (_, g) => {
        const base = isOpen.current ? -SWIPE_WIDTH : 0;
        const result = base + g.dx;
        if (result < -SWIPE_WIDTH / 2) {
          Animated.spring(translateX, { toValue: -SWIPE_WIDTH, useNativeDriver: true, tension: 80, friction: 12 }).start();
          isOpen.current = true;
        } else {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true, tension: 80, friction: 12 }).start();
          isOpen.current = false;
        }
      },
    })
  ).current;

  return (
    <View style={styles.swipeContainer}>
      <View style={styles.swipeActions}>
        <TouchableOpacity
          style={styles.editAction}
          onPress={() => { close(); onEdit(); }}
          activeOpacity={0.8}
        >
          <Text style={styles.actionText}>✏️{'\n'}Modifier</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteAction}
          onPress={() => { close(); onDelete(); }}
          activeOpacity={0.8}
        >
          <Text style={styles.actionText}>🗑️{'\n'}Supprimer</Text>
        </TouchableOpacity>
      </View>
      <Animated.View style={{ transform: [{ translateX }] }} {...panResponder.panHandlers}>
        <Pressable
          onPress={() => {
            if (isOpen.current) {
              close();
            } else {
              onPress();
            }
          }}
        >
          <View style={styles.card}>
            <ContactCardContent contact={contact} onContact={onContact} />
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIllustration}>📭</Text>
      <Text style={styles.emptyTitle}>Aucun contact trouvé</Text>
      <Text style={styles.emptySubtitle}>
        Ajoutez votre premier contact à appeler
      </Text>
      <TouchableOpacity style={styles.emptyButton} onPress={onAdd} activeOpacity={0.8}>
        <Text style={styles.emptyButtonText}>+ Ajouter un contact</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState('Tous');
  const [sheetVisible, setSheetVisible] = useState(false);
  const [sheetContact, setSheetContact] = useState<Contact | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadContacts = useCallback(async () => {
    const data = await getAllContacts();
    setContacts(data);
    setIsLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { loadContacts(); }, [loadContacts]));

  const filtered = useMemo(() => {
    return contacts.filter((c) => {
      const matchesTag =
        selectedTag === 'Tous' ||
        c.relationTag.toLowerCase() === selectedTag.toLowerCase();
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        c.firstName.toLowerCase().includes(q) ||
        c.lastName.toLowerCase().includes(q);
      return matchesTag && matchesSearch;
    });
  }, [contacts, search, selectedTag]);

  const handleDelete = useCallback(
    async (id: string) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      await deleteContact(id);
      loadContacts();
    },
    [loadContacts]
  );

  const handleEdit = useCallback((id: string) => {
    router.push(`/add-contact?contactId=${id}` as never);
  }, []);

  const handlePress = useCallback((id: string) => {
    router.push(`/contact/${id}` as never);
  }, []);

  const handleAdd = useCallback(() => {
    router.push('/add-contact' as never);
  }, []);

  const handleContact = useCallback((contact: Contact) => {
    setSheetContact(contact);
    setSheetVisible(true);
  }, []);

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mes contacts</Text>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher un contact..."
            placeholderTextColor={Colors.textSecondary}
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
          />
        </View>
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
      >
        {FILTER_TAGS.map((tag) => (
          <TouchableOpacity
            key={tag}
            style={[styles.filterChip, selectedTag === tag && styles.filterChipActive]}
            onPress={() => setSelectedTag(tag)}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterChipText, selectedTag === tag && styles.filterChipTextActive]}>
              {tag}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Section title */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Répertoire</Text>
        <TouchableOpacity onPress={handleAdd} activeOpacity={0.8}>
          <Text style={styles.addLink}>⊕ Ajouter</Text>
        </TouchableOpacity>
      </View>

      {/* Contact list */}
      {isLoading ? (
        <View style={styles.listContent}>
          <ContactCardSkeleton />
          <ContactCardSkeleton />
          <ContactCardSkeleton />
        </View>
      ) : null}
      <FlatList
        data={isLoading ? [] : filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={filtered.length === 0 && !isLoading ? styles.listEmpty : styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={isLoading ? null : <EmptyState onAdd={handleAdd} />}
        renderItem={({ item }) => (
          <SwipeableCard
            contact={item}
            onEdit={() => handleEdit(item.id)}
            onDelete={() => handleDelete(item.id)}
            onPress={() => handlePress(item.id)}
            onContact={() => handleContact(item)}
          />
        )}
      />

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={handleAdd} activeOpacity={0.85}>
        <Text style={styles.fabIcon}>👤+</Text>
      </TouchableOpacity>

      <ChannelSelectorSheet
        contact={sheetContact}
        isVisible={sheetVisible}
        onClose={() => setSheetVisible(false)}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Header
  header: {
    paddingTop: Spacing.xl,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 24,
    color: Colors.text,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  searchIcon: {
    fontSize: 16,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.text,
    padding: 0,
  },

  // Filters
  filterRow: {
    flexGrow: 0,
    marginTop: Spacing.sm,
  },
  filterContent: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  filterChip: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
  },
  filterChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.white,
  },

  // Section
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    marginTop: Spacing.base,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: Colors.text,
  },
  addLink: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Colors.primary,
  },

  // List
  listContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom: 100,
    gap: Spacing.sm,
  },
  listEmpty: {
    flex: 1,
    paddingHorizontal: Spacing.base,
  },

  // Swipeable
  swipeContainer: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: BorderRadius.md,
  },
  swipeActions: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: SWIPE_WIDTH,
    flexDirection: 'row',
  },
  editAction: {
    flex: 1,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteAction: {
    flex: 1,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: Colors.white,
    textAlign: 'center',
  },

  // Card
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.base,
    shadowColor: Colors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },

  // Avatar
  avatarWrapper: {
    position: 'relative',
    width: 56,
    height: 56,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: Colors.white,
  },
  channelBadge: {
    position: 'absolute',
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.white,
  },
  channelBadgeEmoji: {
    fontSize: 10,
  },

  // Card body
  cardBody: {
    flex: 1,
    gap: Spacing.xs,
  },
  cardNameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardName: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Colors.text,
    flex: 1,
  },

  // Reminder badge
  reminderBadge: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  reminderLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  reminderLabelPast: {
    color: Colors.textSecondary,
  },
  reminderText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Colors.primary,
  },
  reminderTextPast: {
    color: Colors.textSecondary,
  },

  // Tag
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  relationTag: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  relationTagText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: Colors.primary,
    letterSpacing: 0.5,
  },

  // Contact button
  contactBtn: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.sm,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  contactBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: Colors.white,
  },

  // Since
  sinceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: 2,
  },
  sinceIcon: {
    fontSize: 12,
  },
  sinceText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },

  // Empty state
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.base,
  },
  emptyIllustration: {
    fontSize: 72,
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: Colors.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    marginTop: Spacing.sm,
  },
  emptyButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: Colors.white,
  },

  // FAB
  fab: {
    position: 'absolute',
    bottom: Spacing.xl,
    right: Spacing.base,
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  fabIcon: {
    fontSize: 22,
  },
});
