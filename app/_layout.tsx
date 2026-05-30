import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
  useFonts,
} from '@expo-google-fonts/dm-sans';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { seedIfFirstLaunch } from '../utils/seedData';
import { requestPermissions, rescheduleAllNotifications } from '../utils/notifications';

SplashScreen.preventAutoHideAsync();

const ONBOARDING_KEY = '@callremind/onboarding';

export default function RootLayout() {
  const [loaded, error] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });

  useEffect(() => {
    seedIfFirstLaunch();
  }, []);

  useEffect(() => {
    requestPermissions();
    rescheduleAllNotifications();

    // Foreground / background tap
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const contactId = (response.notification.request.content.data as Record<string, unknown>)
        ?.contactId as string | undefined;
      if (contactId) {
        router.push(`/contact/${contactId}` as never);
      }
    });

    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!loaded && !error) return;

    async function init() {
      const done = await AsyncStorage.getItem(ONBOARDING_KEY);
      if (!done) {
        await SplashScreen.hideAsync();
        router.replace('/onboarding');
        return;
      }

      await SplashScreen.hideAsync();

      // Cold-start tap: app was fully closed when the user tapped the notification
      const lastResponse = await Notifications.getLastNotificationResponseAsync();
      if (lastResponse) {
        const contactId = (lastResponse.notification.request.content.data as Record<string, unknown>)
          ?.contactId as string | undefined;
        if (contactId) {
          router.push(`/contact/${contactId}` as never);
        }
      }
    }

    init();
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="add-contact" />
        <Stack.Screen name="contact/[id]" />
      </Stack>
    </GestureHandlerRootView>
  );
}
