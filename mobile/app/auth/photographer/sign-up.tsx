import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { FadeInDown, SlideInRight } from 'react-native-reanimated';
import { authApi, getApiError } from '../../../src/lib/api';
import { useAuthStore } from '../../../src/stores/auth.store';
import { authStyles as s, PrimaryButton, redirectAfterLogin, StyledInput } from '../components';

export default function PhotographerSignUp() {
  const setAuth = useAuthStore((st) => st.setAuth);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    if (!name.trim()) return Alert.alert('Error', 'Enter your name');
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return Alert.alert('Error', 'Enter a valid mobile number');
    if (password.length < 8) return Alert.alert('Error', 'Password must be at least 8 characters');
    setLoading(true);
    try {
      const { data } = await authApi.photographerRegister({
        phone: phone.trim(),
        name: name.trim(),
        password,
        ...(email.trim() ? { email: email.trim() } : {}),
      });
      await setAuth(data.user, data.accessToken, data.refreshToken);
      Alert.alert('Account created', 'Welcome to FaceVault! Your photographer account is ready.');
      redirectAfterLogin(data.user.role);
    } catch (err) {
      Alert.alert('Sign up failed', getApiError(err, 'Could not create account'));
    } finally {
      setLoading(false);
    }
  };

  const canSubmit =
    name.trim().length > 0 &&
    phone.replace(/\D/g, '').length >= 10 &&
    password.length >= 8;

  return (
    <LinearGradient colors={['#0a0a0a', '#0f0f0f']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            <Animated.View entering={FadeInDown.duration(400)} style={s.header}>
              <Pressable onPress={() => router.back()} style={s.backBtn}>
                <Text style={s.backText}>← Back</Text>
              </Pressable>
              <LinearGradient colors={['#3b82f6', '#2563eb']} style={s.logoGrad}>
                <Text style={s.logoF}>📷</Text>
              </LinearGradient>
              <Text style={s.appName}>Photographer</Text>
            </Animated.View>

            <Animated.View entering={SlideInRight.duration(300)} style={s.section}>
              <View style={s.roleBadge}>
                <Text style={s.roleBadgeText}>Sign up</Text>
              </View>
              <Text style={s.headline}>Create account</Text>
              <Text style={s.subline}>Register with your mobile number</Text>

              <StyledInput label="Full name" value={name} onChangeText={setName}
                placeholder="Your name" autoCapitalize="words" autoFocus />
              <StyledInput label="Mobile number" value={phone} onChangeText={setPhone}
                placeholder="+91 98765 43210" keyboardType="phone-pad" />
              <StyledInput label="Email (optional)" value={email} onChangeText={setEmail}
                placeholder="you@studio.com" keyboardType="email-address" />
              <StyledInput label="Password" value={password} onChangeText={setPassword}
                placeholder="Min. 8 characters" secureTextEntry={!showPass}
                right={
                  <Pressable onPress={() => setShowPass((v) => !v)} style={{ paddingHorizontal: 12 }}>
                    <Text style={{ fontSize: 16 }}>{showPass ? '🙈' : '👁'}</Text>
                  </Pressable>
                } />

              <PrimaryButton label="Create account" onPress={handleSignUp} loading={loading}
                disabled={!canSubmit} color="blue" />

              <Pressable onPress={() => router.replace('/auth/photographer/sign-in')} style={s.linkWrap}>
                <Text style={s.linkText}>Already have an account? Sign in →</Text>
              </Pressable>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
