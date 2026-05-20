import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { eventsApi, type Event } from '../../src/lib/api';
import { colors, spacing, radius } from '../../src/theme';

const STATUS_COLOR: Record<string, string> = {
  pending: colors.ink[500], processing: colors.amber[500],
  completed: colors.emerald[500], failed: colors.red[500],
};

export default function AdminEvents() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    eventsApi.getAll().then(r => setEvents(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <View style={s.container}>
      <SafeAreaView edges={['top']}>
        <Animated.View entering={FadeInDown.duration(400)} style={s.header}>
          <Text style={s.title}>All Events</Text>
          <Text style={s.sub}>{events.length} total</Text>
        </Animated.View>
      </SafeAreaView>
      <FlatList
        data={events}
        keyExtractor={e => e.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        renderItem={({ item: ev, index }) => (
          <Animated.View entering={FadeInDown.delay(index * 50).duration(300)} style={s.card}>
            <View style={s.cardTop}>
              <Text style={s.evName} numberOfLines={1}>{ev.name}</Text>
              <View style={[s.statusPill, { backgroundColor: STATUS_COLOR[ev.status] + '20', borderColor: STATUS_COLOR[ev.status] + '40' }]}>
                <Text style={[s.statusText, { color: STATUS_COLOR[ev.status] }]}>{ev.status}</Text>
              </View>
            </View>
            <View style={s.meta}>
              <Text style={s.metaText}>📸 {ev.totalImages} photos</Text>
              <Text style={s.metaText}>✅ {ev.processedImages} processed</Text>
              <Text style={s.metaText}>🔗 {ev.shareToken.slice(0, 8)}…</Text>
            </View>
            <View style={s.progress}>
              <View style={s.progressBg}>
                <View style={[s.progressFill, { width: ev.totalImages > 0 ? `${Math.round(ev.processedImages / ev.totalImages * 100)}%` : '0%', backgroundColor: STATUS_COLOR[ev.status] }]} />
              </View>
              <Text style={s.progressPct}>
                {ev.totalImages > 0 ? Math.round(ev.processedImages / ev.totalImages * 100) : 0}%
              </Text>
            </View>
          </Animated.View>
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>📅</Text>
            <Text style={s.emptyTitle}>{loading ? 'Loading…' : 'No events yet'}</Text>
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  title: { fontSize: 24, fontWeight: '800', color: '#fff' },
  sub:   { fontSize: 13, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: radius.xl,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', padding: spacing.lg, gap: spacing.sm,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  evName: { flex: 1, fontSize: 16, fontWeight: '700', color: '#fff', marginRight: 8 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1 },
  statusText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  meta: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
  metaText: { fontSize: 12, color: 'rgba(255,255,255,0.4)' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBg: { flex: 1, height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  progressPct: { fontSize: 11, color: 'rgba(255,255,255,0.4)', width: 30, textAlign: 'right' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
});
