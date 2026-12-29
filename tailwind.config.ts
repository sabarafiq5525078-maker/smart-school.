import type { Config } from 'tailwindcss';

// Har rang CSS variable se aata hai (app/globals.css mein :root = Light, .dark = Dark).
// Purane token naam (navy, royal, soft, lilac, charcoal, cream, mint, slate) isliye wahi rakhe gaye ke
// har existing page khud ba khud nayi Dark Green / Dark Blue theme aur Dark mode le le – kisi page ka logic nahi chhera gaya.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // accent borders: green theme mein #166534, Dark Blue mein pehle jaisa
      borderColor: { gold: v('line') },
      colors: {
        navy: { DEFAULT: v('navy'), 900: v('navy-900') },
        royal: v('royal'),
        soft: v('soft'),
        gold: { DEFAULT: v('gold'), soft: v('champagne'), deep: v('gold-deep') },
        surface: v('surface'),
        lilac: v('lilac'),
        charcoal: v('charcoal'),
        ivory: v('ivory'),
        cream: { DEFAULT: v('cream'), 50: v('cream-50') },
        mint: { DEFAULT: v('mint'), 100: v('mint-100'), 200: v('mint-200'), 300: v('mint-300') },
        slate: {
          50: v('slate-50'), 100: v('slate-100'), 200: v('slate-200'), 300: v('slate-300'), 400: v('slate-400'),
          500: v('slate-500'), 600: v('slate-600'), 700: v('slate-700'), 800: v('slate-800'), 900: v('slate-900'),
        },
      },
      fontFamily: {
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif'],
      },
      boxShadow: {
        glow: '0 24px 60px -18px rgb(var(--glow) / .55)',
        lift: '0 12px 40px -14px rgb(var(--shadow) / .55)',
        gold: '0 18px 44px -14px rgb(var(--accent) / .5)',
      },
    },
  },
  plugins: [],
};
export default config;
