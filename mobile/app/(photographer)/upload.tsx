import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import {
  getProcessingStatus,
  uploadPhotos,
  type ProcessingJob,
  type ProcessingJobStatus,
} from '../../src/lib/faceApi';
import { colors, radius, spacing } from '../../src/theme';

const STATUS_COLOR: Record<ProcessingJobStatus, string> = {
  queued: colors.amber[500],
  processing: colors.amber[500],
  completed: colors.emerald[500],
  failed: colors.red[500],
};

const POLL_MS = 2000;

export default function PhotographerUpload() {
  const [picked, setPicked] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [job, setJob] = useState<ProcessingJob | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const pollStatus = useCallback(async (jobId: string) => {
    try {
      const { job: j } = await getProcessingStatus(jobId);
      if (j) {
        setJob(j);
        if (j.status === 'completed' || j.status === 'failed') {
          stopPolling();
        }
      }
    } catch {
      /* ignore transient network errors while polling */
    }
  }, [stopPolling]);

  const startPolling = useCallback((jobId: string) => {
    stopPolling();
    pollStatus(jobId);
    pollRef.current = setInterval(() => pollStatus(jobId), POLL_MS);
  }, [pollStatus, stopPolling]);

  useEffect(() => () => stopPolling(), [stopPolling]);

  const pickPhotos = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to upload event photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.9,
    });
    if (!result.canceled && result.assets.length) {
      setPicked(result.assets.map((a) => a.uri));
    }
  };

  const handleUpload = async () => {
    if (!picked.length) {
      Alert.alert('No photos', 'Select at least one photo to upload.');
      return;
    }
    setUploading(true);
    setJob(null);
    try {
      const res = await uploadPhotos(picked, true);
      setPicked([]);
      if (res.processing) {
        setJob(res.processing);
        if (res.processing.status === 'queued' || res.processing.status === 'processing') {
          startPolling(res.processing.id);
        }
      } else if (res.processing_error) {
        Alert.alert('Processing busy', res.processing_error);
      } else {
        Alert.alert('Uploaded', `${res.uploaded} photo(s) saved. Start processing manually if needed.`);
      }
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message || 'Could not reach the Python backend.');
    } finally {
      setUploading(false);
    }
  };

  const pct = job?.progress_percent ?? 0;
  const statusColor = job ? STATUS_COLOR[job.status] : colors.ink[500];

  return (
    <View style={s.container}>
      <SafeAreaView edges={['top']} style={s.safe}>
        <Animated.View entering={FadeInDown.duration(400)}>
          <Text style={s.title}>Upload Photos</Text>
          <Text style={s.sub}>
            Photos are saved to the server images folder, then indexed with AI face recognition.
          </Text>
        </Animated.View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={s.scroll}>
        <Pressable style={s.pickBtn} onPress={pickPhotos} disabled={uploading}>
          <Text style={s.pickIcon}>📁</Text>
          <Text style={s.pickLabel}>
            {picked.length ? `${picked.length} photo(s) selected` : 'Choose from gallery'}
          </Text>
          <Text style={s.pickHint}>JPEG, PNG, WebP supported</Text>
        </Pressable>

        {picked.length > 0 && (
          <View style={s.previewRow}>
            {picked.slice(0, 4).map((uri) => (
              <Image key={uri} source={{ uri }} style={s.thumb} resizeMode="cover" />
            ))}
            {picked.length > 4 && (
              <View style={s.moreThumb}>
                <Text style={s.moreText}>+{picked.length - 4}</Text>
              </View>
            )}
          </View>
        )}

        <Pressable
          style={[s.uploadBtn, (!picked.length || uploading) && s.uploadDisabled]}
          onPress={handleUpload}
          disabled={!picked.length || uploading}
        >
          <LinearGradient
            colors={['#3b82f6', '#2563eb']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={s.uploadGrad}
          >
            {uploading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.uploadText}>Upload & Process</Text>
            )}
          </LinearGradient>
        </Pressable>

        {job && (
          <Animated.View entering={FadeInDown.duration(350)} style={s.statusCard}>
            <View style={s.statusHeader}>
              <Text style={s.statusTitle}>Processing status</Text>
              <View style={[s.statusPill, { backgroundColor: statusColor + '25', borderColor: statusColor + '50' }]}>
                <Text style={[s.statusPillText, { color: statusColor }]}>{job.status}</Text>
              </View>
            </View>

            <Text style={s.statusMsg}>{job.message}</Text>

            {(job.status === 'processing' || job.status === 'queued') && (
              <>
                <View style={s.progressBg}>
                  <View style={[s.progressFill, { width: `${pct}%`, backgroundColor: statusColor }]} />
                </View>
                <Text style={s.progressLbl}>
                  {job.processed} / {job.total || '…'} images
                  {job.current_file ? ` · ${job.current_file}` : ''}
                </Text>
              </>
            )}

            {job.status === 'completed' && (
              <View style={s.statsRow}>
                <Stat label="Faces" value={String(job.faces_detected)} />
                <Stat label="People" value={String(job.persons_found)} />
                <Stat label="Skipped" value={String(job.images_skipped)} />
              </View>
            )}

            {job.status === 'failed' && job.error && (
              <Text style={s.errorText}>{job.error}</Text>
            )}
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statVal}>{value}</Text>
      <Text style={s.statLbl}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  safe: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  title: { fontSize: 26, fontWeight: '800', color: '#fff' },
  sub: { fontSize: 13, color: 'rgba(255,255,255,0.45)', marginTop: 6, lineHeight: 18 },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 40 },
  pickBtn: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderStyle: 'dashed',
    padding: spacing.xxl,
    alignItems: 'center',
  },
  pickIcon: { fontSize: 40, marginBottom: spacing.sm },
  pickLabel: { fontSize: 16, fontWeight: '700', color: '#fff' },
  pickHint: { fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 4 },
  previewRow: { flexDirection: 'row', gap: spacing.sm },
  thumb: { width: 72, height: 72, borderRadius: radius.md },
  moreThumb: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { color: '#fff', fontWeight: '700' },
  uploadBtn: { borderRadius: radius.xl, overflow: 'hidden' },
  uploadDisabled: { opacity: 0.5 },
  uploadGrad: { paddingVertical: 16, alignItems: 'center' },
  uploadText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  statusCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: spacing.lg,
    gap: spacing.md,
  },
  statusHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1 },
  statusPillText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  statusMsg: { fontSize: 13, color: 'rgba(255,255,255,0.55)', lineHeight: 18 },
  progressBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  progressLbl: { fontSize: 11, color: 'rgba(255,255,255,0.4)' },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
  },
  statVal: { fontSize: 18, fontWeight: '800', color: '#fff' },
  statLbl: { fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  errorText: { fontSize: 12, color: colors.red[500] },
});
