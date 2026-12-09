/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        coral: {
          DEFAULT: '#FF5A5F',
          hover: '#E5484D',
          light: '#FFF1F2'
        },
        indigoBrand: {
          DEFAULT: '#4F46E5',
          hover: '#4338CA',
          light: '#EEF2FF'
        },
        surface: '#FAFAFB',
        card: '#FFFFFF',
        pass: '#94A3B8',
        match: '#22C55E'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(15, 23, 42, 0.06), 0 2px 8px -2px rgba(15, 23, 42, 0.04)',
        deck: '0 20px 45px -12px rgba(15, 23, 42, 0.14)'
      }
    }
  },
  plugins: []
};
