/**
 * FaceVault — Guest Face Scan Screen
 *
 * Expo Go compatible: uses expo-camera only (no native face-detector module).
 * User aligns face in the oval and taps to capture; matching runs server-side.
 *
 * Capture flow:
 *   Tap shutter → takePictureAsync (quality 0.85) → POST /face-search →
 *   navigate to scan-results.  Selfie is NEVER stored on device or server.
 */
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, spacing } from '../../src/theme';
import { faceSearch, FaceSearchResult } from '../../src/lib/faceApi';

// ─── Constants ────────────────────────────────────────────────────────────────
type ScanState = 'idle' | 'capturing' | 'processing' | 'done' | 'error';
const OVAL_W           = 240;
const OVAL_H           = 300;

// ─────────────────────────────────────────────────────────────────────────────
export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef     = useRef<CameraView>(null);

  const [scanState, setScanState] = useState<ScanState>('idle');
  const [statusMsg, setStatusMsg] = useState('Position your face in the oval, then tap');

  const faceReady    = scanState === 'idle';
  const isProcessing = scanState === 'capturing' || scanState === 'processing';

  // ── Animated oval ring ─────────────────────────────────────────────────────
  const ringOpacity  = useSharedValue(0.35);
  const ringScale    = useSharedValue(1.0);

  useEffect(() => {
    if (faceReady) {
      ringOpacity.value = withRepeat(
        withSequence(
          withTiming(1,   { duration: 600, easing: Easing.out(Easing.ease) }),
          withTiming(0.5, { duration: 600, easing: Easing.in(Easing.ease) }),
        ),
        -1, false,
      );
      ringScale.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 600 }),
          withTiming(1.0,  { duration: 600 }),
        ),
        -1, false,
      );
    } else {
      ringOpacity.value = withTiming(0.35, { duration: 300 });
      ringScale.value   = withTiming(1.0,  { duration: 300 });
    }
  }, [faceReady]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity:   ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  // ── Capture & Search ───────────────────────────────────────────────────────
  const handleCapture = useCallback(async () => {
    if (scanState !== 'idle') return;
    if (!cameraRef.current) return;

    setScanState('capturing');
    setStatusMsg('Capturing your selfie…');

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        base64: false,
        skipProcessing: false,
        imageType: 'jpg',
      });

      if (!photo?.uri) throw new Error('Camera capture failed');

      setScanState('processing');
      setStatusMsg('Searching through event photos…');

      const result: FaceSearchResult = await faceSearch(photo.uri);

      setScanState('done');

      router.push({
        pathname: '/(tabs)/scan-results',
        params: { result: JSON.stringify(result) },
      });

      // Reset for next scan
      setTimeout(() => {
        setScanState('idle');
        setStatusMsg('Position your face in the oval, then tap');
      }, 600);

    } catch (err: any) {
      setScanState('error');
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Something went wrong. Please try again.';
      setStatusMsg(`⚠️  ${msg}`);
      setTimeout(() => {
        setScanState('idle');
        setStatusMsg('Position your face in the oval, then tap');
      }, 4000);
    }
  }, [scanState]);

  // ── Permission: loading ────────────────────────────────────────────────────
  if (!permission) {
    return (
      <View style={s.container}>
        <SafeAreaView style={s.centred}>
          <ActivityIndicator color={colors.brand[400]} size="large" />
        </SafeAreaView>
      </View>
    );
  }

  // ── Permission: denied ────────────────────────────────────────────────────
  if (!permission.granted) {
    return (
      <View style={s.container}>
        <SafeAreaView style={s.centred}>
          <Text style={s.permIcon}>📷</Text>
          <Text style={s.permTitle}>Camera Access Needed</Text>
          <Text style={s.permDesc}>
            FaceVault takes a quick selfie to find your event photos.{'\n\n'}
            Your selfie is{' '}
            <Text style={{ color: colors.brand[400], fontWeight: '700' }}>
              never stored
            </Text>
            {' '}— deleted immediately after matching.
          </Text>
          <Pressable
            style={s.permBtn}
            onPress={async () => {
              const res = await requestPermission();
              if (!res.granted) {
                Alert.alert(
                  'Permission Denied',
                  'Enable camera access in your device Settings.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Open Settings', onPress: () => Linking.openSettings() },
                  ],
                );
              }
            }}
          >
            <LinearGradient colors={['#f97316', '#ea580c']} style={s.permBtnGrad}>
              <Text style={s.permBtnText}>Allow Camera</Text>
            </LinearGradient>
          </Pressable>
        </SafeAreaView>
      </View>
    );
  }

  // ─── Main camera UI ────────────────────────────────────────────────────────
  return (
    <View style={s.container}>

      {/* ── Camera preview ───────────────────────────────────────────────── */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="front"
      />

      {/* ── Gradient vignette ────────────────────────────────────────────── */}
      <LinearGradient
        colors={['rgba(0,0,0,0.70)', 'transparent', 'rgba(0,0,0,0.85)']}
        locations={[0, 0.42, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* ── UI overlay ───────────────────────────────────────────────────── */}
      <SafeAreaView style={s.ui}>

        {/* Header */}
        <Animated.View entering={FadeIn.duration(500)} style={s.header}>
          <View style={s.badge}>
            <Text style={s.badgeTxt}>FACEVAULT</Text>
          </View>
          <Text style={s.title}>Face Scan</Text>
          <Text style={s.subtitle}>Find your photos from this event</Text>
        </Animated.View>

        {/* ── Oval frame ───────────────────────────────────────────────── */}
        <View style={s.ovalWrap} pointerEvents="none">

          {/* Pulsing oval ring */}
          <Animated.View style={[s.ovalRingOuter, ringStyle]}>
            <View style={[s.ovalRing, faceReady && s.ovalRingReady]} />
          </Animated.View>

          {/* Orange corner brackets */}
          <View style={[s.corner, s.cTL]} />
          <View style={[s.corner, s.cTR]} />
          <View style={[s.corner, s.cBL]} />
          <View style={[s.corner, s.cBR]} />

          {/* Detection badge */}
          <Animated.View
            style={[s.detBadge, faceReady ? s.detBadgeGreen : s.detBadgeGray]}
          >
            <Text style={s.detBadgeTxt}>
              {isProcessing
                ? '⏳  Searching…'
                : faceReady
                  ? '✓  Ready to scan'
                  : '· Waiting…'}
            </Text>
          </Animated.View>

        </View>

        {/* Status */}
        <Animated.View style={s.statusWrap}>
          {isProcessing ? (
            <Animated.View entering={FadeIn} exiting={FadeOut} style={s.statusRow}>
              <ActivityIndicator color={colors.brand[400]} size="small" />
              <Text style={s.statusTxt}>{statusMsg}</Text>
            </Animated.View>
          ) : (
            <Animated.Text
              entering={FadeIn}
              key={statusMsg}
              style={[s.statusTxt, faceReady && s.statusTxtGreen]}
            >
              {statusMsg}
            </Animated.Text>
          )}
        </Animated.View>

        {/* ── Shutter ──────────────────────────────────────────────────── */}
        <Animated.View entering={FadeIn.delay(300)} style={s.shutterWrap}>

          <Text style={s.privacyLbl}>🔒  Selfie is never stored on any server</Text>

          <Pressable
            onPress={handleCapture}
            disabled={isProcessing}
            style={({ pressed }) => [
              s.shutter,
              isProcessing && s.shutterDisabled,
              pressed && !isProcessing && s.shutterPressed,
            ]}
          >
            {/* Outer ring */}
            <View style={[s.shutterRing, faceReady && !isProcessing && s.shutterRingReady]} />

            {/* Inner button */}
            <View style={s.shutterInner}>
              <LinearGradient
                colors={
                  isProcessing  ? ['#2a2a2a', '#1a1a1a'] :
                  faceReady     ? ['#f97316', '#c2410c'] :
                                  ['#3a3a3a', '#2a2a2a']
                }
                style={s.shutterGrad}
              >
                {isProcessing
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={s.shutterIcon}>{faceReady ? '🔍' : '👤'}</Text>
                }
              </LinearGradient>
            </View>
          </Pressable>

          <Text style={[s.shutterLbl, faceReady && !isProcessing && s.shutterLblReady]}>
            {isProcessing ? 'Searching photos…' : 'Find My Photos'}
          </Text>

        </Animated.View>

      </SafeAreaView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centred:   { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  ui:        { flex: 1, justifyContent: 'space-between' },

  // Header
  header: { alignItems: 'center', paddingTop: spacing.xl, gap: spacing.xs },
  badge: {
    backgroundColor: 'rgba(249,115,22,0.18)',
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'rgba(249,115,22,0.38)',
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 2,
  },
  badgeTxt: { fontSize: 10, color: colors.brand[400], fontWeight: '800', letterSpacing: 2.5 },
  title:    { fontSize: 26, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: 'rgba(255,255,255,0.42)' },

  // Oval
  ovalWrap: {
    alignSelf: 'center',
    width: OVAL_W,
    height: OVAL_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ovalRingOuter: {
    position: 'absolute',
    width: OVAL_W,
    height: OVAL_H,
  },
  ovalRing: {
    width: OVAL_W,
    height: OVAL_H,
    borderRadius: OVAL_W / 2 + 10,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.32)',
  },
  ovalRingReady: {
    borderColor: '#10b981',
    borderWidth: 3.5,
  },

  // Corners
  corner: {
    position: 'absolute',
    width: 26, height: 26,
    borderColor: colors.brand[400],
    borderWidth: 3,
  },
  cTL: { top: 6,    left: 12,  borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 6 },
  cTR: { top: 6,    right: 12, borderLeftWidth: 0,  borderBottomWidth: 0, borderTopRightRadius: 6 },
  cBL: { bottom: 6, left: 12,  borderRightWidth: 0, borderTopWidth: 0,    borderBottomLeftRadius: 6 },
  cBR: { bottom: 6, right: 12, borderLeftWidth: 0,  borderTopWidth: 0,    borderBottomRightRadius: 6 },

  // Detection badge
  detBadge: {
    position: 'absolute',
    bottom: -22,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  detBadgeGreen: { backgroundColor: 'rgba(16,185,129,0.9)' },
  detBadgeGray:  { backgroundColor: 'rgba(50,50,50,0.75)' },
  detBadgeTxt:   { color: '#fff', fontWeight: '800', fontSize: 12, letterSpacing: 0.3 },

  // Status
  statusWrap: { alignItems: 'center', paddingHorizontal: spacing.xxl },
  statusRow:  { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusTxt:  { fontSize: 14, color: 'rgba(255,255,255,0.62)', fontWeight: '600', textAlign: 'center' },
  statusTxtGreen: { color: '#34d399' },

  // Shutter
  shutterWrap:    { alignItems: 'center', paddingBottom: 44, gap: spacing.md },
  privacyLbl:     { fontSize: 11, color: 'rgba(255,255,255,0.28)', textAlign: 'center' },
  shutter:        { width: 90, height: 90, alignItems: 'center', justifyContent: 'center' },
  shutterDisabled: { opacity: 0.5 },
  shutterPressed:  { transform: [{ scale: 0.92 }] },
  shutterRing: {
    position: 'absolute',
    width: 90, height: 90, borderRadius: 45,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  shutterRingReady: { borderColor: 'rgba(249,115,22,0.65)' },
  shutterInner:  { width: 74, height: 74, borderRadius: 37, overflow: 'hidden' },
  shutterGrad:   { flex: 1, alignItems: 'center', justifyContent: 'center' },
  shutterIcon:   { fontSize: 28 },
  shutterLbl:    { fontSize: 13, color: 'rgba(255,255,255,0.38)', fontWeight: '700' },
  shutterLblReady: { color: '#fff' },

  // Permission screen
  permIcon:    { fontSize: 72, marginBottom: spacing.xxl, textAlign: 'center' },
  permTitle:   { fontSize: 24, fontWeight: '900', color: '#fff', textAlign: 'center', marginBottom: spacing.md },
  permDesc: {
    fontSize: 14, color: 'rgba(255,255,255,0.48)',
    textAlign: 'center', lineHeight: 22,
    marginBottom: spacing.xxxl,
  },
  permBtn:     { width: '100%', borderRadius: radius.xl, overflow: 'hidden' },
  permBtnGrad: { paddingVertical: 18, alignItems: 'center' },
  permBtnText: { fontSize: 16, fontWeight: '800', color: '#fff' },
});
