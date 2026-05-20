import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { FadeInDown, SlideInRight } from 'react-native-reanimated';
import { authApi, getApiError } from '../../../src/lib/api';
import { useAuthStore } from '../../../src/stores/auth.store';
import { authStyles as s, PrimaryButton, redirectAfterLogin, StyledInput } from '../components';

export default function PhotographerSignIn() {
  const setAuth = useAuthStore((st) => st.setAuth);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return Alert.alert('Error', 'Enter a valid mobile number');
    if (password.length < 8) return Alert.alert('Error', 'Password must be at least 8 characters');
    setLoading(true);
    try {
      const { data } = await authApi.photographerLogin(phone.trim(), password);
      await setAuth(data.user, data.accessToken, data.refreshToken);
      redirectAfterLogin(data.user.role);
    } catch (err) {
      Alert.alert('Sign in failed', getApiError(err, 'Invalid phone number or password'));
    } finally {
      setLoading(false);
    }
  };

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
                <Text style={s.roleBadgeText}>Sign in</Text>
              </View>
              <Text style={s.headline}>Welcome back</Text>
              <Text style={s.subline}>Use your mobile number and password</Text>

              <StyledInput label="Mobile number" value={phone} onChangeText={setPhone}
                placeholder="+91 98765 43210" keyboardType="phone-pad" autoFocus />
              <StyledInput label="Password" value={password} onChangeText={setPassword}
                placeholder="Your password" secureTextEntry={!showPass}
                right={
                  <Pressable onPress={() => setShowPass((v) => !v)} style={{ paddingHorizontal: 12 }}>
                    <Text style={{ fontSize: 16 }}>{showPass ? '🙈' : '👁'}</Text>
                  </Pressable>
                } />

              <PrimaryButton label="Sign in" onPress={handleSignIn} loading={loading}
                disabled={phone.replace(/\D/g, '').length < 10 || password.length < 8} color="blue" />

              <Pressable onPress={() => router.push('/auth/photographer/sign-up')} style={s.linkWrap}>
                <Text style={s.linkText}>New photographer? Create an account →</Text>
              </Pressable>
              <Pressable onPress={() => router.replace('/auth')} style={s.linkWrap}>
                <Text style={[s.linkText, { color: 'rgba(255,255,255,0.35)' }]}>← All sign-in options</Text>
              </Pressable>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
