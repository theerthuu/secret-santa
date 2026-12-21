import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        xgreen: 'rgb(var(--c-green) / <alpha-value>)',
        xred: '#B72435',
        xgold: 'rgb(var(--c-gold) / <alpha-value>)',
        snow: 'rgb(var(--c-snow) / <alpha-value>)',
        forest: 'rgb(var(--c-forest) / <alpha-value>)',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;
