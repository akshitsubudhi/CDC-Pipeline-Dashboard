import type { Config } from 'tailwindcss';

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Harmonious color palette for premium dark-mode feel
        primary: {
          50: '#f0f5ff',
          100: '#d9e8ff',
          200: '#bbd7ff',
          300: '#8cbeff',
          400: '#539cff',
          500: '#2c75fc', // Electric Blue
          600: '#1a56e8',
          700: '#1340c9',
          800: '#1435a3',
          900: '#163080',
        },
        slate: {
          950: '#0b0f19', // Deep space background
        }
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'glass-glow': '0 8px 32px 0 rgba(44, 117, 252, 0.15)',
      }
    },
  },
  plugins: [],
} satisfies Config;
