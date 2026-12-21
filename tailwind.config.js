/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        surface2: v('surface-2'),
        line: v('line'),
        ink: v('ink'),
        muted: v('muted'),
        accent: { DEFAULT: v('accent'), soft: v('accent-soft') },
        wash: { DEFAULT: v('wash'), soft: v('wash-soft') },
        dry: { DEFAULT: v('dry'), soft: v('dry-soft') },
        ok: { DEFAULT: v('ok'), soft: v('ok-soft') },
        danger: { DEFAULT: v('danger'), soft: v('danger-soft') },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        arabic: ['"IBM Plex Sans Arabic"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px -6px rgb(0 0 0 / 0.08)',
        pop: '0 20px 50px -12px rgb(0 0 0 / 0.25)',
      },
    },
  },
  plugins: [],
}
