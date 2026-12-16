/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        academic: {
          canvas: '#F6F7F9',
          surface: '#FFFFFF',
          ink: '#0F172A',
          muted: '#475569',
          border: '#E2E8F0',
          navy: '#1E3A8A',
          cobalt: '#1D4ED8',
        }
      }
    },
  },
  plugins: [],
}
