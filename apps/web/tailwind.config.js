// const { createGlobPatternsForDependencies } = require('@nx/next/tailwind');

// The above utility import will not work if you are using Next.js' --turbo.
// Instead you will have to manually add the dependent paths to be included.
// For example
// ../libs/buttons/**/*.{ts,tsx,js,jsx,html}',                 <--- Adding a shared lib
// !../libs/buttons/**/*.{stories,spec}.{ts,tsx,js,jsx,html}', <--- Skip adding spec/stories files from shared lib

// If you are **not** using `--turbo` you can uncomment both lines 1 & 19.
// A discussion of the issue can be found: https://github.com/nrwl/nx/issues/26510

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './{src,pages,components,app}/**/*.{ts,tsx,js,jsx,html}',
    '!./{src,pages,components,app}/**/*.{stories,spec}.{ts,tsx,js,jsx,html}',
    //     ...createGlobPatternsForDependencies(__dirname)
  ],
  theme: {
    extend: {
      colors: {
        // Primary colors from Figma
        primary: {
          DEFAULT: '#3B82F6', // Dodger Blue
          dark: '#2563EB',    // Royal Blue
        },
        // Success/positive colors (green)
        success: {
          DEFAULT: '#22C55E', // Mountain Meadow (spring green 45)
          light: '#86EFAC',   // Magic Mint
          dark: '#16A34A',    // Salem
          darker: '#059669',  // Green Haze
        },
        // Error/negative colors (red)
        error: {
          DEFAULT: '#EF4444', // Flamingo
          light: '#FCA5A5',   // Sweet Pink
          dark: '#DC2626',    // Alizarin Crimson
        },
        // Warning colors (orange/yellow)
        warning: {
          DEFAULT: '#FBBF24', // Lightning Yellow
        },
        // Gray scale
        gray: {
          50: '#F9FAFB',
          100: '#F3F4F6',
          200: '#E5E7EB', // Athens Gray
          300: '#D1D5DB', // Mischka
          400: '#9CA3AF', // Gray Chateau
          500: '#6B7280', // Jumbo
          600: '#4B5563', // River Bed
          700: '#374151', // Oxford Blue
          800: '#1F2937', // Ebony Clay
          900: '#111827', // Ebony
          950: '#191919', // Cod Gray
        },
        // Background colors
        background: {
          DEFAULT: '#FFFFFF',
          secondary: '#F3F4F6',
          dark: '#191919',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'xs': ['0.75rem', { lineHeight: '1rem' }],     // 12px / 16px
        'sm': ['0.875rem', { lineHeight: '1.25rem' }], // 14px / 20px
        'base': ['1rem', { lineHeight: '1.5rem' }],    // 16px / 24px
        'lg': ['1.125rem', { lineHeight: '1.75rem' }], // 18px / 28px
        'xl': ['1.25rem', { lineHeight: '1.75rem' }],  // 20px / 28px
        '2xl': ['1.5rem', { lineHeight: '2rem' }],     // 24px / 32px
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }],// 30px / 36px
        '4xl': ['2.25rem', { lineHeight: '2.5rem' }],  // 36px / 40px
      },
      spacing: {
        'xxs': '0.125rem', // 2px
        'xs': '0.5rem',    // 8px
        's': '1rem',       // 16px
        's+': '1.5rem',    // 24px
        'm': '2rem',       // 32px
      },
      borderRadius: {
        'sm': '0.25rem',  // 4px
        'md': '0.375rem', // 6px
        'lg': '0.5rem',   // 8px
        'xl': '0.75rem',  // 12px
        '2xl': '1.875rem', // 30px
      },
    },
  },
  plugins: [],
};
