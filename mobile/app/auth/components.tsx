import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { router } from 'expo-router';
import { colors, radius, spacing } from '../../src/theme';

const AnimPressable = Animated.createAnimatedComponent(Pressable);

export function redirectAfterLogin(role: string) {
  if (role === 'company') return router.replace('/(admin)');
  if (role === 'photographer') return router.replace('/(photographer)');
  return router.replace('/(tabs)');
}

export function StyledInput({ label, value, onChangeText, placeholder, keyboardType = 'default',
  secureTextEntry = false, maxLength, autoFocus = false, right, autoCapitalize = 'none' }: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'number-pad';
  secureTextEntry?: boolean; maxLength?: number; autoFocus?: boolean; right?: React.ReactNode;
  autoCapitalize?: 'none' | 'words' | 'sentences';
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={inp.wrap}>
      <Text style={inp.label}>{label}</Text>
      <View style={[inp.field, focused && inp.focused]}>
        <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder}
          placeholderTextColor="rgba(255,255,255,0.2)" keyboardType={keyboardType}
          secureTextEntry={secureTextEntry} maxLength={maxLength} autoFocus={autoFocus}
          autoCapitalize={autoCapitalize} style={inp.text}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
        {right}
      </View>
    </View>
  );
}

export function PrimaryButton({ label, onPress, loading = false, disabled = false, color = 'brand' }: {
  label: string; onPress: () => void; loading?: boolean; disabled?: boolean; color?: 'brand' | 'blue' | 'dark';
}) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const gradients = {
    brand: ['#f97316', '#ea580c'] as [string, string],
    blue:  ['#3b82f6', '#2563eb'] as [string, string],
    dark:  ['#2a2a2a', '#1a1a1a'] as [string, string],
  };
  return (
    <AnimPressable
      onPress={() => { scale.value = withSequence(withSpring(0.96, { damping: 10 }), withSpring(1, { damping: 10 })); onPress(); }}
      disabled={disabled || loading}
      style={[btnS.wrap, style, (disabled || loading) && btnS.disabled]}
    >
      <LinearGradient colors={disabled ? ['#333', '#222'] : gradients[color]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={btnS.gradient}>
        <Text style={btnS.label}>{loading ? 'Please wait…' : label}</Text>
      </LinearGradient>
    </AnimPressable>
  );
}

export const authStyles = StyleSheet.create({
  scroll: { padding: spacing.xxl, paddingTop: spacing.lg, flexGrow: 1 },
  header: { alignItems: 'center', marginBottom: spacing.xxxl },
  backBtn: { alignSelf: 'flex-start', marginBottom: spacing.lg },
  backText: { fontSize: 14, color: colors.brand[400], fontWeight: '600' },
  logoGrad: {
    width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.md,
    shadowColor: '#f97316', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.5, shadowRadius: 14, elevation: 8,
  },
  logoF: { fontSize: 30, fontWeight: '900', color: '#fff' },
  appName: { fontSize: 26, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
  section: { gap: spacing.lg },
  headline: { fontSize: 28, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  subline:  { fontSize: 14, color: 'rgba(255,255,255,0.4)', marginTop: -spacing.sm },
  roleBadge: {
    alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: radius.full, backgroundColor: 'rgba(96,165,250,0.12)',
    borderWidth: 1, borderColor: 'rgba(96,165,250,0.25)',
  },
  roleBadgeText: { fontSize: 13, fontWeight: '600', color: '#60a5fa' },
  linkWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  linkText: { fontSize: 13, color: colors.brand[400], fontWeight: '600' },
});

const inp = StyleSheet.create({
  wrap:    { gap: 6 },
  label:   { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.45)', letterSpacing: 0.8, textTransform: 'uppercase' },
  field: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: radius.lg, paddingHorizontal: spacing.lg,
  },
  focused: { borderColor: colors.brand[500], backgroundColor: 'rgba(249,115,22,0.08)' },
  text:    { flex: 1, fontSize: 16, color: '#fff', paddingVertical: 16, fontWeight: '500' },
});

const btnS = StyleSheet.create({
  wrap: {
    borderRadius: radius.xl, overflow: 'hidden',
    shadowColor: '#f97316', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 14, elevation: 8,
  },
  gradient: { paddingVertical: 18, alignItems: 'center' },
  label:    { fontSize: 16, fontWeight: '700', color: '#fff', letterSpacing: 0.3 },
  disabled: { shadowOpacity: 0, elevation: 0 },
});
