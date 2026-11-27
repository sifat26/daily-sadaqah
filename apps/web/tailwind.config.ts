import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './features/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#176B45',
        darkGreen: '#104B34',
        gold: '#C9A44C',
        goldLight: '#E8CA7C',
        surfaceBg: '#F8FAF7',
        textMain: '#1F2937',
        textMuted: '#6B7280',
        bkash: '#E2136E',
        nagad: '#F7941D',
      },
      fontFamily: {
        sans: ['Hind Siliguri', 'Noto Sans Bengali', 'sans-serif'],
      },
      // `shadow-xs` / `shadow-2xs` are used across the pages for the soft card
      // lift. They do not exist in Tailwind 3, so without these tokens the
      // cards silently rendered flat.
      boxShadow: {
        '2xs': '0 1px 1px rgba(16, 75, 52, 0.04)',
        xs: '0 1px 2px rgba(16, 75, 52, 0.06), 0 1px 1px rgba(16, 75, 52, 0.04)',
        card: '0 4px 16px -6px rgba(16, 75, 52, 0.14)',
        raised: '0 12px 32px -12px rgba(16, 75, 52, 0.22)',
      },
      // `scale-102` is used by the hero image hover; the default scale scale
      // jumps from 100 to 105, which is too jumpy for a photo.
      scale: {
        102: '1.02',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        fadeIn: 'fadeIn 180ms ease-out both',
        slideDown: 'slideDown 180ms ease-out both',
      },
    },
  },
  plugins: [],
};

export default config;
