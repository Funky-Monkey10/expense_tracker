/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        obsidian: {
          950: '#08080D',
          900: '#101019',
          850: '#151521',
          800: '#1C1B2B',
          border: '#292638',
        },
        violet: {
          primary: '#8B5CF6',
          secondary: '#A78BFA',
          accent: '#6D28D9',
        },
        status: {
          success: '#22C55E',
          expense: '#F87171',
        },
      },
      borderRadius: {
        card: '16px',
      },
      boxShadow: {
        violetGlow: '0 0 24px -4px rgba(139, 92, 246, 0.25)',
        card: '0 4px 24px -2px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
};
