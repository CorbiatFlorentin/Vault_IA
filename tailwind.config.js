/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        vault: {
          bg: '#0f0f14',
          sidebar: '#13131a',
          panel: '#16161f',
          border: '#2a2a3a',
          accent: '#7c3aed',
          'accent-hover': '#6d28d9',
          text: '#e2e8f0',
          muted: '#64748b',
          'muted-hover': '#94a3b8',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      }
    }
  },
  plugins: []
}
