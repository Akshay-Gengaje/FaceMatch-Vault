import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = process.env.EXPO_PUBLIC_API_PORT ?? '3001';
const PYTHON_PORT = process.env.EXPO_PUBLIC_PYTHON_PORT ?? '8000';
const API_PATH = '/api/v1';

/** Ensure NestJS base URL always ends with /api/v1 (fixes /api/auth/... 404s). */
function normalizeApiBaseUrl(url: string): string {
  const base = url.trim().replace(/\/+$/, '');
  if (base.endsWith('/api/v1')) return base;
  if (base.endsWith('/api')) return `${base}/v1`;
  return `${base}${API_PATH}`;
}

const ENV_URL = process.env.EXPO_PUBLIC_API_URL;
const ENV_PYTHON_URL = process.env.EXPO_PUBLIC_PYTHON_API_URL;
const ENV_DEV_HOST = process.env.EXPO_PUBLIC_DEV_HOST;

/** Parse hostname from Expo debugger host or hostUri (e.g. "192.168.1.40:8081"). */
function hostFromUri(uri: string): string | null {
  const trimmed = uri.trim();
  if (!trimmed) return null;
  try {
    const withScheme = trimmed.includes('://') ? trimmed : `http://${trimmed}`;
    return new URL(withScheme).hostname || null;
  } catch {
    const host = trimmed.split(':')[0];
    return host || null;
  }
}

/**
 * Dev machine LAN IP from Expo Metro (Expo Go / dev client).
 * Falls back to EXPO_PUBLIC_DEV_HOST when set.
 */
function getDevLanHost(): string | null {
  if (ENV_DEV_HOST) return ENV_DEV_HOST;

  const sources: string[] = [
    Constants.expoGoConfig?.debuggerHost as string | undefined,
    Constants.expoConfig?.hostUri as string | undefined,
    (Constants.manifest2 as { extra?: { expoGo?: { debuggerHost?: string } } } | null)
      ?.extra?.expoGo?.debuggerHost,
    (Constants.manifest as { debuggerHost?: string } | null)?.debuggerHost,
  ].filter((s): s is string => Boolean(s));

  for (const src of sources) {
    const host = hostFromUri(src);
    if (host) return host;
  }

  return null;
}

function resolveApiUrl(): string {
  if (ENV_URL) return normalizeApiBaseUrl(ENV_URL);

  const host = getDevLanHost();
  if (host) return normalizeApiBaseUrl(`http://${host}:${API_PORT}`);

  if (Platform.OS === 'android') return normalizeApiBaseUrl(`http://10.0.2.2:${API_PORT}`);
  return normalizeApiBaseUrl(`http://localhost:${API_PORT}`);
}

function resolvePythonApiUrl(): string {
  if (ENV_PYTHON_URL) return ENV_PYTHON_URL;

  const host = getDevLanHost();
  if (host) return `http://${host}:${PYTHON_PORT}`;

  if (Platform.OS === 'android') return `http://10.0.2.2:${PYTHON_PORT}`;
  return `http://localhost:${PYTHON_PORT}`;
}

export const API_URL = resolveApiUrl();
export const PYTHON_API_URL = resolvePythonApiUrl();

if (__DEV__) {
  console.log('[FaceVault] API_URL:', API_URL);
  console.log('[FaceVault] PYTHON_API_URL:', PYTHON_API_URL);
}
