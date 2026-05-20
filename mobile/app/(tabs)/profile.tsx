import { StyleSheet, Text, View, Pressable, Alert } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi, getApiError } from '../../src/lib/api';
import { getRefreshToken } from '../../src/lib/tokens';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing, radius } from '../../src/theme';

export default function ProfileTab() {
  const { user, clearAuth } = useAuthStore();

  const handleLogout = async () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          const refresh = await getRefreshToken();
          if (refresh) {
            try { await authApi.logout(refresh); } catch {}
          }
          await clearAuth();
          router.replace('/');
        },
      },
    ]);
  };

  const initial = (user?.name?.[0] || user?.email?.[0] || user?.phone?.[0] || '?').toUpperCase();

  return (
    <View style={s.container}>
      <SafeAreaView edges={['top']}>
        <Animated.View entering={FadeInDown.duration(500)} style={s.hero}>
          {/* Avatar */}
          <LinearGradient colors={['#f97316', '#ea580c']} style={s.avatar}>
            <Text style={s.avatarText}>{initial}</Text>
          </LinearGradient>

          <Text style={s.name}>{user?.name || 'FaceVault User'}</Text>
          <Text style={s.email}>{user?.email || user?.phone || ''}</Text>

          <View style={s.roleBadge}>
            <Text style={s.roleText}>
              {user?.role === 'company' ? '🏢 Company Admin' : '📷 Photographer'}
            </Text>
          </View>
        </Animated.View>

        {/* Info rows */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)} style={s.card}>
          {[
            { label: 'User ID', value: user?.id?.slice(0, 8) + '…' },
            { label: 'Role',    value: user?.role },
            { label: 'Status',  value: user?.isActive ? 'Active ✓' : 'Inactive' },
          ].map((row) => (
            <View key={row.label} style={s.row}>
              <Text style={s.rowLabel}>{row.label}</Text>
              <Text style={s.rowValue}>{row.value ?? '—'}</Text>
            </View>
          ))}
        </Animated.View>

        {/* Sign out */}
        <Animated.View entering={FadeInDown.delay(350).duration(400)} style={s.signOutWrap}>
          <Pressable onPress={handleLogout} style={s.signOutBtn}>
            <Text style={s.signOutText}>Sign out</Text>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a', padding: spacing.xxl },

  hero: { alignItems: 'center', marginBottom: spacing.xxxl },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.lg,
    shadowColor: '#f97316', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5, shadowRadius: 16, elevation: 10,
  },
  avatarText: { fontSize: 36, fontWeight: '900', color: '#fff' },
  name:  { fontSize: 24, fontWeight: '800', color: '#fff', marginBottom: 4 },
  email: { fontSize: 14, color: 'rgba(255,255,255,0.4)', marginBottom: spacing.md },
  roleBadge: {
    backgroundColor: 'rgba(249,115,22,0.15)',
    borderRadius: radius.full, borderWidth: 1,
    borderColor: 'rgba(249,115,22,0.3)',
    paddingHorizontal: 14, paddingVertical: 6,
  },
  roleText: { fontSize: 13, color: colors.brand[400], fontWeight: '600' },

  card: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: radius.xl,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden', marginBottom: spacing.xxl,
  },
  row: {
    flexDirection: 'row', justifyContent: 'space-between',
    padding: spacing.lg, borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  rowLabel: { fontSize: 14, color: 'rgba(255,255,255,0.4)' },
  rowValue: { fontSize: 14, color: '#fff', fontWeight: '600' },

  signOutWrap: { alignItems: 'center' },
  signOutBtn: {
    paddingVertical: 16, paddingHorizontal: 48,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderWidth: 1, borderColor: 'rgba(239,68,68,0.25)',
  },
  signOutText: { fontSize: 15, fontWeight: '700', color: '#ef4444' },
});
