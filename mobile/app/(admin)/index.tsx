import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usersApi, eventsApi, getApiError, type User, type Event } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing, radius } from '../../src/theme';

export default function AdminDashboard() {
  const user = useAuthStore((s) => s.user);
  const [photographers, setPhotographers] = useState<User[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([usersApi.getAll('photographer'), eventsApi.getAll()])
      .then(([p, e]) => { setPhotographers(p.data); setEvents(e.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: 'Photographers', value: photographers.length, icon: '📷', color: colors.blue[500], bg: colors.blue[50] + '20' },
    { label: 'Active',        value: photographers.filter(p => p.isActive).length, icon: '✅', color: colors.emerald[500], bg: colors.emerald[50] + '20' },
    { label: 'Total Events',  value: events.length, icon: '📅', color: colors.brand[500], bg: colors.brand[50] + '20' },
    { label: 'Completed',     value: events.filter(e => e.status === 'completed').length, icon: '🏆', color: '#a78bfa', bg: 'rgba(167,139,250,0.1)' },
  ];

  return (
    <View style={s.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#111', '#0a0a0a']} style={s.hero}>
          <SafeAreaView edges={['top']}>
            <Animated.View entering={FadeInDown.duration(500)} style={s.heroInner}>
              <Text style={s.greeting}>Admin Dashboard 👑</Text>
              <Text style={s.name}>{user?.name || user?.email}</Text>
              <Text style={s.orgBadge}>🏢 Company Admin</Text>
            </Animated.View>
          </SafeAreaView>
        </LinearGradient>

        <View style={s.statsGrid}>
          {stats.map((st, i) => (
            <Animated.View key={st.label} entering={FadeInDown.delay(100 + i * 60).duration(400)}
              style={[s.statCard, { borderColor: st.color + '33' }]}>
              <View style={[s.statIcon, { backgroundColor: st.bg }]}>
                <Text style={{ fontSize: 20 }}>{st.icon}</Text>
              </View>
              <Text style={[s.statVal, { color: st.color }]}>{st.value}</Text>
              <Text style={s.statLbl}>{st.label}</Text>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={FadeInUp.delay(350).duration(400)} style={s.section}>
          <Text style={s.sectionTitle}>Recent Events</Text>
          {events.slice(0, 4).map(ev => (
            <View key={ev.id} style={s.eventRow}>
              <View style={s.eventIcon}><Text style={{ fontSize: 18 }}>📅</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.eventName} numberOfLines={1}>{ev.name}</Text>
                <Text style={s.eventMeta}>{ev.totalImages} photos · {ev.status}</Text>
              </View>
              <View style={[s.statusDot, { backgroundColor: ev.status === 'completed' ? colors.emerald[500] : ev.status === 'processing' ? colors.amber[500] : colors.ink[500] }]} />
            </View>
          ))}
          {events.length === 0 && !loading && (
            <Text style={s.emptyText}>No events yet. Photographers create events.</Text>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  hero: { paddingBottom: spacing.xxxl },
  heroInner: { padding: spacing.xxl, paddingTop: spacing.xl },
  greeting: { fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: 4 },
  name: { fontSize: 28, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  orgBadge: { fontSize: 13, color: colors.brand[400], fontWeight: '600', marginTop: 6 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, padding: spacing.lg },
  statCard: {
    width: '47%', backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: radius.xl, borderWidth: 1, padding: spacing.lg, gap: spacing.sm,
  },
  statIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statVal:  { fontSize: 28, fontWeight: '800' },
  statLbl:  { fontSize: 12, color: 'rgba(255,255,255,0.4)' },
  section:  { padding: spacing.lg, paddingTop: 0 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: spacing.md },
  eventRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: radius.lg,
    padding: spacing.md, marginBottom: spacing.sm,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  eventIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(249,115,22,0.1)', alignItems: 'center', justifyContent: 'center' },
  eventName: { fontSize: 14, fontWeight: '600', color: '#fff' },
  eventMeta: { fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  emptyText: { fontSize: 14, color: 'rgba(255,255,255,0.3)', textAlign: 'center', paddingVertical: 20 },
});
