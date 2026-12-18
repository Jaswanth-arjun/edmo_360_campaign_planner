/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F5F4EF',
        surface: '#FFFFFF',
        subtle: '#EFEDE6',
        line: {
          DEFAULT: '#E3E0D7',
          strong: '#CFCBBF',
        },
        ink: {
          950: '#16150F',
          900: '#1F1E18',
          800: '#2E2C24',
          700: '#45423A',
          600: '#5E5A50',
          500: '#777267',
          400: '#9C978B',
          300: '#BDB8AC',
          200: '#D9D5CB',
          100: '#ECEAE3',
        },
        brand: {
          50: '#EEF5F1',
          100: '#D6E8DE',
          200: '#AFD1BF',
          300: '#81B39B',
          400: '#559478',
          500: '#35775D',
          600: '#245F49',
          700: '#1C4C3B',
          800: '#173D30',
          900: '#123128',
          950: '#0A1E18',
        },
        copper: {
          50: '#FBF3EC',
          100: '#F5E3D2',
          500: '#B86A34',
          600: '#9C5527',
          700: '#7C431F',
        },
        signal: {
          red: '#B42318',
          redSoft: '#FDECEA',
          amber: '#9A5B0B',
          amberSoft: '#FDF3E1',
          green: '#1E7A4B',
          greenSoft: '#E7F4EC',
          blue: '#1D4E89',
          blueSoft: '#E8F0F9',
        },
      },
      fontFamily: {
        sans: [
          '"Instrument Sans Variable"',
          'Instrument Sans',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'sans-serif',
        ],
        display: ['"Newsreader Variable"', 'Newsreader', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(22, 21, 15, 0.04), 0 1px 1px rgba(22, 21, 15, 0.02)',
        raised: '0 2px 4px rgba(22, 21, 15, 0.04), 0 6px 16px -6px rgba(22, 21, 15, 0.10)',
        overlay: '0 12px 32px -8px rgba(22, 21, 15, 0.22), 0 4px 10px -4px rgba(22, 21, 15, 0.10)',
      },
      transitionTimingFunction: {
        'out-quint': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.98)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'slide-in-right': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 160ms ease-out both',
        'fade-up': 'fade-up 220ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'scale-in': 'scale-in 160ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-in-right': 'slide-in-right 220ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
