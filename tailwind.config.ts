import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: "#F5F3EE",
        ink: "#0F0F0F",
        lime: "#C8F53C",
        lavender: "#D9D2FF",
        peach: "#FFD3C2",
        mint: "#BFF0D4",
        sky: "#BFE3FF",
        butter: "#FFE98A",
        indigo: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          200: "#C7D2FE",
          300: "#A5B4FC",
          400: "#818CF8",
          500: "#6366F1",
          600: "#4F46E5",
          700: "#4338CA",
          800: "#3730A3",
          900: "#312E81",
        },
        emerald: {
          50: "#E8FAEF",
          100: "#BFF0D4",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
        },
        orange: {
          50: "#FFF3EC",
          100: "#FFD3C2",
          500: "#F97316",
          600: "#EA580C",
        },
        slate: {
          50: "#F5F3EE",
          100: "#EDE9DE",
          200: "#E4E1D8",
          300: "#CFC7B4",
          400: "#8A877D",
          500: "#55554F",
          600: "#3B3B37",
          700: "#282825",
          800: "#191917",
          900: "#0F0F0F",
        },
      },
      fontFamily: {
        display: ["var(--font-space)", "var(--font-jakarta)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "monospace"],
      },
      animation: {
        pulse: "pulse 1.8s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
    },
  },
  plugins: [],
};

export default config;
