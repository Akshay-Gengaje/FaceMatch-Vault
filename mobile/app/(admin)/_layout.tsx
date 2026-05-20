import { useEffect } from 'react';
import { Tabs, router } from 'expo-router';
import { Text } from 'react-native';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors } from '../../src/theme';

export default function AdminLayout() {
  const { isAuthenticated, user, hydrated } = useAuthStore();

  useEffect(() => {
    if (hydrated && (!isAuthenticated || user?.role !== 'company')) {
      router.replace('/auth');
    }
  }, [hydrated, isAuthenticated, user]);

  if (!isAuthenticated || user?.role !== 'company') return null;

  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: '#111111' },
      headerTitleStyle: { color: '#fff', fontWeight: '700' },
      headerShadowVisible: false,
      tabBarStyle: { backgroundColor: '#111111', borderTopColor: 'rgba(255,255,255,0.06)', height: 62, paddingBottom: 10, paddingTop: 6 },
      tabBarActiveTintColor: colors.brand[500],
      tabBarInactiveTintColor: 'rgba(255,255,255,0.35)',
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
    }}>
      <Tabs.Screen name="index"        options={{ title: 'Dashboard',    tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>📊</Text> }} />
      <Tabs.Screen name="team"         options={{ title: 'Team',         tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>👥</Text> }} />
      <Tabs.Screen name="events"       options={{ title: 'Events',       tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>📅</Text> }} />
      <Tabs.Screen name="profile"      options={{ title: 'Profile',      tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>👤</Text> }} />
    </Tabs>
  );
}
