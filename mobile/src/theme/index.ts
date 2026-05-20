// ─── Color Palette ────────────────────────────────────────────────────────────
export const colors = {
  // Brand — vibrant orange
  brand: {
    50: '#fff7ed',
    100: '#ffedd5',
    200: '#fed7aa',
    300: '#fdba74',
    400: '#fb923c',
    500: '#f97316',
    600: '#ea580c',
    700: '#c2410c',
    800: '#9a3412',
  },

  // Dark surfaces (for dark theme)
  dark: {
    0:   '#0a0a0a',
    50:  '#111111',
    100: '#1a1a1a',
    150: '#222222',
    200: '#2a2a2a',
    300: '#333333',
    400: '#444444',
    500: '#555555',
  },

  // Light surfaces
  surface: {
    0:   '#ffffff',
    50:  '#fafafa',
    100: '#f5f5f5',
    200: '#e5e5e5',
    300: '#d4d4d4',
  },

  // Text
  ink: {
    900: '#0a0a0a',
    800: '#111111',
    700: '#1a1a1a',
    600: '#404040',
    500: '#737373',
    400: '#a3a3a3',
    300: '#d4d4d4',
    200: '#e5e5e5',
  },

  // Semantic
  emerald: { 50: '#ecfdf5', 400: '#34d399', 500: '#10b981', 600: '#059669' },
  red:     { 50: '#fef2f2', 400: '#f87171', 500: '#ef4444', 600: '#dc2626' },
  amber:   { 50: '#fffbeb', 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706' },
  blue:    { 50: '#eff6ff', 400: '#60a5fa', 500: '#3b82f6', 600: '#2563eb' },
};

// ─── Spacing ──────────────────────────────────────────────────────────────────
export const spacing = {
  xs:   4,
  sm:   8,
  md:  12,
  lg:  16,
  xl:  20,
  xxl: 24,
  xxxl:32,
  xxxxl:48,
};

// ─── Border radius ────────────────────────────────────────────────────────────
export const radius = {
  sm:   8,
  md:  12,
  lg:  16,
  xl:  20,
  xxl: 24,
  xxxl:32,
  full: 9999,
};

// ─── Shadows ──────────────────────────────────────────────────────────────────
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
  },
  lg: {
    shadowColor: '#f97316',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 12,
  },
};

// ─── Typography ───────────────────────────────────────────────────────────────
export const typography = {
  displayLg:  { fontSize: 48, fontWeight: '800' as const, letterSpacing: -2 },
  displayMd:  { fontSize: 36, fontWeight: '800' as const, letterSpacing: -1 },
  displaySm:  { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.5 },
  titleLg:    { fontSize: 22, fontWeight: '700' as const },
  titleMd:    { fontSize: 18, fontWeight: '700' as const },
  titleSm:    { fontSize: 15, fontWeight: '600' as const },
  body:       { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  bodySmall:  { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  label:      { fontSize: 12, fontWeight: '600' as const, letterSpacing: 0.5 },
  caption:    { fontSize: 11, fontWeight: '400' as const },
};
