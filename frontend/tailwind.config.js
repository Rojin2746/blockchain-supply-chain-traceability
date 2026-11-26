/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f5ff',
          100: '#e5edff',
          200: '#cddbfe',
          300: '#b4c6fc',
          400: '#8da4f8',
          500: '#536df0',
          600: '#344fe4',
          700: '#2338c9',
          800: '#1b2ba4',
          900: '#0f172a', // Deep dark blue / slate
          950: '#0a0f1d'
        }
      }
    },
  },
  plugins: [],
}
