/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f4f7f2',
          100: '#e5ecdf',
          200: '#ccd9c2',
          300: '#a8bf98',
          400: '#83a46f',
          500: '#648a51',
          600: '#4d6e3d',
          700: '#3e5733',
          800: '#34462b',
          900: '#2c3a25',
        },
        charcoal: {
          50: '#f6f6f5',
          100: '#e7e7e5',
          200: '#d1d1cd',
          300: '#b0b0aa',
          400: '#888781',
          500: '#6d6c66',
          600: '#575651',
          700: '#484742',
          800: '#33322e',
          900: '#1f1e1c',
        },
        cream: '#faf8f4',
        sand: '#efeae1',
        success: {
          50: '#f0faf4',
          100: '#dcf3e7',
          500: '#22a05e',
          600: '#188551',
          700: '#146a42',
        },
        warning: {
          50: '#fdf6ec',
          100: '#faeaca',
          500: '#d9902b',
          600: '#b97520',
          700: '#975d1a',
        },
        error: {
          50: '#fdf3f2',
          100: '#fbe2df',
          200: '#f6cac5',
          500: '#d2453a',
          600: '#bf3328',
          700: '#9f291f',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px rgba(31, 30, 28, 0.06)',
        lifted: '0 8px 30px rgba(31, 30, 28, 0.10)',
      },
    },
  },
  plugins: [],
};
