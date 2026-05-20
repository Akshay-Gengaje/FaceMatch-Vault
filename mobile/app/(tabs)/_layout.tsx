import { useEffect } from 'react';
import { Tabs, router } from 'expo-router';
import { Text, View, StyleSheet } from 'react-native';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors } from '../../src/theme';

// Custom scan tab icon with a glowing orange dot
function ScanTabIcon({ color, focused }: { color: string; focused: boolean }) {
  return (
    <View style={[styles.scanIconWrap, focused && styles.scanIconFocused]}>
      <Text style={{ fontSize: focused ? 22 : 20, color }}>📷</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scanIconWrap: {
    width: 44, height: 28, alignItems: 'center', justifyContent: 'center',
    borderRadius: 14,
  },
  scanIconFocused: {
    backgroundColor: 'rgba(249,115,22,0.15)',
  },
});

export default function GuestTabsLayout() {
  const { isAuthenticated, user, hydrated } = useAuthStore();

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) { router.replace('/auth'); return; }
    // Staff should be in their own tab group; guests stay here
    if (user?.role === 'company')      { router.replace('/(admin)'); return; }
    if (user?.role === 'photographer') { router.replace('/(photographer)'); return; }
  }, [hydrated, isAuthenticated, user]);

  if (!isAuthenticated) return null;

  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: '#111111' },
      headerTitleStyle: { color: '#fff', fontWeight: '700' },
      headerShadowVisible: false,
      tabBarStyle: {
        backgroundColor: '#111111',
        borderTopColor: 'rgba(255,255,255,0.06)',
        height: 62, paddingBottom: 10, paddingTop: 6,
      },
      tabBarActiveTintColor: colors.brand[500],
      tabBarInactiveTintColor: 'rgba(255,255,255,0.35)',
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
    }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🏠</Text>,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Scan Face',
          headerShown: false,   // full-screen camera needs no header
          tabBarIcon: ({ color, focused }) => <ScanTabIcon color={color} focused={focused} />,
          tabBarActiveTintColor: colors.brand[500],
        }}
      />
      <Tabs.Screen
        name="scan-results"
        options={{
          href: null,           // hide from tab bar — navigated to programmatically
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>👤</Text>,
        }}
      />
    </Tabs>
  );
}

