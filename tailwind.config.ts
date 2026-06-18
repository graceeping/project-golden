import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        gold: {
          DEFAULT: '#FFED72',
          50: '#FFFDF0',
          100: '#FFFBE0',
          200: '#FFF6C0',
          300: '#FFF19F',
          400: '#FFED72',
          500: '#FFE84A',
          600: '#FFE020',
          700: '#F5D200',
          800: '#C9AB00',
          900: '#9C8500',
        },
        tan: {
          DEFAULT: '#BEB7A6',
          50: '#F5F4F1',
          100: '#ECEAE5',
          200: '#D9D5CC',
          300: '#C7C1B5',
          400: '#BEB7A6',
          500: '#ADA495',
          600: '#978E7C',
          700: '#7A7264',
          800: '#5C564B',
          900: '#3E3A32',
        },
      },
      fontFamily: {
        sans: ['var(--font-public-sans)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
