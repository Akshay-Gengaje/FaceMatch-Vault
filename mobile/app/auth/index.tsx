/**
 * app/auth/index.tsx
 *
 * Two distinct login paths:
 * GUESTS     → Google OAuth  |  Phone OTP
 * STAFF      → Photographer (email+pass) | Admin/Company (email+pass)
 *
 * After login, role-based redirect:
 * company      → /(admin)
 * photographer → /(photographer)
 * guest (OTP/Google) → /(tabs)
 */
import { useRef, useState } from 'react';
import {
  Alert, Dimensions, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View, Modal, FlatList,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import Animated, {
  FadeIn, FadeInDown, FadeInUp, SlideInRight, SlideOutLeft,
  useAnimatedStyle, useSharedValue, withSequence, withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi, getApiError } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { API_URL } from '../../src/lib/config';
import { colors, radius, spacing } from '../../src/theme';

WebBrowser.maybeCompleteAuthSession();

const { width } = Dimensions.get('window');
const AnimPressable = Animated.createAnimatedComponent(Pressable);

// ─── Constants ────────────────────────────────────────────────────────────────
const COUNTRIES = [
  { code: 'IN', dialCode: '+91', flag: '🇮🇳', name: 'India' },
  { code: 'US', dialCode: '+1', flag: '🇺🇸', name: 'United States' },
  { code: 'GB', dialCode: '+44', flag: '🇬🇧', name: 'United Kingdom' },
  { code: 'CA', dialCode: '+1', flag: '🇨🇦', name: 'Canada' },
  { code: 'AU', dialCode: '+61', flag: '🇦🇺', name: 'Australia' },
  { code: 'AE', dialCode: '+971', flag: '🇦🇪', name: 'United Arab Emirates' },
  { code: 'SG', dialCode: '+65', flag: '🇸🇬', name: 'Singapore' },
  // Add more countries as needed
];

// Role routing helper
function redirectAfterLogin(role: string) {
  if (role === 'company') return router.replace('/(admin)');
  if (role === 'photographer') return router.replace('/(photographer)');
  // guest (OTP / Google) → guest tabs
  return router.replace('/(tabs)');
}

type Mode   = 'landing' | 'guest' | 'staff';
type Step   = 'phone' | 'otp' | 'admin';

// ─── Shared sub-components ────────────────────────────────────────────────────
function StyledInput({ label, value, onChangeText, placeholder, keyboardType = 'default',
  secureTextEntry = false, maxLength, autoFocus = false, right }: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; keyboardType?: any; secureTextEntry?: boolean;
  maxLength?: number; autoFocus?: boolean; right?: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={inp.wrap}>
      <Text style={inp.label}>{label}</Text>
      <View style={[inp.field, focused && inp.focused]}>
        <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder}
          placeholderTextColor="rgba(255,255,255,0.2)" keyboardType={keyboardType}
          secureTextEntry={secureTextEntry} maxLength={maxLength} autoFocus={autoFocus}
          autoCapitalize="none" style={inp.text}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
        {right}
      </View>
    </View>
  );
}

function PhoneInput({ label, value, onChangeText, country, onSelectCountry, autoFocus = false }: {
  label: string; value: string; onChangeText: (t: string) => void;
  country: typeof COUNTRIES[0]; onSelectCountry: (c: typeof COUNTRIES[0]) => void;
  autoFocus?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <View style={inp.wrap}>
      <Text style={inp.label}>{label}</Text>
      <View style={[inp.field, focused && inp.focused, { paddingHorizontal: 0 }]}>
        
        {/* Country Selector Button */}
        <Pressable 
          style={s.countryPickerBtn}
          onPress={() => setModalVisible(true)}
        >
          <Text style={{ fontSize: 18, marginRight: 6 }}>{country.flag}</Text>
          <Text style={{ fontSize: 16, color: '#fff', fontWeight: '500' }}>{country.dialCode}</Text>
          <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginLeft: 6 }}>▼</Text>
        </Pressable>

        {/* Number Input */}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="98765 43210"
          placeholderTextColor="rgba(255,255,255,0.2)"
          keyboardType="phone-pad"
          autoFocus={autoFocus}
          style={[inp.text, { paddingHorizontal: spacing.md }]}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>

      {/* Country Selection Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalOverlay}>
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Select Country</Text>
              <Pressable onPress={() => setModalVisible(false)} hitSlop={20}>
                <Text style={s.modalClose}>✕</Text>
              </Pressable>
            </View>
            <FlatList
              data={COUNTRIES}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <Pressable
                  style={s.countryItem}
                  onPress={() => {
                    onSelectCountry(item);
                    setModalVisible(false);
                  }}
                >
                  <Text style={s.countryFlag}>{item.flag}</Text>
                  <Text style={s.countryName}>{item.name}</Text>
                  <Text style={s.countryDialCode}>{item.dialCode}</Text>
                </Pressable>
              )}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function PrimaryButton({ label, onPress, loading = false, disabled = false, color = 'brand' }: {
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

function OtpDots({ value }: { value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: spacing.md }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <View key={i} style={[otpS.dot, i < value.length && otpS.filled, i === value.length && otpS.active]} />
      ))}
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function AuthScreen() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const [mode, setMode] = useState<Mode>('landing');
  const [step, setStep] = useState<Step>('phone');

  const [phone,    setPhone]    = useState('');
  const [country,  setCountry]  = useState(COUNTRIES[0]); // Default is +91 (Index 0)
  const [code,     setCode]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);

  // ── Google OAuth ─────────────────────────────────────────────────────────────
  const handleGoogle = async () => {
    try {
      const redirectUri = 'facevault://auth/callback';
      const authUrl = `${API_URL}/auth/google?redirect=${encodeURIComponent(redirectUri)}`;
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);
      if (result.type === 'success' && result.url) {
        const url = new URL(result.url);
        const accessToken  = url.searchParams.get('accessToken');
        const refreshToken = url.searchParams.get('refreshToken');
        if (accessToken && refreshToken) {
          Alert.alert('Success', 'Signed in with Google!');
        }
      }
    } catch (err) {
      Alert.alert('Error', getApiError(err, 'Google sign-in failed'));
    }
  };

  // ── OTP flow ──────────────────────────────────────────────────────────────────
  const handleSendOtp = async () => {
    if (!phone.trim()) return Alert.alert('Error', 'Enter your phone number');
    setLoading(true);
    try {
      const fullPhoneNumber = `${country.dialCode}${phone.trim()}`;
      await authApi.sendOtp(fullPhoneNumber);
      Alert.alert('OTP Sent ✓', '🛠 Dev: check the backend terminal for your code.');
      setStep('otp');
    } catch (err) { Alert.alert('Error', getApiError(err, 'Failed to send OTP')); }
    finally { setLoading(false); }
  };

  const handleVerifyOtp = async () => {
    if (code.length !== 6) return Alert.alert('Error', 'Enter the 6-digit code');
    setLoading(true);
    try {
      const fullPhoneNumber = `${country.dialCode}${phone.trim()}`;
      const { data } = await authApi.verifyOtp(fullPhoneNumber, code);
      await setAuth(data.user, data.accessToken, data.refreshToken);
      redirectAfterLogin(data.user.role);
    } catch (err) { Alert.alert('Error', getApiError(err, 'Invalid or expired OTP')); }
    finally { setLoading(false); }
  };

  // ── Admin login ────────────────────────────────────────────────────────────────
  const handleAdminLogin = async () => {
    if (!email.trim() || !password) return Alert.alert('Error', 'Fill in all fields');
    setLoading(true);
    try {
      const { data } = await authApi.companyLogin(email.trim(), password);
      await setAuth(data.user, data.accessToken, data.refreshToken);
      redirectAfterLogin(data.user.role);
    } catch (err) { Alert.alert('Error', getApiError(err, 'Invalid credentials')); }
    finally { setLoading(false); }
  };

  const reset = () => {
    setMode('landing'); setStep('phone'); setCode('');
    setEmail(''); setPassword('');
  };

  // ── Render ─────────────────────────────────────────────────────────────────────
  return (
    <LinearGradient colors={['#0a0a0a', '#0f0f0f']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {/* Logo header */}
            <Animated.View entering={FadeInDown.duration(500)} style={s.header}>
              {mode !== 'landing' && (
                <Pressable onPress={reset} style={s.backBtn}>
                  <Text style={s.backText}>← Back</Text>
                </Pressable>
              )}
              <LinearGradient colors={['#f97316', '#ea580c']} style={s.logoGrad}>
                <Text style={s.logoF}>F</Text>
              </LinearGradient>
              <Text style={s.appName}>FaceVault</Text>
            </Animated.View>

            {/* ── Landing: choose path ── */}
            {mode === 'landing' && (
              <Animated.View key="landing" entering={FadeInUp.duration(500)} style={s.section}>
                <Text style={s.headline}>Welcome</Text>
                <Text style={s.subline}>Who are you signing in as?</Text>

                {/* Guest block */}
                <View style={s.pathCard}>
                  <View style={s.pathHeader}>
                    <Text style={s.pathEmoji}>🎉</Text>
                    <View>
                      <Text style={s.pathTitle}>Guest</Text>
                      <Text style={s.pathSub}>Find your photos from an event</Text>
                    </View>
                  </View>
                  <View style={s.pathBtns}>
                    <Pressable style={[s.oauthBtn, { flex: 1 }]} onPress={handleGoogle}>
                      <Text style={s.oauthIcon}>G</Text>
                      <Text style={s.oauthText}>Google</Text>
                    </Pressable>
                    <Pressable style={[s.oauthBtn, { flex: 1 }]} onPress={() => { setMode('guest'); setStep('phone'); }}>
                      <Text style={s.oauthIcon}>📱</Text>
                      <Text style={s.oauthText}>Phone OTP</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={s.divider}>
                  <View style={s.divLine} /><Text style={s.divText}>or</Text><View style={s.divLine} />
                </View>

                {/* Staff block */}
                <View style={s.pathCard}>
                  <View style={s.pathHeader}>
                    <Text style={s.pathEmoji}>🏢</Text>
                    <View>
                      <Text style={s.pathTitle}>Staff</Text>
                      <Text style={s.pathSub}>Photographer or admin login</Text>
                    </View>
                  </View>
                  <View style={s.pathBtns}>
                    <Pressable style={[s.oauthBtn, { flex: 1 }]} onPress={() => router.push('/auth/photographer/sign-in')}>
                      <Text style={s.oauthIcon}>📷</Text>
                      <Text style={s.oauthText}>Photographer</Text>
                    </Pressable>
                    <Pressable style={[s.oauthBtn, { flex: 1 }]} onPress={() => { setMode('staff'); setStep('admin'); }}>
                      <Text style={s.oauthIcon}>👑</Text>
                      <Text style={s.oauthText}>Admin</Text>
                    </Pressable>
                  </View>
                </View>
              </Animated.View>
            )}

            {/* ── Guest: Phone OTP ── */}
            {mode === 'guest' && step === 'phone' && (
              <Animated.View key="guest-phone" entering={SlideInRight.duration(300)} exiting={SlideOutLeft.duration(200)} style={s.section}>
                <Text style={s.headline}>Phone login</Text>
                <Text style={s.subline}>We'll send a 6-digit verification code</Text>
                
                <PhoneInput 
                  label="Phone number" 
                  value={phone} 
                  onChangeText={setPhone}
                  country={country}
                  onSelectCountry={setCountry}
                  autoFocus
                />

                <PrimaryButton label="Send OTP" onPress={handleSendOtp} loading={loading} disabled={!phone.trim()} />
              </Animated.View>
            )}

            {mode === 'guest' && step === 'otp' && (
              <Animated.View key="guest-otp" entering={SlideInRight.duration(300)} exiting={SlideOutLeft.duration(200)} style={s.section}>
                <Text style={s.headline}>Enter the code</Text>
                <Text style={s.subline}>Sent to {country.dialCode} {phone}</Text>
                <OtpDots value={code} />
                <StyledInput label="6-digit OTP" value={code}
                  onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000" keyboardType="number-pad" maxLength={6} autoFocus />
                <PrimaryButton label="Verify & sign in" onPress={handleVerifyOtp} loading={loading} disabled={code.length !== 6} />
                <Pressable onPress={() => { setCode(''); setStep('phone'); }} style={s.linkWrap}>
                  <Text style={s.linkText}>← Change number</Text>
                </Pressable>
              </Animated.View>
            )}

            {/* ── Staff: Admin ── */}
            {mode === 'staff' && step === 'admin' && (
              <Animated.View key="staff-admin" entering={SlideInRight.duration(300)} exiting={SlideOutLeft.duration(200)} style={s.section}>
                <View style={[s.roleBadge, { backgroundColor: 'rgba(249,115,22,0.15)', borderColor: 'rgba(249,115,22,0.3)' }]}>
                  <Text style={[s.roleBadgeText, { color: colors.brand[400] }]}>👑 Admin login</Text>
                </View>
                <Text style={s.headline}>Admin portal</Text>
                <Text style={s.subline}>Sign in with your company credentials</Text>
                <StyledInput label="Email" value={email} onChangeText={setEmail} placeholder="admin@company.com" keyboardType="email-address" autoFocus />
                <StyledInput label="Password" value={password} onChangeText={setPassword} placeholder="Your password"
                  secureTextEntry={!showPass}
                  right={<Pressable onPress={() => setShowPass(v => !v)} style={{ paddingHorizontal: 12 }}>
                    <Text style={{ fontSize: 16 }}>{showPass ? '🙈' : '👁'}</Text>
                  </Pressable>} />
                <PrimaryButton label="Sign in as Admin" onPress={handleAdminLogin}
                  loading={loading} disabled={!email.trim() || !password} color="brand" />
                <Pressable onPress={() => router.push('/auth/photographer/sign-in')} style={s.linkWrap}>
                  <Text style={s.linkText}>Sign in as Photographer instead →</Text>
                </Pressable>
              </Animated.View>
            )}

            <Animated.Text entering={FadeIn.delay(800).duration(500)} style={s.terms}>
              By signing in you agree to our Terms & Privacy Policy
            </Animated.Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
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

  pathCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: radius.xl, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)', padding: spacing.lg, gap: spacing.md,
  },
  pathHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pathEmoji: { fontSize: 28 },
  pathTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  pathSub:   { fontSize: 13, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  pathBtns:  { flexDirection: 'row', gap: spacing.sm },
  oauthBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 12, paddingHorizontal: 14,
  },
  oauthIcon: { fontSize: 16, fontWeight: '700', color: '#fff' },
  oauthText: { fontSize: 13, fontWeight: '600', color: '#fff' },

  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: spacing.xs },
  divLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.08)' },
  divText: { fontSize: 12, color: 'rgba(255,255,255,0.3)' },

  roleBadge: {
    alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: radius.full, backgroundColor: 'rgba(96,165,250,0.12)',
    borderWidth: 1, borderColor: 'rgba(96,165,250,0.25)',
  },
  roleBadgeText: { fontSize: 13, fontWeight: '600', color: '#60a5fa' },

  linkWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  linkText: { fontSize: 13, color: colors.brand[400], fontWeight: '600' },
  terms: { textAlign: 'center', fontSize: 11, color: 'rgba(255,255,255,0.2)', marginTop: spacing.xxxl },

  // Added Styles for Country Selector Modal
  countryPickerBtn: {
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: spacing.md, 
    borderRightWidth: 1, 
    borderRightColor: 'rgba(255,255,255,0.1)', 
    height: '100%',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#121212',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '60%',
    paddingBottom: spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  modalClose: {
    fontSize: 20,
    color: 'rgba(255,255,255,0.5)',
    paddingHorizontal: spacing.sm,
  },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  countryFlag: {
    fontSize: 26,
    marginRight: spacing.md,
  },
  countryName: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
  },
  countryDialCode: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.5)',
  },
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

const otpS = StyleSheet.create({
  dot: {
    width: 14, height: 14, borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  filled: { backgroundColor: colors.brand[500], borderColor: colors.brand[500] },
  active: { borderColor: colors.brand[400], borderWidth: 2 },
});