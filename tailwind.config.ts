import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Display', 'SF Pro Text', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      colors: {
        // Neutral + tint tokens resolve to CSS vars so a `.dark` class flips the whole app.
        apple: {
          blue:       '#0071E3',
          'blue-light': 'var(--apple-blue-light)',
          green:      '#34C759',
          'green-light': 'var(--apple-green-light)',
          red:        '#FF3B30',
          'red-light':  'var(--apple-red-light)',
          orange:     '#FF9500',
          'orange-light': 'var(--apple-orange-light)',
          purple:     '#AF52DE',
          'purple-light': 'var(--apple-purple-light)',
          bg:         'var(--apple-bg)',
          surface:    'var(--apple-surface)',
          'surface-2': 'var(--apple-surface-2)',
          'surface-3': 'var(--apple-surface-3)',
          label:      'var(--apple-label)',
          'label-2':  'var(--apple-label-2)',
          'label-3':  'var(--apple-label-3)',
          separator:  'var(--apple-separator)',
          'sep-dark': 'var(--apple-sep-dark)',
        },
      },
      borderRadius: {
        apple: '12px',
        'apple-lg': '16px',
        'apple-xl': '20px',
      },
      boxShadow: {
        apple: '0 2px 8px rgba(0,0,0,0.08), 0 0 1px rgba(0,0,0,0.04)',
        'apple-md': '0 4px 16px rgba(0,0,0,0.10), 0 0 1px rgba(0,0,0,0.04)',
        'apple-lg': '0 8px 32px rgba(0,0,0,0.12), 0 0 1px rgba(0,0,0,0.04)',
      },
      backdropBlur: {
        apple: '20px',
      },
    },
  },
  plugins: [],
} satisfies Config
