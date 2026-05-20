import { useEffect, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View, KeyboardAvoidingView, Platform } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { eventsApi, getApiError, type Event } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing, radius } from '../../src/theme';

const STATUS_COLOR: Record<string, string> = {
  pending: colors.ink[500], processing: colors.amber[500],
  completed: colors.emerald[500], failed: colors.red[500],
};

function CreateEventModal({ visible, onClose, onCreated }: {
  visible: boolean; onClose: () => void; onCreated: (e: Event) => void;
}) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) return Alert.alert('Error', 'Event name is required');
    setLoading(true);
    try {
      const { data } = await eventsApi.create({ name: name.trim(), description: desc.trim() || undefined });
      onCreated(data);
      setName(''); setDesc('');
      onClose();
    } catch (err) { Alert.alert('Error', getApiError(err, 'Failed to create event')); }
    finally { setLoading(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <View style={m.sheet}>
            <View style={m.handle} />
            <Text style={m.title}>Create Event</Text>
            <Text style={m.sub}>Set up a new photo event for guests to scan</Text>
            {[
              { label: 'Event Name *', val: name, set: setName, placeholder: 'Wedding · Conference · Concert' },
              { label: 'Description',  val: desc, set: setDesc, placeholder: 'Optional description…' },
            ].map(f => (
              <View key={f.label} style={m.field}>
                <Text style={m.label}>{f.label}</Text>
                <TextInput value={f.val} onChangeText={f.set} placeholder={f.placeholder}
                  placeholderTextColor="rgba(255,255,255,0.2)" autoCapitalize="words" style={m.input} />
              </View>
            ))}
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl }}>
              <Pressable style={m.cancelBtn} onPress={() => { setName(''); setDesc(''); onClose(); }}>
                <Text style={m.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={m.createBtn} onPress={handleCreate} disabled={loading}>
                <LinearGradient colors={['#3b82f6', '#2563eb']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={m.createGrad}>
                  <Text style={m.createText}>{loading ? 'Creating…' : 'Create Event'}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function EventCard({ event, index }: { event: Event; index: number }) {
  const color = STATUS_COLOR[event.status];
  const pct = event.totalImages > 0 ? Math.round(event.processedImages / event.totalImages * 100) : 0;

  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(350)} style={ec.card}>
      <View style={ec.top}>
        <View style={ec.iconWrap}>
          <Text style={{ fontSize: 22 }}>📅</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={ec.name} numberOfLines={1}>{event.name}</Text>
          {event.description && <Text style={ec.desc} numberOfLines={1}>{event.description}</Text>}
        </View>
        <View style={[ec.statusPill, { backgroundColor: color + '20', borderColor: color + '40' }]}>
          <Text style={[ec.statusText, { color }]}>{event.status}</Text>
        </View>
      </View>

      <View style={ec.stats}>
        <View style={ec.stat}><Text style={ec.statVal}>{event.totalImages}</Text><Text style={ec.statLbl}>Photos</Text></View>
        <View style={ec.stat}><Text style={ec.statVal}>{event.processedImages}</Text><Text style={ec.statLbl}>Processed</Text></View>
        <View style={ec.stat}><Text style={[ec.statVal, { color }]}>{pct}%</Text><Text style={ec.statLbl}>Done</Text></View>
      </View>

      <View style={ec.progress}>
        <View style={ec.progressBg}>
          <View style={[ec.progressFill, { width: `${pct}%`, backgroundColor: color }]} />
        </View>
      </View>

      <View style={ec.shareRow}>
        <Text style={ec.shareLabel}>Share link</Text>
        <Text style={ec.shareToken} numberOfLines={1}>{event.shareToken}</Text>
      </View>
    </Animated.View>
  );
}

export default function PhotographerEvents() {
  const user = useAuthStore((s) => s.user);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    eventsApi.getAll().then(r => setEvents(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const totalPhotos = events.reduce((s, e) => s + e.totalImages, 0);

  return (
    <View style={s.container}>
      <SafeAreaView edges={['top']}>
        <Animated.View entering={FadeInDown.duration(400)} style={s.header}>
          <View>
            <Text style={s.greeting}>Hey {user?.name?.split(' ')[0] || 'Photographer'} 📷</Text>
            <Text style={s.title}>My Events</Text>
          </View>
          <Pressable style={s.addBtn} onPress={() => setShowModal(true)}>
            <LinearGradient colors={['#3b82f6', '#2563eb']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.addGrad}>
              <Text style={s.addText}>+ New</Text>
            </LinearGradient>
          </Pressable>
        </Animated.View>

        {events.length > 0 && (
          <Animated.View entering={FadeInDown.delay(150).duration(400)} style={s.summaryRow}>
            <View style={s.summaryCard}>
              <Text style={s.summaryVal}>{events.length}</Text>
              <Text style={s.summaryLbl}>Events</Text>
            </View>
            <View style={s.summaryCard}>
              <Text style={s.summaryVal}>{totalPhotos}</Text>
              <Text style={s.summaryLbl}>Total Photos</Text>
            </View>
            <View style={s.summaryCard}>
              <Text style={[s.summaryVal, { color: colors.emerald[500] }]}>
                {events.filter(e => e.status === 'completed').length}
              </Text>
              <Text style={s.summaryLbl}>Completed</Text>
            </View>
          </Animated.View>
        )}
      </SafeAreaView>

      <FlatList
        data={events}
        keyExtractor={e => e.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        renderItem={({ item, index }) => <EventCard event={item} index={index} />}
        ListEmptyComponent={
          <Animated.View entering={FadeInUp.duration(500)} style={s.empty}>
            <Text style={{ fontSize: 50, marginBottom: 16 }}>📸</Text>
            <Text style={s.emptyTitle}>{loading ? 'Loading…' : 'No events yet'}</Text>
            <Text style={s.emptySub}>Create your first event to start collecting photos</Text>
            {!loading && (
              <Pressable style={s.emptyBtn} onPress={() => setShowModal(true)}>
                <LinearGradient colors={['#3b82f6', '#2563eb']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.emptyBtnGrad}>
                  <Text style={s.emptyBtnText}>Create First Event</Text>
                </LinearGradient>
              </Pressable>
            )}
          </Animated.View>
        }
      />
      <CreateEventModal visible={showModal} onClose={() => setShowModal(false)} onCreated={e => setEvents(ev => [e, ...ev])} />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  greeting: { fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: 2 },
  title: { fontSize: 26, fontWeight: '800', color: '#fff' },
  addBtn: { borderRadius: radius.lg, overflow: 'hidden', shadowColor: '#3b82f6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
  addGrad: { paddingHorizontal: 16, paddingVertical: 10 },
  addText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  summaryRow: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: spacing.sm, marginBottom: spacing.sm },
  summaryCard: { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', padding: spacing.md, alignItems: 'center' },
  summaryVal: { fontSize: 22, fontWeight: '800', color: '#fff' },
  summaryLbl: { fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: spacing.xxl },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#fff', marginBottom: 8 },
  emptySub: { fontSize: 14, color: 'rgba(255,255,255,0.4)', textAlign: 'center', lineHeight: 20, marginBottom: spacing.xxl },
  emptyBtn: { borderRadius: radius.xl, overflow: 'hidden', shadowColor: '#3b82f6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 },
  emptyBtnGrad: { paddingVertical: 14, paddingHorizontal: 28 },
  emptyBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});

const ec = StyleSheet.create({
  card: { backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: radius.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', padding: spacing.lg, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  iconWrap: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(59,130,246,0.12)', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: '#fff', flex: 1 },
  desc: { fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1 },
  statusText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: radius.md, padding: spacing.sm, alignItems: 'center' },
  statVal: { fontSize: 18, fontWeight: '800', color: '#fff' },
  statLbl: { fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  progress: {},
  progressBg: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: radius.md, padding: spacing.sm },
  shareLabel: { fontSize: 11, color: 'rgba(255,255,255,0.3)', fontWeight: '600' },
  shareToken: { flex: 1, fontSize: 11, color: 'rgba(59,130,246,0.8)', fontFamily: 'monospace' },
});

const m = StyleSheet.create({
  sheet: { backgroundColor: '#111', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.xxl, paddingBottom: 40 },
  handle: { width: 36, height: 4, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2, alignSelf: 'center', marginBottom: spacing.xl },
  title: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 4 },
  sub: { fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: spacing.xl },
  field: { marginBottom: spacing.md },
  label: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.5)', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 },
  input: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: 14, color: '#fff', fontSize: 15 },
  cancelBtn: { flex: 1, paddingVertical: 16, alignItems: 'center', borderRadius: radius.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  cancelText: { fontSize: 15, fontWeight: '700', color: 'rgba(255,255,255,0.6)' },
  createBtn: { flex: 2, borderRadius: radius.xl, overflow: 'hidden', shadowColor: '#3b82f6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
  createGrad: { paddingVertical: 16, alignItems: 'center' },
  createText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
