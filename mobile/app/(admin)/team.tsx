/**
 * Admin Team Management — create, view, toggle, delete photographers
 */
import { useEffect, useState } from 'react';
import {
  Alert, FlatList, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usersApi, getApiError, type User } from '../../src/lib/api';
import { colors, spacing, radius } from '../../src/theme';

function Avatar({ name, size = 44 }: { name?: string; size?: number }) {
  const letter = (name?.[0] || '?').toUpperCase();
  return (
    <LinearGradient colors={['#f97316', '#ea580c']}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.4, fontWeight: '800', color: '#fff' }}>{letter}</Text>
    </LinearGradient>
  );
}

function CreateModal({ visible, onClose, onCreated }: {
  visible: boolean; onClose: () => void; onCreated: (u: User) => void;
}) {
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [phone,    setPhone]    = useState('');
  const [loading,  setLoading]  = useState(false);

  const reset = () => { setName(''); setEmail(''); setPassword(''); setPhone(''); };

  const handleCreate = async () => {
    if (!name.trim() || !email.trim() || !password) {
      return Alert.alert('Error', 'Name, email and password are required');
    }
    if (password.length < 8) return Alert.alert('Error', 'Password must be at least 8 characters');
    setLoading(true);
    try {
      const { data } = await usersApi.createPhotographer({ name: name.trim(), email: email.trim(), password, phone: phone.trim() || undefined });
      onCreated(data);
      reset();
      onClose();
      Alert.alert('✅ Photographer Created', `Credentials:\nEmail: ${email}\nPassword: ${password}\n\nShare these with the photographer.`);
    } catch (err) { Alert.alert('Error', getApiError(err, 'Failed to create photographer')); }
    finally { setLoading(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent presentationStyle="pageSheet">
      <View style={m.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <View style={m.sheet}>
            <View style={m.handle} />
            <Text style={m.title}>Add Photographer</Text>
            <Text style={m.sub}>Create login credentials for a new team member</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { label: 'Full Name *', val: name, set: setName, placeholder: 'Jane Smith', kb: 'default' },
                { label: 'Email *',     val: email, set: setEmail, placeholder: 'jane@studio.com', kb: 'email-address' },
                { label: 'Password *',  val: password, set: setPassword, placeholder: 'Min 8 chars', kb: 'default', secure: true },
                { label: 'Phone',       val: phone, set: setPhone, placeholder: '+91 98765 43210', kb: 'phone-pad' },
              ].map((f) => (
                <View key={f.label} style={m.field}>
                  <Text style={m.label}>{f.label}</Text>
                  <TextInput value={f.val} onChangeText={f.set} placeholder={f.placeholder}
                    placeholderTextColor="rgba(255,255,255,0.2)"
                    keyboardType={f.kb as any} secureTextEntry={f.secure}
                    autoCapitalize="none" style={m.input} />
                </View>
              ))}
            </ScrollView>
            <View style={m.actions}>
              <Pressable style={m.cancelBtn} onPress={() => { reset(); onClose(); }}>
                <Text style={m.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={m.createBtn} onPress={handleCreate} disabled={loading}>
                <LinearGradient colors={['#f97316', '#ea580c']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={m.createGrad}>
                  <Text style={m.createText}>{loading ? 'Creating…' : 'Create Account'}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function PhotographerCard({ user, onToggle, onDelete }: { user: User; onToggle: () => void; onDelete: () => void }) {
  return (
    <Animated.View entering={FadeInUp.duration(300)} style={pc.card}>
      <Avatar name={user.name || user.email} size={48} />
      <View style={{ flex: 1 }}>
        <Text style={pc.name}>{user.name || 'Unnamed'}</Text>
        <Text style={pc.email} numberOfLines={1}>{user.email || user.phone}</Text>
        <View style={[pc.badge, { backgroundColor: user.isActive ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.1)', borderColor: user.isActive ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.2)' }]}>
          <Text style={[pc.badgeText, { color: user.isActive ? colors.emerald[500] : colors.red[500] }]}>
            {user.isActive ? '● Active' : '● Inactive'}
          </Text>
        </View>
      </View>
      <View style={pc.actions}>
        <Pressable style={pc.actionBtn} onPress={onToggle}>
          <Text style={{ fontSize: 18 }}>{user.isActive ? '⏸' : '▶️'}</Text>
        </Pressable>
        <Pressable style={pc.actionBtn} onPress={onDelete}>
          <Text style={{ fontSize: 18 }}>🗑</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

export default function TeamScreen() {
  const [photographers, setPhotographers] = useState<User[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState('');

  const load = () => {
    setLoading(true);
    usersApi.getAll('photographer')
      .then((r) => setPhotographers(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = photographers.filter(p =>
    (p.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (p.email || '').toLowerCase().includes(search.toLowerCase()),
  );

  const handleToggle = (user: User) => {
    Alert.alert(`${user.isActive ? 'Deactivate' : 'Activate'} ${user.name || 'this user'}?`,
      user.isActive ? 'They will not be able to log in.' : 'They will regain access.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: async () => {
          try {
            await usersApi.toggleActive(user.id);
            setPhotographers(ps => ps.map(p => p.id === user.id ? { ...p, isActive: !p.isActive } : p));
          } catch (err) { Alert.alert('Error', getApiError(err)); }
        }},
      ]);
  };

  const handleDelete = (user: User) => {
    Alert.alert(`Delete ${user.name || 'this photographer'}?`,
      'This will permanently remove their account and all associated data.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await usersApi.deletePhotographer(user.id);
            setPhotographers(ps => ps.filter(p => p.id !== user.id));
          } catch (err) { Alert.alert('Error', getApiError(err)); }
        }},
      ]);
  };

  return (
    <View style={s.container}>
      <SafeAreaView edges={['top']}>
        <Animated.View entering={FadeInDown.duration(400)} style={s.topBar}>
          <Text style={s.title}>Team ({photographers.length})</Text>
          <Pressable style={s.addBtn} onPress={() => setShowModal(true)}>
            <LinearGradient colors={['#f97316', '#ea580c']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.addGrad}>
              <Text style={s.addText}>+ Add</Text>
            </LinearGradient>
          </Pressable>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(100).duration(400)} style={s.searchWrap}>
          <TextInput value={search} onChangeText={setSearch}
            placeholder="Search photographers…" placeholderTextColor="rgba(255,255,255,0.2)"
            style={s.searchInput} />
        </Animated.View>
      </SafeAreaView>

      <FlatList
        data={filtered}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        renderItem={({ item }) => (
          <PhotographerCard user={item} onToggle={() => handleToggle(item)} onDelete={() => handleDelete(item)} />
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>📷</Text>
            <Text style={s.emptyTitle}>{loading ? 'Loading…' : 'No photographers yet'}</Text>
            <Text style={s.emptySub}>Tap "+ Add" to create the first account</Text>
          </View>
        }
      />

      <CreateModal visible={showModal} onClose={() => setShowModal(false)} onCreated={(u) => setPhotographers(ps => [u, ...ps])} />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { fontSize: 24, fontWeight: '800', color: '#fff' },
  addBtn: { borderRadius: radius.lg, overflow: 'hidden', shadowColor: '#f97316', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
  addGrad: { paddingHorizontal: 16, paddingVertical: 10 },
  addText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  searchWrap: { margin: spacing.lg, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  searchInput: { paddingHorizontal: spacing.lg, paddingVertical: 14, color: '#fff', fontSize: 15 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#fff', marginBottom: 6 },
  emptySub: { fontSize: 13, color: 'rgba(255,255,255,0.4)' },
});

const m = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: '#111', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.xxl, paddingBottom: 40 },
  handle: { width: 36, height: 4, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2, alignSelf: 'center', marginBottom: spacing.xl },
  title: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 4 },
  sub: { fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: spacing.xl },
  field: { marginBottom: spacing.md },
  label: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.5)', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 },
  input: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: 14, color: '#fff', fontSize: 15 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  cancelBtn: { flex: 1, paddingVertical: 16, alignItems: 'center', borderRadius: radius.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  cancelText: { fontSize: 15, fontWeight: '700', color: 'rgba(255,255,255,0.6)' },
  createBtn: { flex: 2, borderRadius: radius.xl, overflow: 'hidden', shadowColor: '#f97316', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
  createGrad: { paddingVertical: 16, alignItems: 'center' },
  createText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});

const pc = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: radius.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', padding: spacing.md },
  name: { fontSize: 15, fontWeight: '700', color: '#fff', marginBottom: 2 },
  email: { fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 6 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 4 },
  actionBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
});
