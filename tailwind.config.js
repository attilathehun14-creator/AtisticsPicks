/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    './pages/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './app/**/*.{js,jsx}',
    './src/**/*.{js,jsx}',
  ],
  // Drop core plugins that grep confirmed have ZERO usage across src/.
  // Lighthouse reported 95% of the CSS bundle as unused — disabling unused
  // utility families is the proper fix (Tailwind generates CSS for every
  // active plugin even if no class uses it). Verified before disabling:
  //   bg-origin-, isolation-, slashed-zero, ordinal,
  //   forced-color-, list-image-, backdrop-brightness, backdrop-contrast,
  //   backdrop-saturate, backdrop-sepia
  // fontVariantNumeric (tabular-nums) is NOT dead — MatchCard etc. use it on
  // score/odds digits for stable width; re-enabled, do not disable again.
  // All others (container, caption-, placeholder-, mix-blend-, accent-,
  // columns-, backdrop-blur) have at least one usage and stay enabled.
  corePlugins: {
    backgroundOrigin: false,
    isolation: false,
    forcedColorAdjust: false,
    listStyleImage: false,
    backdropBrightness: false,
    backdropContrast: false,
    backdropSaturate: false,
    backdropSepia: false,
  },
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      backgroundImage: (theme) => ({
        'grid-cyan-500/10': `linear-gradient(90deg, ${theme('colors.cyan.500 / 0.05')} 1px, transparent 1px), linear-gradient(180deg, ${theme('colors.cyan.500 / 0.05')} 1px, transparent 1px)`,
      }),
      backgroundSize: {
        'grid-cyan-500/10': '20px 20px',
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: 0 },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: 0 },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}