/** @type {import('tailwindcss').Config} */
module.exports = {
<<<<<<< HEAD
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: { extend: {} },
=======
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        unjbg: {
          sidebar: '#07182e',
          navy: '#0A2540',
          'navy-dark': '#061627',
          'navy-light': '#123963',
          blue: '#1d4ed8',
          accent: '#2563EB',
          gold: '#D4AF37',
          'gold-hover': '#B89726',
          'gold-light': '#FDF8E7',
        },
      },
    },
  },
>>>>>>> origin/main
  plugins: [],
};
