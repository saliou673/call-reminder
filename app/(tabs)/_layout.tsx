import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { Colors, FontFamily } from '../../constants/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function tabBarIcon(name: IconName, focused: boolean) {
  return (
    <Ionicons
      name={focused ? name : (`${name}-outline` as IconName)}
      size={24}
      color={focused ? Colors.primary : Colors.textSecondary}
    />
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerTitle: 'CallRemind',
        headerStyle: { backgroundColor: Colors.background },
        headerTitleStyle: {
          fontFamily: FontFamily.bold,
          fontSize: 20,
          color: Colors.text,
        },
        tabBarStyle: {
          backgroundColor: Colors.background,
          borderTopColor: Colors.surface,
          height: 64,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarLabelStyle: {
          fontFamily: FontFamily.medium,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Accueil',
          tabBarIcon: ({ focused }) => tabBarIcon('home', focused),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Contacts',
          tabBarIcon: ({ focused }) => tabBarIcon('people', focused),
        }}
      />
      <Tabs.Screen
        name="add"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Paramètres',
          tabBarIcon: ({ focused }) => tabBarIcon('settings', focused),
        }}
      />
    </Tabs>
  );
}
