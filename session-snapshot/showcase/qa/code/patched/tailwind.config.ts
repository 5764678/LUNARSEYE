import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--c-bg)',
        surface: 'var(--c-surface)',
        'surface-2': 'var(--c-surface-2)',
        pop: 'var(--c-pop)',
        pill: 'var(--c-pill)',
        glass: 'var(--c-glass)',
        fg: 'var(--c-fg)',
        'fg-2': 'var(--c-fg-2)',
        hairline: 'var(--c-hairline)',
        cobalt: 'var(--c-cobalt)',
        amber: 'var(--c-amber)',
        link: 'var(--c-link)',
        'amber-text': 'var(--c-amber-text)',
        live: 'var(--c-live)',
        partial: 'var(--c-partial)',
        idle: 'var(--c-idle)',
      },
      borderColor: { DEFAULT: 'var(--c-hairline)' },
      fontFamily: { sans: 'var(--font-sans)', mono: 'var(--font-mono)' },
      boxShadow: { card: 'var(--shadow-card)', pop: 'var(--shadow-pop)', pill: 'var(--shadow-pill)' },
      letterSpacing: { display: '-0.035em' },
      transitionTimingFunction: { apple: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    },
  },
  plugins: [],
} satisfies Config
