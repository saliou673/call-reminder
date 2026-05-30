import React, { useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BorderRadius, Colors, FontFamily, Spacing } from '../constants/theme';

const { width: SCREEN_W } = Dimensions.get('window');
const ONBOARDING_KEY = '@callremind/onboarding';

const SLIDES = [
  {
    emoji: '🌿',
    illustration: '💛',
    title: 'Gardez le lien',
    body: 'Restez proche des personnes qui comptent, sans effort. CallRemind vous rappelle doucement de prendre des nouvelles.',
    bg: '#FFFBEB',
  },
  {
    emoji: '⏰',
    illustration: '📅',
    title: 'Configurez vos rappels',
    body: 'Choisissez la fréquence qui vous convient — hebdomadaire, mensuelle ou personnalisée — pour chaque relation.',
    bg: '#FEF3C7',
  },
  {
    emoji: '📞',
    illustration: '💬',
    title: 'Appelez en un tap',
    body: 'Passez un appel, envoyez un message WhatsApp ou Telegram directement depuis la notification. Simple et rapide.',
    bg: '#FFFBEB',
  },
];

export default function OnboardingScreen() {
  const scrollRef = useRef<ScrollView>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const dotAnim = useRef(SLIDES.map((_, i) => new Animated.Value(i === 0 ? 1 : 0))).current;

  const goToSlide = (index: number) => {
    scrollRef.current?.scrollTo({ x: index * SCREEN_W, animated: true });
    setCurrentIndex(index);
    SLIDES.forEach((_, i) => {
      Animated.timing(dotAnim[i], {
        toValue: i === index ? 1 : 0,
        duration: 250,
        useNativeDriver: false,
      }).start();
    });
  };

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      goToSlide(currentIndex + 1);
    }
  };

  const handleStart = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, '1');
    router.replace('/(tabs)');
  };

  const handleSkip = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, '1');
    router.replace('/(tabs)');
  };

  const isLast = currentIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Skip button */}
      {!isLast && (
        <TouchableOpacity style={styles.skipBtn} onPress={handleSkip} activeOpacity={0.7}>
          <Text style={styles.skipText}>Passer</Text>
        </TouchableOpacity>
      )}

      {/* Slides */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={false}
        style={{ flex: 1 }}
      >
        {SLIDES.map((slide, i) => (
          <View key={i} style={[styles.slide, { backgroundColor: slide.bg }]}>
            {/* Illustration placeholder */}
            <View style={styles.illustrationWrap}>
              <Text style={styles.illustrationEmoji}>{slide.illustration}</Text>
              <View style={styles.illustrationCircle} />
            </View>

            <View style={styles.textBlock}>
              <Text style={styles.slideEmoji}>{slide.emoji}</Text>
              <Text style={styles.slideTitle}>{slide.title}</Text>
              <Text style={styles.slideBody}>{slide.body}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Dots */}
      <View style={styles.dots}>
        {SLIDES.map((_, i) => {
          const width = dotAnim[i].interpolate({
            inputRange: [0, 1],
            outputRange: [8, 24],
          });
          const opacity = dotAnim[i].interpolate({
            inputRange: [0, 1],
            outputRange: [0.35, 1],
          });
          return (
            <Animated.View
              key={i}
              style={[styles.dot, { width, opacity, backgroundColor: Colors.primary }]}
            />
          );
        })}
      </View>

      {/* CTA */}
      <View style={styles.cta}>
        {isLast ? (
          <TouchableOpacity style={styles.startBtn} onPress={handleStart} activeOpacity={0.85}>
            <Text style={styles.startBtnText}>Commencer 🚀</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.nextBtn} onPress={handleNext} activeOpacity={0.85}>
            <Text style={styles.nextBtnText}>Suivant →</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },

  skipBtn: {
    position: 'absolute',
    top: Spacing.xl,
    right: Spacing.base,
    zIndex: 10,
    padding: Spacing.sm,
  },
  skipText: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.textSecondary },

  slide: {
    width: SCREEN_W,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },

  illustrationWrap: {
    width: 220,
    height: 220,
    marginBottom: Spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  illustrationCircle: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#FDE68A',
    opacity: 0.4,
  },
  illustrationEmoji: {
    fontSize: 96,
    zIndex: 1,
  },

  textBlock: { alignItems: 'center', gap: Spacing.sm },
  slideEmoji: { fontSize: 28 },
  slideTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    color: Colors.text,
    textAlign: 'center',
  },
  slideBody: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: Spacing.xs,
  },

  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.base,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },

  cta: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.base,
  },
  startBtn: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.base + 2,
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  startBtnText: { fontFamily: FontFamily.bold, fontSize: 17, color: Colors.white },
  nextBtn: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.base + 2,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  nextBtnText: { fontFamily: FontFamily.bold, fontSize: 17, color: Colors.primary },
});
