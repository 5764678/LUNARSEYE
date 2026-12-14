import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // hover styles only where a pointer can really hover, so a tap on a phone never leaves a link stuck in its hover state
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        bg: 'var(--c-bg)',
        surface: 'var(--c-surface)',
        'surface-2': 'var(--c-surface-2)',
        pop: 'var(--c-pop)',
        pill: 'var(--c-pill)',
        fg: 'var(--c-fg)',
        'fg-2': 'var(--c-fg-2)',
        nav: 'var(--c-nav)',
        hairline: 'var(--c-hairline)',
        link: 'var(--c-link)',
        live: 'var(--c-live)',
        partial: 'var(--c-partial)',
        idle: 'var(--c-idle)',
      },
      borderColor: { DEFAULT: 'var(--c-hairline)' },
      boxShadow: { card: 'var(--shadow-card)', pop: 'var(--shadow-pop)', pill: 'var(--shadow-pill)' },
      transitionTimingFunction: { apple: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    },
  },
  plugins: [],
} satisfies Config
