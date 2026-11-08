/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        neo: {
          bg: '#FAF7F2',
          cream: '#F4F0EA',
          yellow: '#FFE600',
          mint: '#A3E635',
          teal: '#2DD4BF',
          coral: '#FB7185',
          orange: '#F97316',
          purple: '#C084FC',
          purpleDark: '#9333EA',
          blue: '#38BDF8',
          pink: '#F472B6',
          dark: '#121212',
          gray: '#E2E8F0',
        }
      },
      boxShadow: {
        'neo-sm': '2px 2px 0px 0px #000000',
        'neo': '4px 4px 0px 0px #000000',
        'neo-md': '5px 5px 0px 0px #000000',
        'neo-lg': '6px 6px 0px 0px #000000',
        'neo-xl': '8px 8px 0px 0px #000000',
        'neo-purple': '4px 4px 0px 0px #9333EA',
        'neo-coral': '4px 4px 0px 0px #BE123C',
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      }
    },
  },
  plugins: [],
}
