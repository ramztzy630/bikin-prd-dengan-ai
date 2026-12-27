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
      keyframes: { shelf: { to: { transform: 'translateX(-50%)' } } },
      animation: { shelf: 'shelf 60s linear infinite' },
      borderRadius: {
        lg: '1rem',
      },
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        canvas: {
          bg: '#121211',
          surface: '#181817',
          card: '#1d1d1c',
          border: '#2e2e2b',
          muted: '#2a2a27',
        },
        accent: {
          DEFAULT: '#e9e6df',
          hover: '#ffffff',
        },
      },
    },
  },
  plugins: [],
};

export default config;
