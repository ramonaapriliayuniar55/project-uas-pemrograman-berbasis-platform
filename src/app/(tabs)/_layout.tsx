import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { colors, shadow } from '../../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const tab = (title: string, on: IconName, off: IconName) => ({
  title,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tabBarIcon: ({ color, focused }: { color: any; focused: boolean }) => (
    <Ionicons name={focused ? on : off} size={24} color={color} />
  ),
});

/** Tab bar melayang berbentuk pil, dengan ikon terisi untuk tab aktif. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: '#94A3B8',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 6 },
        tabBarItemStyle: { paddingTop: 8 },
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: 16,
          height: 68,
          borderRadius: 34,
          backgroundColor: colors.card,
          borderTopWidth: 0,
          ...shadow.float,
        },
      }}
    >
      <Tabs.Screen name="index" options={tab('Beranda', 'home', 'home-outline')} />
      <Tabs.Screen name="trips" options={tab('Rencana', 'calendar', 'calendar-outline')} />
      <Tabs.Screen name="favorites" options={tab('Favorit', 'heart', 'heart-outline')} />
      <Tabs.Screen name="profile" options={tab('Profil', 'person', 'person-outline')} />
    </Tabs>
  );
}
