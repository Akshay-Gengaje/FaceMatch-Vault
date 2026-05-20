import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { API_URL } from './config';
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './tokens';

// ─── Base instance ────────────────────────────────────────────────────────────
export const api = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── JWT injection ────────────────────────────────────────────────────────────
api.interceptors.request.use(async (config) => {
  const token = await getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ─── Auto-refresh on 401 ──────────────────────────────────────────────────────
let isRefreshing = false;
let failedQueue: { resolve: (t: string) => void; reject: (e: unknown) => void }[] = [];

const processQueue = (err: unknown, token: string | null = null) => {
  failedQueue.forEach((p) => (err ? p.reject(err) : p.resolve(token!)));
  failedQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as AxiosRequestConfig & { _retry?: boolean };
    if (error.response?.status === 401 && original && !original._retry) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          if (original.headers) original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }
      original._retry = true;
      isRefreshing = true;
      const refreshToken = await getRefreshToken();
      if (!refreshToken) { await clearTokens(); isRefreshing = false; return Promise.reject(error); }
      try {
        const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
        await setTokens(data.accessToken, data.refreshToken);
        processQueue(null, data.accessToken);
        if (original.headers) original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch (err) {
        processQueue(err, null);
        await clearTokens();
        return Promise.reject(err);
      } finally { isRefreshing = false; }
    }
    return Promise.reject(error);
  },
);

// ─── Auth endpoints ───────────────────────────────────────────────────────────
export const authApi = {
  sendOtp:            (phone: string)                        => api.post<{ message: string }>('/auth/otp/send', { phone }),
  verifyOtp:          (phone: string, code: string)          => api.post<AuthResponse>('/auth/otp/verify', { phone, code }),
  companyLogin:       (email: string, password: string)      => api.post<AuthResponse>('/auth/company/login', { email, password }),
  photographerLogin:    (phone: string, password: string) =>
    api.post<AuthResponse>('/auth/photographer/login', { phone, password }),
  photographerRegister: (data: PhotographerRegisterData) =>
    api.post<AuthResponse>('/auth/photographer/register', data),
  refresh:            (refreshToken: string)                 => api.post<AuthResponse>('/auth/refresh', { refreshToken }),
  logout:             (refreshToken: string)                 => api.post('/auth/logout', { refreshToken }),
};

// ─── Users endpoints ──────────────────────────────────────────────────────────
export const usersApi = {
  getMe:              ()                                     => api.get<User>('/users/me'),
  getAll:             (role?: string)                        => api.get<User[]>('/users', { params: { role } }),
  getById:            (id: string)                           => api.get<User>(`/users/${id}`),
  createPhotographer: (data: CreatePhotographerData)         => api.post<User>('/users/photographers', data),
  toggleActive:       (id: string)                          => api.patch(`/users/${id}/toggle-active`),
  deletePhotographer: (id: string)                          => api.delete(`/users/${id}`),
  resetPassword:      (id: string, password: string)        => api.patch(`/users/${id}/reset-password`, { password }),
};

// ─── Events endpoints ─────────────────────────────────────────────────────────
export const eventsApi = {
  create:           (data: { name: string; description?: string }) => api.post<Event>('/events', data),
  getAll:           ()                                             => api.get<Event[]>('/events'),
  getById:          (id: string)                                   => api.get<Event>(`/events/${id}`),
  getByShareToken:  (token: string)                                => api.get(`/events/share/${token}`),
};

// ─── Types ────────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email?: string;
  phone?: string;
  name?: string;
  avatar?: string;
  role: 'company' | 'photographer' | 'guest';
  isActive: boolean;
  createdAt?: string;
  _count?: { events?: number };
}

export interface AuthResponse {
  accessToken:  string;
  refreshToken: string;
  user: User;
  /** True when a new photographer account was created on this request. */
  created?: boolean;
}

export interface Event {
  id: string;
  name: string;
  description?: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  shareToken: string;
  totalImages: number;
  processedImages: number;
  createdAt: string;
  _count?: { images: number };
}

export interface CreatePhotographerData {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

export interface PhotographerRegisterData {
  phone: string;
  name: string;
  password: string;
  email?: string;
}

export function getApiError(err: unknown, fallback = 'Something went wrong'): string {
  const e = err as { response?: { data?: { message?: string | string[] } } };
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg)) return msg[0];
  return msg || fallback;
}
