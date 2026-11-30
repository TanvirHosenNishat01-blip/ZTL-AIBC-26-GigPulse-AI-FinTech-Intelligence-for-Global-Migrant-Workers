export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f3efe6",
        ink: "#1c1915",
        line: "#e4d8c4",
        card: "#fffdf8",
        pine: "#0f6b45",
        sea: "#1d4e89",
        clay: "#9a5b12",
        brick: "#9f2d2d",
      },
      fontFamily: {
        sans: ["Source Sans 3", "ui-sans-serif", "system-ui"],
        serif: ["Source Serif 4", "ui-serif", "Georgia"],
      },
    },
  },
  plugins: [],
};
