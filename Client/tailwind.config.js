/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Linear/Vercel dark palette
        bg: '#0a0a0a',
        surface: '#141414',
        border: '#262626',
        muted: '#737373',
        text: '#ededed',
        accent: '#5e6ad2',
        success: '#4ade80',
        danger: '#f87171',
        warn: '#fbbf24',
      },
    },
  },
  plugins: [],
};
