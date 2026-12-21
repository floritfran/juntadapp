import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { useColors } from '@/ui/theme';

export default function TabLayout() {
  const colors = useColors();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Juntadas',
          tabBarIcon: ({ color, size }) => <Ionicons color={typeof color === 'number' ? undefined : color ?? undefined} name="home-outline" size={size} />,
        }}
      />
      <Tabs.Screen
        name="juegos"
        options={{
          title: 'Juegos',
          tabBarIcon: ({ color, size }) => (
            <Ionicons color={typeof color === 'number' ? undefined : color ?? undefined} name="game-controller-outline" size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="azar"
        options={{
          title: 'Azar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons color={typeof color === 'number' ? undefined : color ?? undefined} name="disc-outline" size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="grupos"
        options={{
          title: 'Grupos',
          tabBarIcon: ({ color, size }) => <Ionicons color={typeof color === 'number' ? undefined : color ?? undefined} name="people-outline" size={size} />,
        }}
      />
    </Tabs>
  );
}
