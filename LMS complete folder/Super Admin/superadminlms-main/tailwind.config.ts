import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '480px', md: '768px', lg: '1200px', xl: '1400px' },
    extend: {
      colors: {
        navy: { DEFAULT: token('navy'), deep: token('navy-deep'), start: token('navy-start') },
        primary: { DEFAULT: token('primary'), hover: token('primary-hover') },
        ink: token('ink'),
        muted: token('muted'),
        bg: token('bg'),
        line: token('line'),
        control: token('control'),
        track: token('track'),
        subtle: token('subtle'),
        surface: token('surface'),
        success: { DEFAULT: token('success'), soft: token('success-soft') },
        warning: { DEFAULT: token('warning'), soft: token('warning-soft') },
        error: { DEFAULT: token('error'), soft: token('error-soft') },
        info: { DEFAULT: token('info'), soft: token('info-soft') },
        accent: token('accent'),
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        heading: ['"Lexend Variable"', 'Lexend', '"Inter Variable"', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: { control: '10px', card: '14px' },
      maxWidth: { content: '1320px' },
      boxShadow: { pop: '0 12px 32px rgb(13 27 62 / 0.16)' },
      transitionDuration: { hover: '150ms', page: '200ms', sidebar: '250ms' },
    },
  },
  plugins: [animate],
} satisfies Config;
