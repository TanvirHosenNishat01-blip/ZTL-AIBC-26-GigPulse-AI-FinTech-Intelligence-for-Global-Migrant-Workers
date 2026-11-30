export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F4F7FB",
        navy: "#12304A",
        teal: "#087F8C",
        pine: "#15803D",
        clay: "#B45309",
        brick: "#B91C1C",
        ink: "#0F172A",
        muted: "#475569",
        line: "#E2E8F0",
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Bengali", "ui-sans-serif", "system-ui"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};
