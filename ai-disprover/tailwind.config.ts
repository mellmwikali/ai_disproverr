import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        syne: ['Syne', 'sans-serif'],
        mono: ["'DM Mono'", "monospace"],
        sans: ["'DM Sans'", "sans-serif"],
        display: ["'Space Grotesk'", "sans-serif"],
      },
      colors: {
        ink: {
          DEFAULT: "#0a0a0f",
          50: "#f2f2f7",
          100: "#e4e4ee",
          200: "#c8c8dc",
          300: "#9494b8",
          400: "#606080",
          500: "#3a3a52",
          600: "#242438",
          700: "#16161f",
          800: "#0e0e14",
          900: "#0a0a0f",
        },
        acid: {
          DEFAULT: "#b8ff47",
          dim: "#8fcc30",
          glow: "#d4ff80",
        },
        signal: {
          red: "#ff3b5c",
          amber: "#ffb340",
          green: "#34d399",
          blue: "#60a5fa",
        },
      },
      animation: {
        "scan-line": "scanLine 2s linear infinite",
        "pulse-acid": "pulseAcid 2s ease-in-out infinite",
        "fade-in": "fadeIn 0.4s ease forwards",
        "slide-up": "slideUp 0.35s ease forwards",
        "progress-fill": "progressFill 1.2s ease forwards",
      },
      keyframes: {
        scanLine: {
          "0%": { transform: "translateY(-100%)", opacity: "0.6" },
          "100%": { transform: "translateY(100vh)", opacity: "0" },
        },
        pulseAcid: {
          "0%, 100%": { boxShadow: "0 0 8px #b8ff47aa" },
          "50%": { boxShadow: "0 0 24px #b8ff47, 0 0 48px #b8ff4744" },
        },
        fadeIn: {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        slideUp: {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        progressFill: {
          from: { width: "0%" },
          to: { width: "var(--fill-width)" },
        },
      },
      boxShadow: {
        acid: "0 0 0 1px #b8ff47, 0 0 24px #b8ff4733",
        "acid-lg": "0 0 0 1px #b8ff47, 0 0 48px #b8ff4755",
        panel: "0 0 0 1px #ffffff08, 0 8px 32px #00000080",
      },
    },
  },
  plugins: [],
};

export default config;
