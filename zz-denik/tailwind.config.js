const channel = (name) => `rgb(var(--fl-${name}-rgb) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  future: {
    // hover: štýly len na zariadeniach s kurzorom — žiadny „sticky hover" na dotyku
    hoverOnlyWhenSupported: true,
  },
  theme: {
    // Rohy rezané nožom: takmer ostré, nikdy „bublinové“.
    borderRadius: { none: '0', sm: '1px', DEFAULT: '2px', md: '2px', lg: '3px', xl: '3px', '2xl': '4px', '3xl': '5px', full: '4px', circle: '9999px' },
    // Tieň je odtlačok bloku, nie rozmazaná hmla.
    boxShadow: {
      none: 'none',
      sm: '0 1px 0 rgb(var(--fl-shade-rgb) / 0.22)',
      DEFAULT: '0 2px 0 rgb(var(--fl-shade-rgb) / 0.22)',
      md: '0 2px 0 rgb(var(--fl-shade-rgb) / 0.26)',
      lg: '0 3px 0 rgb(var(--fl-shade-rgb) / 0.3)',
      xl: '0 4px 0 rgb(var(--fl-shade-rgb) / 0.32)',
      '2xl': '0 5px 0 rgb(var(--fl-shade-rgb) / 0.35), 0 24px 48px -20px rgb(0 0 0 / 0.55)',
      inner: 'inset 0 1px 3px rgb(var(--fl-shade-rgb) / 0.28)',
      sheet: '0 -14px 40px -18px rgb(0 0 0 / 0.6)',
    },
    extend: {
      // RGB kanály umožňujú priehľadnosť (bg-fl-primary/10); samotný var(--fl-x) ju nevie.
      colors: {
        'fl-bg': channel('bg'),
        'fl-surface': channel('surface'),
        'fl-surface-hover': channel('surface-hover'),
        'fl-text-muted': channel('text-muted'),
        'fl-primary': channel('primary'),
        'fl-primary-hover': channel('primary-hover'),
        'fl-border': channel('border'),
        'fl-paper': channel('paper'),
        'fl-paper-light': channel('paper-light'),
        'fl-paper-bright': channel('paper-bright'),
        'fl-card': channel('card'),
        'fl-nav': channel('nav'),
        'fl-nav-hover': channel('nav-hover'),
        'fl-nav-ink': channel('nav-ink'),
        'fl-blood': channel('blood'),
        'fl-good': channel('good'),
        'fl-will': channel('will'),
        'fl-strength': channel('strength'),
        'fl-agility': channel('agility'),
        'fl-wits': channel('wits'),
        'fl-empathy': channel('empathy'),
      },
      fontFamily: {
        display: ['"Grenze Gotisch"', 'Georgia', 'serif'],
        sans: ['"Alegreya Sans"', 'system-ui', 'sans-serif'],
        book: ['Alegreya', 'Georgia', 'serif'],
      },
      transitionTimingFunction: {
        page: 'cubic-bezier(0.22, 0.9, 0.24, 1)',
        press: 'cubic-bezier(0.3, 0, 0.1, 1)',
      },
      keyframes: {
        'ink-in': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        'stamp-in': { '0%': { opacity: 0, transform: 'scale(1.7) rotate(-9deg)' }, '55%': { opacity: 1, transform: 'scale(0.94) rotate(1deg)' }, '100%': { opacity: 1, transform: 'none' } },
        'press-in': { '0%': { transform: 'scale(1)' }, '40%': { transform: 'scale(0.94)' }, '100%': { transform: 'scale(1)' } },
        'ember': { '0%, 100%': { opacity: 0.75 }, '50%': { opacity: 1 } },
        'shake-hard': { '0%, 100%': { transform: 'none' }, '18%': { transform: 'translate(-7px, 2px) rotate(-0.6deg)' }, '36%': { transform: 'translate(6px, -2px) rotate(0.5deg)' }, '54%': { transform: 'translate(-4px, 1px)' }, '72%': { transform: 'translate(3px, 0)' } },
      },
      animation: {
        'ink-in': 'ink-in 260ms cubic-bezier(0.22, 0.9, 0.24, 1) both',
        'stamp-in': 'stamp-in 380ms cubic-bezier(0.22, 0.9, 0.24, 1) both',
        'press-in': 'press-in 180ms ease-out',
        'ember': 'ember 2.4s ease-in-out infinite',
        'shake-hard': 'shake-hard 420ms ease-out',
      },
    },
  },
  plugins: [
    // Telefón naležato: veľa šírky, málo výšky.
    function lowScreen({ addVariant }) {
      addVariant('low', '@media (orientation: landscape) and (max-height: 480px)');
    },
    // Skrytie scrollbarov pri horizontálnych pill-filtroch (trieda sa už používa)
    function scrollbarHide({ addUtilities }) {
      addUtilities({
        '.scrollbar-hide': {
          '-ms-overflow-style': 'none',
          'scrollbar-width': 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        },
      });
    },
  ],
};
