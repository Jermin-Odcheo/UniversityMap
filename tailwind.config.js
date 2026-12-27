/** @type {import('tailwindcss').Config} */

// Accent browns: buttons, links, highlights
const coffee = {
  50: '#faf6f1', 100: '#f3e9de', 200: '#e3cdb5', 300: '#d9b48c',
  400: '#d9a877', 500: '#9a6844', 600: '#8b5a36', 700: '#704329',
  800: '#50301e', 900: '#35261c', 950: '#1a120d'
}

// Softer browns: backgrounds, borders, body text
const roast = {
  50: '#faf6f1', 100: '#f3e9de', 200: '#e6dacd', 300: '#d3c2b1',
  400: '#ac9785', 500: '#75604f', 600: '#665244', 700: '#4a372a',
  800: '#35261c', 900: '#261b14', 950: '#1a120d'
}

export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{vue,js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif']
      },
      backgroundColor: { white: '#fffdf9' },
      textColor: {
        slate: { 900: '#2b1d14' },
        blue: { 300: coffee[400], 700: coffee[600] }
      },
      colors: {
        brand: coffee,
        blue: coffee,
        indigo: coffee,
        sky: coffee,
        slate: roast,
        gray: roast
      }
    }
  },
  plugins: []
}