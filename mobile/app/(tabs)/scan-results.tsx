/**
 * FaceVault — Face Search Results Screen
 *
 * Displays matched photos for the scanned guest.
 * Uses ultra-fast thumbnails for the grid and compressed images for the lightbox.
 * Lightbox uses react-native-image-viewing for native pinch-to-zoom, swiping, and rotation.
 */
import React, { useMemo, useState, useEffect } from 'react';
import {
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  ZoomIn,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import ImageViewing from 'react-native-image-viewing'; // <-- Third party viewer
import * as ScreenOrientation from 'expo-screen-orientation'; // <-- For auto-rotation

import { colors, radius, spacing } from '../../src/theme';
import { FaceSearchResult, photoUrl } from '../../src/lib/faceApi';

const { width: SCREEN_W } = Dimensions.get('window');
const PHOTO_SIZE = (SCREEN_W - spacing.xxl * 2 - spacing.md * 2) / 3;

// Helper to convert standard image URL to the fast endpoint URLs
const getThumbUrl = (fn: string) => photoUrl(fn).replace('/images/', '/thumbnails/');
const getCompUrl = (fn: string) => photoUrl(fn).replace('/images/', '/compressed/');

// ─────────────────────────────────────────────────────────────────────────────
export default function ScanResultsScreen() {
  const { result: resultStr } = useLocalSearchParams<{ result: string }>();
  const insets = useSafeAreaInsets(); // Used to prevent top bar from hitting the notch
  
  const result = useMemo<FaceSearchResult | null>(() => {
    try { return JSON.parse(resultStr || ''); }
    catch { return null; }
  }, [resultStr]);

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // ── Orientation Logic ───────────────────────────────────────────────────────
  // Unlock device rotation ONLY when the lightbox is open
  useEffect(() => {
    if (lightboxIdx !== null) {
      ScreenOrientation.unlockAsync().catch(() => {});
    } else {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    }

    // Cleanup: Ensure we lock back to portrait when leaving the screen entirely
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, [lightboxIdx]);

  // Flatten all photos into a single array
  const allPhotos = useMemo(() => {
    if (!result?.matched) return [];
    return result.persons.flatMap((person) =>
      person.photos.map((fn) => ({
        filename: fn,
        thumbUri: getThumbUrl(fn),
        compUri: getCompUrl(fn),
      }))
    );
  }, [result]);

  // Map images for the ImageViewing library
  const viewerImages = useMemo(() => {
    return allPhotos.map(p => ({ uri: p.compUri }));
  }, [allPhotos]);

  if (!result) {
    return (
      <View style={s.container}>
        <SafeAreaView style={s.centred}>
          <Text style={s.emptyTitle}>No results found</Text>
          <Pressable style={s.backBtn} onPress={() => router.back()}>
            <Text style={s.backBtnText}>← Scan Again</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    );
  }

  // ── No Match ────────────────────────────────────────────────────────────────
  if (!result.matched) {
    return (
      <View style={s.container}>
        <SafeAreaView edges={['top']} style={{ flex: 1 }}>
          {/* Header */}
          <Animated.View entering={FadeInDown.duration(400)} style={s.header}>
            <Pressable onPress={() => router.back()} style={s.backChip}>
              <Text style={s.backChipText}>← Back</Text>
            </Pressable>
          </Animated.View>

          <Animated.View entering={ZoomIn.duration(500)} style={s.noMatchContainer}>
            <Text style={s.noMatchIcon}>😕</Text>
            <Text style={s.noMatchTitle}>No Photos Found</Text>
            <Text style={s.noMatchDesc}>{result.message}</Text>
            <Text style={s.searchMs}>{result.searchMs}ms search time</Text>

            <Pressable style={s.retryBtn} onPress={() => router.back()}>
              <LinearGradient colors={['#f97316', '#ea580c']} style={s.retryBtnGrad}>
                <Text style={s.retryBtnText}>Try Again</Text>
              </LinearGradient>
            </Pressable>
          </Animated.View>
        </SafeAreaView>
      </View>
    );
  }

  // ── Match ────────────────────────────────────────────────────────────────────
  const topPerson   = result.persons[0];
  const confidence  = topPerson ? Math.round(topPerson.similarity * 100) : 0;

  return (
    <View style={s.container}>
      
      {/* ── Native Lightbox Viewer ── */}
      <ImageViewing
        images={viewerImages}
        imageIndex={lightboxIdx ?? 0}
        visible={lightboxIdx !== null}
        onRequestClose={() => setLightboxIdx(null)}
        swipeToCloseEnabled={true}
        doubleTapToZoomEnabled={true}
        HeaderComponent={({ imageIndex }) => (
          // Use safe area insets to push the bar down perfectly
          <View style={[s.lightboxTopBar, { top: Math.max(insets.top, spacing.md) }]}>
            <View style={s.counterBadge}>
              <Text style={s.counterText}>
                {imageIndex + 1} / {viewerImages.length}
              </Text>
            </View>
            <Pressable style={s.closeBadge} onPress={() => setLightboxIdx(null)}>
              <Text style={s.closeBadgeText}>✕</Text>
            </Pressable>
          </View>
        )}
      />

      {/* ── Main View ── */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <SafeAreaView edges={['top']}>
          {/* Header */}
          <Animated.View entering={FadeInDown.duration(400)} style={s.header}>
            <Pressable onPress={() => router.back()} style={s.backChip}>
              <Text style={s.backChipText}>← Scan Again</Text>
            </Pressable>
          </Animated.View>

          {/* Success banner */}
          <Animated.View entering={FadeInDown.delay(100).duration(500)} style={s.bannerWrap}>
            <LinearGradient colors={['rgba(16,185,129,0.15)', 'transparent']} style={s.banner}>
              <View style={s.bannerIcon}><Text style={{ fontSize: 36 }}>🎉</Text></View>
              <Text style={s.bannerTitle}>
                Found {result.totalPhotos} photo{result.totalPhotos !== 1 ? 's' : ''}!
              </Text>
              <Text style={s.bannerSub}>{result.message}</Text>

              {/* Stats row */}
              <View style={s.statsRow}>
                <View style={s.statBubble}>
                  <Text style={s.statValue}>{confidence}%</Text>
                  <Text style={s.statLabel}>Match</Text>
                </View>
                <View style={s.statBubble}>
                  <Text style={s.statValue}>{result.totalPhotos}</Text>
                  <Text style={s.statLabel}>Photos</Text>
                </View>
                <View style={s.statBubble}>
                  <Text style={s.statValue}>{result.searchMs}ms</Text>
                  <Text style={s.statLabel}>Search</Text>
                </View>
              </View>
            </LinearGradient>
          </Animated.View>

          {/* Persons with photos */}
          {result.persons.map((person, pIdx) => (
            <Animated.View
              key={person.personId}
              entering={FadeInUp.delay(200 + pIdx * 80).duration(400)}
              style={s.personSection}
            >
              <View style={s.personHeader}>
                <View style={s.personDot} />
                <Text style={s.personTitle}>
                  {result.persons.length > 1
                    ? `Match ${pIdx + 1} · ${Math.round(person.similarity * 100)}% similar`
                    : `Your Photos · ${Math.round(person.similarity * 100)}% match`}
                </Text>
                <Text style={s.personCount}>{person.photoCount} photo{person.photoCount !== 1 ? 's' : ''}</Text>
              </View>

              {/* Photo grid */}
              <View style={s.photoGrid}>
                {person.photos.map((fn, idx) => {
                  const thumbUri = getThumbUrl(fn);
                  const globalIdx = allPhotos.findIndex(p => p.filename === fn);

                  return (
                    <Animated.View
                      key={fn}
                      entering={ZoomIn.delay(300 + idx * 40).duration(300)}
                    >
                      <Pressable
                        onPress={() => setLightboxIdx(globalIdx)}
                        style={({ pressed }) => [s.photoThumb, pressed && { opacity: 0.75 }]}
                      >
                        <Image
                          source={{ uri: thumbUri }}
                          style={s.photoImg}
                          resizeMode="cover"
                        />
                        <LinearGradient
                          colors={['transparent', 'rgba(0,0,0,0.35)']}
                          style={StyleSheet.absoluteFill}
                          pointerEvents="none"
                        />
                      </Pressable>
                    </Animated.View>
                  );
                })}
              </View>
            </Animated.View>
          ))}

          {/* Privacy footer */}
          <Animated.View entering={FadeIn.delay(800)} style={s.privacyFooter}>
            <Text style={s.privacyText}>
              🔒 Your selfie was not stored. Only this match result was returned.
            </Text>
          </Animated.View>

          <View style={{ height: spacing.xxxl }} />
        </SafeAreaView>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  centred:   { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },

  header:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xxl, paddingTop: spacing.lg },
  backChip: {
    paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  backChipText: { fontSize: 14, color: '#fff', fontWeight: '600' },

  // Success banner
  bannerWrap: { paddingHorizontal: spacing.xxl, marginTop: spacing.md },
  banner: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.25)',
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  bannerIcon:  { marginBottom: spacing.xs },
  bannerTitle: { fontSize: 24, fontWeight: '800', color: '#fff', textAlign: 'center' },
  bannerSub:   { fontSize: 14, color: 'rgba(255,255,255,0.5)', textAlign: 'center' },

  statsRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  statBubble: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: 'center',
  },
  statValue: { fontSize: 18, fontWeight: '800', color: '#fff' },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.4)', fontWeight: '600', marginTop: 2 },

  // Person sections
  personSection: { marginTop: spacing.xxl, paddingHorizontal: spacing.xxl },
  personHeader:  { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md, gap: spacing.sm },
  personDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: colors.brand[500],
  },
  personTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#fff' },
  personCount: { fontSize: 12, color: 'rgba(255,255,255,0.4)' },

  // Photo grid
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  photoThumb: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
  },
  photoImg: { width: '100%', height: '100%' },

  // ── Lightbox Styles ──
  lightboxTopBar: {
    position: 'absolute',
    left: 0, 
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    zIndex: 100, // keep above images
  },
  counterBadge: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  counterText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  closeBadge: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 36, height: 36,
    borderRadius: 18,
    alignItems: 'center', 
    justifyContent: 'center',
  },
  closeBadgeText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  // No match
  noMatchContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.lg },
  noMatchIcon:  { fontSize: 72 },
  noMatchTitle: { fontSize: 24, fontWeight: '800', color: '#fff', textAlign: 'center' },
  noMatchDesc:  { fontSize: 14, color: 'rgba(255,255,255,0.5)', textAlign: 'center', lineHeight: 22 },
  searchMs:     { fontSize: 12, color: 'rgba(255,255,255,0.25)' },
  retryBtn:     { width: '100%', borderRadius: radius.xl, overflow: 'hidden' },
  retryBtnGrad: { paddingVertical: 18, alignItems: 'center' },
  retryBtnText: { fontSize: 16, fontWeight: '800', color: '#fff' },

  // Misc
  emptyTitle: { fontSize: 18, color: '#fff', marginBottom: spacing.xxl },
  backBtn:    {
    paddingVertical: spacing.lg, paddingHorizontal: spacing.xxl,
    backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radius.xl,
  },
  backBtnText:    { color: '#fff', fontWeight: '700' },
  privacyFooter:  { paddingHorizontal: spacing.xxl, marginTop: spacing.xl, alignItems: 'center' },
  privacyText:    { fontSize: 11, color: 'rgba(255,255,255,0.25)', textAlign: 'center' },
});