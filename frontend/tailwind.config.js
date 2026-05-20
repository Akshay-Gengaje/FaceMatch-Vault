/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans:    ['var(--font-geist)', 'system-ui', 'sans-serif'],
        display: ['var(--font-fraunces)', 'Georgia', 'serif'],
      },
      colors: {
        brand: {
          50:  '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
        },
        surface: {
          0:   '#ffffff',
          50:  '#fafafa',
          100: '#f5f5f5',
          200: '#e5e5e5',
          300: '#d4d4d4',
        },
        ink: {
          900: '#111111',
          700: '#404040',
          500: '#737373',
          400: '#a3a3a3',
          300: '#d4d4d4',
          200: '#e5e5e5',
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        'card':    '0 1px 4px 0 rgba(0,0,0,0.05), 0 4px 16px 0 rgba(0,0,0,0.05)',
        'card-lg': '0 4px 12px 0 rgba(0,0,0,0.08), 0 16px 40px 0 rgba(0,0,0,0.08)',
        'card-xl': '0 8px 24px 0 rgba(0,0,0,0.10), 0 32px 64px 0 rgba(0,0,0,0.10)',
      },
      animation: {
        'fade-in':    'fadeIn 0.4s ease both',
        'slide-up':   'slideUp 0.4s ease both',
        'slide-down': 'slideDown 0.3s ease both',
        'scale-in':   'scaleIn 0.25s ease both',
        'pulse-ring': 'pulseRing 1.6s ease-in-out infinite',
      },
      keyframes: {
        fadeIn:    { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp:   {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          from: { opacity: '0', transform: 'translateY(-8px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          from: { opacity: '0', transform: 'scale(0.95)' },
          to:   { opacity: '1', transform: 'scale(1)' },
        },
        pulseRing: {
          '0%':   { transform: 'scale(0.97)', boxShadow: '0 0 0 0 rgba(249,115,22,0.5)' },
          '70%':  { transform: 'scale(1)',    boxShadow: '0 0 0 14px rgba(249,115,22,0)' },
          '100%': { transform: 'scale(0.97)', boxShadow: '0 0 0 0 rgba(249,115,22,0)' },
        },
      },
    },
  },
  plugins: [],
};
