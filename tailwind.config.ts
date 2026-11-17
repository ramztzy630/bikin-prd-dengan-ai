import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        canvas: {
          bg: '#080c14',
          surface: '#0f172a',
          card: '#131e36',
          border: '#1e293b',
          muted: '#334155',
          grid: '#1e293b',
        },
        brand: {
          orange: '#f97316',
          'orange-hover': '#ea580c',
          'orange-muted': 'rgba(249, 115, 22, 0.15)',
          accent: '#38bdf8',
        },
      },
    },
  },
  plugins: [],
};

export default config;
