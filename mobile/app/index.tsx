/**
 * app/index.tsx
 *
 * Animated splash screen that transitions into the auth screen.
 * Shows:
 *  1. Dark background with glowing brand orb (scale + opacity in)
 *  2. App name types in letter-by-letter
 *  3. Tagline fades up
 *  4. CTA button springs in
 *  5. Already signed-in users redirect to tabs automatically
 */
import { useEffect, useRef } from 'react';
import {
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { useAuthStore } from '../src/stores/auth.store';
import { colors, radius, spacing } from '../src/theme';

const { width, height } = Dimensions.get('window');

// Animated Pressable
const AnimPressable = Animated.createAnimatedComponent(Pressable);

// ─── Floating particle ────────────────────────────────────────────────────────
function Particle({
  delay,
  x,
  size,
  color,
}: {
  delay: number;
  x: number;
  size: number;
  color: string;
}) {
  const y   = useSharedValue(height * 0.9);
  const op  = useSharedValue(0);
  const scl = useSharedValue(0.4);

  useEffect(() => {
    const dur = 3500 + Math.random() * 2000;
    y.value = withDelay(
      delay,
      withRepeat(
        withTiming(height * 0.05, { duration: dur, easing: Easing.out(Easing.quad) }),
        -1,
        false,
      ),
    );
    op.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(0.7, { duration: dur * 0.2 }),
          withTiming(0.4, { duration: dur * 0.6 }),
          withTiming(0,   { duration: dur * 0.2 }),
        ),
        -1,
        false,
      ),
    );
    scl.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1,   { duration: dur * 0.3 }),
          withTiming(0.3, { duration: dur * 0.7 }),
        ),
        -1,
        false,
      ),
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { scale: scl.value }],
    opacity:   op.value,
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left:     x,
          width:    size,
          height:   size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

// ─── Glowing orb ──────────────────────────────────────────────────────────────
function GlowOrb() {
  const scale  = useSharedValue(0);
  const rotate = useSharedValue(0);
  const pulse  = useSharedValue(1);

  useEffect(() => {
    scale.value  = withSpring(1, { damping: 12, stiffness: 80 });
    rotate.value = withRepeat(withTiming(360, { duration: 8000, easing: Easing.linear }), -1, false);
    pulse.value  = withDelay(
      600,
      withRepeat(
        withSequence(
          withTiming(1.08, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
          withTiming(1,    { duration: 2000, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
  }, []);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value * pulse.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [
      { scale:  interpolate(pulse.value, [1, 1.08], [1, 1.15], Extrapolation.CLAMP) },
      { rotate: `${rotate.value}deg` },
    ],
    opacity: interpolate(pulse.value, [1, 1.08], [0.15, 0.05], Extrapolation.CLAMP),
  }));

  return (
    <Animated.View style={[styles.orbWrap, orbStyle]}>
      {/* Outer glow */}
      <Animated.View style={[styles.orbRing, ringStyle]} />

      {/* Core gradient */}
      <LinearGradient
        colors={['#fb923c', '#f97316', '#ea580c']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.orbCore}
      >
        {/* Inner highlight */}
        <View style={styles.orbHighlight} />

        {/* Logo mark */}
        <Text style={styles.orbLetter}>F</Text>
      </LinearGradient>
    </Animated.View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
const PARTICLES = [
  { delay: 0,    x: width * 0.1,  size: 6,  color: 'rgba(249,115,22,0.6)' },
  { delay: 400,  x: width * 0.25, size: 4,  color: 'rgba(251,146,60,0.5)' },
  { delay: 800,  x: width * 0.45, size: 8,  color: 'rgba(234,88,12,0.4)'  },
  { delay: 200,  x: width * 0.65, size: 5,  color: 'rgba(249,115,22,0.7)' },
  { delay: 600,  x: width * 0.8,  size: 7,  color: 'rgba(251,146,60,0.5)' },
  { delay: 1000, x: width * 0.55, size: 3,  color: 'rgba(249,115,22,0.8)' },
];

export default function SplashScreen() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const btnScale = useSharedValue(1);

  // Auto-redirect authenticated users to their role's dashboard
  useEffect(() => {
    if (isAuthenticated) {
      const role = useAuthStore.getState().user?.role;
      const t = setTimeout(() => {
        if (role === 'company')      router.replace('/(admin)');
        else if (role === 'photographer') router.replace('/(photographer)');
        else router.replace('/(tabs)');
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [isAuthenticated]);

  const btnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: btnScale.value }],
  }));

  const handleGetStarted = () => {
    btnScale.value = withSequence(
      withSpring(0.94, { damping: 10 }),
      withSpring(1,    { damping: 10 }),
    );
    setTimeout(() => router.push('/auth'), 120);
  };

  return (
    <View style={styles.container}>
      {/* Background gradient */}
      <LinearGradient
        colors={['#0a0a0a', '#0f0f0f', '#0a0a0a']}
        style={StyleSheet.absoluteFill}
      />

      {/* Brand-colour radial hint */}
      <View style={styles.bgGlow} />

      {/* Floating particles */}
      {PARTICLES.map((p, i) => (
        <Particle key={i} {...p} />
      ))}

      {/* ── Content ── */}
      <View style={styles.content}>
        {/* Logo orb */}
        <GlowOrb />

        {/* App name */}
        <Animated.Text
          entering={FadeInDown.delay(400).duration(600).springify()}
          style={styles.appName}
        >
          FACE<Text style={styles.appNameAccent}>VAULT</Text>
        </Animated.Text>

        {/* Tagline */}
        <Animated.Text
          entering={FadeIn.delay(700).duration(700)}
          style={styles.tagline}
        >
          AI-powered face recognition{'\n'}for event photographers
        </Animated.Text>

        {/* Feature pills */}
        <Animated.View
          entering={FadeInUp.delay(900).duration(500)}
          style={styles.pills}
        >
          {['📸 Upload once', '🤖 AI indexes', '🔍 Guests find themselves'].map((p) => (
            <View key={p} style={styles.pill}>
              <Text style={styles.pillText}>{p}</Text>
            </View>
          ))}
        </Animated.View>
      </View>

      {/* ── Bottom CTA ── */}
      <Animated.View
        entering={FadeInUp.delay(1100).duration(600).springify()}
        style={styles.bottom}
      >
        <AnimPressable
          onPress={handleGetStarted}
          style={[styles.ctaBtn, btnStyle]}
        >
          <LinearGradient
            colors={['#f97316', '#ea580c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.ctaGradient}
          >
            <Text style={styles.ctaBtnText}>Get started →</Text>
          </LinearGradient>
        </AnimPressable>

        <Animated.Text
          entering={FadeIn.delay(1400).duration(600)}
          style={styles.terms}
        >
          Free for photographers · No credit card required
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

const ORB_SIZE = 120;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  bgGlow: {
    position: 'absolute',
    top:    height * 0.15,
    left:   width  * 0.5 - 180,
    width:  360,
    height: 360,
    borderRadius: 180,
    backgroundColor: 'rgba(249,115,22,0.07)',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },

  // ── Orb ──
  orbWrap: {
    width:  ORB_SIZE,
    height: ORB_SIZE,
    marginBottom: spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbRing: {
    position: 'absolute',
    width:  ORB_SIZE * 1.6,
    height: ORB_SIZE * 1.6,
    borderRadius: ORB_SIZE * 0.8,
    borderWidth: 2,
    borderColor: 'rgba(249,115,22,0.3)',
  },
  orbCore: {
    width:  ORB_SIZE,
    height: ORB_SIZE,
    borderRadius: ORB_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#f97316',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
    elevation: 20,
  },
  orbHighlight: {
    position: 'absolute',
    top:   10,
    left:  18,
    width: 30,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.25)',
    transform: [{ rotate: '-30deg' }],
  },
  orbLetter: {
    fontSize: 48,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: -1,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },

  // ── Text ──
  appName: {
    fontSize:      42,
    fontWeight:    '900',
    color:         '#ffffff',
    letterSpacing: -1.5,
    marginBottom:  spacing.md,
  },
  appNameAccent: {
    color: colors.brand[500],
  },
  tagline: {
    fontSize:   16,
    color:      'rgba(255,255,255,0.5)',
    textAlign:  'center',
    lineHeight: 24,
    marginBottom: spacing.xxxl,
  },

  // ── Pills ──
  pills: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  pill: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius:    radius.full,
    borderWidth:     1,
    borderColor:     'rgba(255,255,255,0.1)',
    paddingHorizontal: 16,
    paddingVertical:    8,
  },
  pillText: {
    fontSize:   13,
    color:      'rgba(255,255,255,0.7)',
    fontWeight: '500',
  },

  // ── Bottom ──
  bottom: {
    paddingHorizontal: spacing.xxl,
    paddingBottom:     52,
    alignItems:        'center',
    gap:               spacing.lg,
  },
  ctaBtn: {
    width:        '100%',
    borderRadius: radius.xl,
    overflow:     'hidden',
    shadowColor:  '#f97316',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation:    12,
  },
  ctaGradient: {
    paddingVertical:   18,
    alignItems:        'center',
    justifyContent:    'center',
  },
  ctaBtnText: {
    fontSize:   17,
    fontWeight: '700',
    color:      '#fff',
    letterSpacing: 0.3,
  },
  terms: {
    fontSize: 12,
    color:    'rgba(255,255,255,0.3)',
    textAlign: 'center',
  },
});
