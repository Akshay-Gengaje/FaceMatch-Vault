import { StyleSheet, Text, View, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing, radius } from '../../src/theme';

const FEATURES = [
  { icon: '📸', title: 'Upload Photos',    desc: 'Bulk upload event photos in one go',       color: '#3b82f6' },
  { icon: '🤖', title: 'AI Processing',   desc: 'Every face indexed automatically',           color: colors.brand[500] },
  { icon: '🔍', title: 'Guest Search',    desc: 'Guests scan face, find their photos',        color: '#10b981' },
  { icon: '🔒', title: 'Privacy First',   desc: 'Face data never stored permanently',         color: '#8b5cf6' },
];

export default function HomeTab() {
  const user = useAuthStore((s) => s.user);
  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  })();

  return (
    <View style={s.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <LinearGradient colors={['#111111', '#0a0a0a']} style={s.hero}>
          <SafeAreaView edges={['top']}>
            <Animated.View entering={FadeInDown.duration(500)} style={s.heroContent}>
              <View style={s.orbSmall}>
                <LinearGradient colors={['#f97316', '#ea580c']} style={s.orbGrad}>
                  <Text style={s.orbF}>F</Text>
                </LinearGradient>
              </View>
              <Text style={s.greeting}>{greeting} 👋</Text>
              <Text style={s.heroName}>
                {user?.name || user?.email?.split('@')[0] || user?.phone || 'there'}
              </Text>
              <Text style={s.heroRole}>
                {user?.role === 'company' ? '🏢 Company Admin' : '📷 Photographer'}
              </Text>
            </Animated.View>
          </SafeAreaView>
        </LinearGradient>

        {/* Features grid */}
        <View style={s.section}>
          <Animated.Text entering={FadeInDown.delay(200).duration(400)} style={s.sectionTitle}>
            What FaceVault does
          </Animated.Text>
          <View style={s.grid}>
            {FEATURES.map((f, i) => (
              <Animated.View
                key={f.title}
                entering={FadeInUp.delay(300 + i * 80).duration(400)}
                style={[s.card, { borderColor: f.color + '22' }]}
              >
                <View style={[s.cardIcon, { backgroundColor: f.color + '18' }]}>
                  <Text style={s.cardEmoji}>{f.icon}</Text>
                </View>
                <Text style={s.cardTitle}>{f.title}</Text>
                <Text style={s.cardDesc}>{f.desc}</Text>
              </Animated.View>
            ))}
          </View>
        </View>

        {/* Quick note */}
        <Animated.View
          entering={FadeInUp.delay(700).duration(500)}
          style={s.note}
        >
          <Text style={s.noteIcon}>🛠</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.noteTitle}>Dev tip — OTP codes</Text>
            <Text style={s.noteBody}>
              Twilio is not configured. OTP codes are printed to the backend terminal console.
            </Text>
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },

  hero: { paddingBottom: spacing.xxxl },
  heroContent: { alignItems: 'center', paddingHorizontal: spacing.xxl, paddingTop: spacing.xl },
  orbSmall: { marginBottom: spacing.lg },
  orbGrad: {
    width: 56, height: 56, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#f97316', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5, shadowRadius: 12, elevation: 8,
  },
  orbF: { fontSize: 26, fontWeight: '900', color: '#fff' },

  greeting: { fontSize: 14, color: 'rgba(255,255,255,0.4)', marginBottom: 4 },
  heroName: { fontSize: 32, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  heroRole: { fontSize: 14, color: colors.brand[400], marginTop: 6, fontWeight: '600' },

  section: { padding: spacing.xxl },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: spacing.lg },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: {
    width: '47%',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardIcon: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  cardEmoji:  { fontSize: 20 },
  cardTitle:  { fontSize: 14, fontWeight: '700', color: '#fff' },
  cardDesc:   { fontSize: 12, color: 'rgba(255,255,255,0.4)', lineHeight: 17 },

  note: {
    flexDirection: 'row', gap: spacing.md,
    margin: spacing.xxl, marginTop: 0,
    backgroundColor: 'rgba(251,191,36,0.08)',
    borderRadius: radius.xl,
    borderWidth: 1, borderColor: 'rgba(251,191,36,0.2)',
    padding: spacing.lg,
  },
  noteIcon:  { fontSize: 22 },
  noteTitle: { fontSize: 14, fontWeight: '700', color: '#fbbf24', marginBottom: 4 },
  noteBody:  { fontSize: 12, color: 'rgba(255,255,255,0.4)', lineHeight: 18 },
});
