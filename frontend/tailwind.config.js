/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Manrope Variable", "Segoe UI", "system-ui", "sans-serif"],
        display: ["Sora Variable", "Manrope Variable", "Segoe UI", "sans-serif"],
      },
      colors: {
        ink: { 950: "#050812", 900: "#080d1c", 800: "#0d1530", 700: "#141e40" },
        accent: { cyan: "#2dd4ee", blue: "#4d86ff", violet: "#8b7bff", teal: "#2dd4bf" },
      },
      boxShadow: {
        glass: "0 10px 40px -10px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.10)",
        glow: "0 0 0 1px rgba(77,134,255,.45), 0 8px 40px -8px rgba(77,134,255,.45)",
      },
    },
  },
  plugins: [],
};
