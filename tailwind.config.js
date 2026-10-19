/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        orange: {
          50: '#f0f5f0',
          100: '#e4eee5',
          200: '#c9ddcd',
          300: '#a8c5b0',
          400: '#7ea58a',
          500: '#5d876a',
          600: '#47745a',
          700: '#365e47',
          800: '#2b4c3a',
          900: '#23402f',
        },
        brand: {
          50: '#f0f5f0',
          100: '#e4eee5',
          200: '#c9ddcd',
          300: '#a8c5b0',
          400: '#7ea58a',
          500: '#5d876a',
          600: '#47745a',
          700: '#365e47',
          800: '#2b4c3a',
          900: '#23402f',
        }
      }
    },
  },
  plugins: [],
}
