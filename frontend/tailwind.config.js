/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./app/app.vue",
    "./app/components/**/*.{vue,js,ts}",
    "./app/layouts/**/*.{vue,js,ts}",
    "./app/pages/**/*.{vue,js,ts}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Manrope",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      colors: {
        green: {
          50: "#F1F7F4",
          100: "#DFEFE8",
          200: "#C0DFD2",
          300: "#94C7B4",
          400: "#61A88F",
          500: "#3D8B73",
          600: "#28705B",
          700: "#1F5948",
          800: "#1A473B",
          900: "#163B31",
          950: "#0A1F1A",
        },
        slate: {
          50: "#F6F8F7",
          100: "#EEF2F0",
          200: "#DFE6E3",
          300: "#C7D2CD",
          400: "#98AAA3",
          500: "#6E837B",
          600: "#53665F",
          700: "#3F504A",
          800: "#293833",
          900: "#17231F",
          950: "#0B1310",
        },
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(11 31 26 / 0.04), 0 12px 32px -20px rgb(11 31 26 / 0.18)",
        float: "0 24px 60px -24px rgb(11 31 26 / 0.35)",
      },
    },
  },
  plugins: [],
};
