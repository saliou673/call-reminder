import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { BorderRadius, Colors, FontFamily, Spacing } from '../constants/theme';
import { saveLog } from '../store/contactsStore';
import { Channel, ChannelType, Contact, InteractionLog } from '../types';

// ─── Constants ────────────────────────────────────────────────────────────────

const GRID_CHANNELS: ChannelType[] = ['phone', 'whatsapp', 'messenger', 'telegram'];

const CHANNEL_META: Record<ChannelType, {
  label: string;
  emoji: string;
  iconColor: string;
  iconBg: string;
}> = {
  phone:    { label: 'Appel',     emoji: '📞', iconColor: '#2E7D32', iconBg: '#E8F5E9' },
  whatsapp: { label: 'WhatsApp',  emoji: '💬', iconColor: '#25D366', iconBg: '#E8F5E9' },
  messenger:{ label: 'Messenger', emoji: '💙', iconColor: '#0084FF', iconBg: '#E3F2FF' },
  telegram: { label: 'Telegram',  emoji: '✈️', iconColor: '#0088CC', iconBg: '#E3F2FF' },
  facetime: { label: 'FaceTime',  emoji: '📱', iconColor: '#34C759', iconBg: '#E8F5E9' },
  other:    { label: 'Autre',     emoji: '📡', iconColor: Colors.textSecondary, iconBg: Colors.surface },
};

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

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  contact: Contact | null;
  isVisible: boolean;
  onClose: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ChannelSelectorSheet({ contact, isVisible, onClose }: Props) {
  const sheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ['60%', '80%'], []);
  const [pendingChannel, setPendingChannel] = useState<Channel | null>(null);

  useEffect(() => {
    if (isVisible) {
      setPendingChannel(null);
      // Defer by one frame so the BottomSheet's internal animation is ready
      const id = requestAnimationFrame(() => {
        sheetRef.current?.snapToIndex(0);
      });
      return () => cancelAnimationFrame(id);
    } else {
      sheetRef.current?.close();
    }
  }, [isVisible]);

  const handleClose = useCallback(() => {
    setPendingChannel(null);
    onClose();
  }, [onClose]);

  const handleChannelTap = useCallback((channel: Channel) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const url = buildChannelURL(channel.type, channel.value);
    if (url) {
      Linking.openURL(url).catch(() => {});
    }
    setPendingChannel(channel);
  }, []);

  const handleLog = useCallback(
    async (status: InteractionLog['status']) => {
      if (!contact || !pendingChannel) return;
      const log: InteractionLog = {
        id: await Crypto.randomUUID(),
        contactId: contact.id,
        channelType: pendingChannel.type,
        status,
        date: new Date().toISOString(),
      };
      await saveLog(log);
      handleClose();
    },
    [contact, pendingChannel, handleClose]
  );

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        pressBehavior="close"
        onPress={handleClose}
      />
    ),
    [handleClose]
  );

  // Compute channel data (safe when contact is null)
  const activeChannelMap: Partial<Record<ChannelType, Channel>> = {};
  if (contact) {
    for (const ch of contact.channels) {
      if (ch.isActive) activeChannelMap[ch.type] = ch;
    }
  }
  const facetimeChannel = activeChannelMap['facetime'];

  // Always render the BottomSheet so it's pre-initialized and ready to snap
  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={snapPoints}
      enablePanDownToClose
      onClose={handleClose}
      backdropComponent={contact ? renderBackdrop : undefined}
      handleIndicatorStyle={styles.handle}
      backgroundStyle={styles.background}
    >
      <BottomSheetScrollView contentContainerStyle={styles.content}>
        {contact ? (
          <>
            {/* Title */}
            <Text style={styles.title}>Contacter {contact.firstName}</Text>

            {pendingChannel ? (
              /* Confirmation row */
              <View style={styles.confirmBox}>
                <Text style={styles.confirmTitle}>
                  {CHANNEL_META[pendingChannel.type].emoji} {CHANNEL_META[pendingChannel.type].label} ouvert
                </Text>
                <Text style={styles.confirmSubtitle}>Comment s'est passé le contact ?</Text>
                <View style={styles.confirmRow}>
                  <TouchableOpacity
                    style={[styles.confirmBtn, styles.confirmDone]}
                    onPress={() => handleLog('done')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.confirmBtnText}>✅ Fait</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.confirmBtn, styles.confirmMissed]}
                    onPress={() => handleLog('missed')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.confirmBtnText}>❌ Manqué</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.confirmBtn, styles.confirmPostponed]}
                    onPress={() => handleLog('postponed')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.confirmBtnText}>⏩ Reporter</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              /* Channel grid */
              <>
                <View style={styles.grid}>
                  {GRID_CHANNELS.map((type) => {
                    const channel = activeChannelMap[type];
                    const configured = !!channel;
                    const meta = CHANNEL_META[type];
                    return (
                      <TouchableOpacity
                        key={type}
                        style={[styles.tile, !configured && styles.tileDisabled]}
                        onPress={() => configured && handleChannelTap(channel!)}
                        activeOpacity={configured ? 0.75 : 1}
                        disabled={!configured}
                      >
                        <View style={[styles.tileIcon, { backgroundColor: configured ? meta.iconBg : '#F5F5F5' }]}>
                          <Text style={styles.tileEmoji}>{meta.emoji}</Text>
                        </View>
                        <Text style={[styles.tileLabel, !configured && styles.tileLabelDisabled]}>
                          {meta.label}
                        </Text>
                        {channel?.value ? (
                          <Text style={styles.tileValue} numberOfLines={1}>{channel.value}</Text>
                        ) : null}
                        <View style={[styles.tileBadge, configured ? styles.tileBadgeActive : styles.tileBadgeInactive]}>
                          <Text style={[styles.tileBadgeText, configured ? styles.tileBadgeTextActive : styles.tileBadgeTextInactive]}>
                            {configured ? 'Configuré' : 'Non configuré'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* FaceTime full-width */}
                {(() => {
                  const configured = !!facetimeChannel;
                  const meta = CHANNEL_META['facetime'];
                  return (
                    <TouchableOpacity
                      style={[styles.wideTile, !configured && styles.tileDisabled]}
                      onPress={() => configured && handleChannelTap(facetimeChannel!)}
                      activeOpacity={configured ? 0.75 : 1}
                      disabled={!configured}
                    >
                      <View style={[styles.tileIcon, { backgroundColor: configured ? meta.iconBg : '#F5F5F5' }]}>
                        <Text style={styles.tileEmoji}>{meta.emoji}</Text>
                      </View>
                      <View style={styles.wideTileBody}>
                        <Text style={[styles.tileLabel, !configured && styles.tileLabelDisabled]}>
                          {meta.label}
                        </Text>
                        <Text style={styles.tileValue}>
                          {configured ? facetimeChannel!.value : 'Non configuré'}
                        </Text>
                      </View>
                      <View style={[styles.tileBadge, configured ? styles.tileBadgeActive : styles.tileBadgeInactive]}>
                        <Text style={[styles.tileBadgeText, configured ? styles.tileBadgeTextActive : styles.tileBadgeTextInactive]}>
                          {configured ? 'Configuré' : 'Non configuré'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })()}
              </>
            )}

            {/* Close button */}
            <TouchableOpacity style={styles.closeBtn} onPress={handleClose} activeOpacity={0.8}>
              <Text style={styles.closeBtnText}>Fermer</Text>
            </TouchableOpacity>
          </>
        ) : null}
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  handle: {
    backgroundColor: '#D0C8B8',
    width: 48,
    height: 5,
    borderRadius: 3,
  },
  background: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  content: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.base,
  },

  title: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: Colors.text,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },

  // Grid
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  tile: {
    width: '47%',
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.base,
    alignItems: 'center',
    gap: Spacing.xs,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tileDisabled: {
    opacity: 0.5,
  },
  tileIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  tileEmoji: {
    fontSize: 24,
  },
  tileLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: Colors.text,
  },
  tileLabelDisabled: {
    color: Colors.textSecondary,
  },
  tileValue: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  tileBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  tileBadgeActive: {
    backgroundColor: '#D1FAE5',
  },
  tileBadgeInactive: {
    backgroundColor: Colors.surface,
  },
  tileBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
  },
  tileBadgeTextActive: {
    color: '#065F46',
  },
  tileBadgeTextInactive: {
    color: Colors.textSecondary,
  },

  // Wide tile (FaceTime)
  wideTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.base,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  wideTileBody: {
    flex: 1,
    gap: 2,
  },

  // Confirmation
  confirmBox: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  confirmTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: Colors.text,
  },
  confirmSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
  },
  confirmDone: { backgroundColor: '#D1FAE5' },
  confirmMissed: { backgroundColor: '#FEE2E2' },
  confirmPostponed: { backgroundColor: Colors.surface },
  confirmBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: Colors.text,
  },

  // Close button
  closeBtn: {
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.surface,
    marginTop: Spacing.sm,
  },
  closeBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: Colors.textSecondary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
});
