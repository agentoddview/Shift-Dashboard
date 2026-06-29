import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        action: {
          DEFAULT: "#0066cc",
          focus: "#0071e3",
          dark: "#2997ff",
        },
        ink: "#1d1d1f",
        canvas: "#ffffff",
        parchment: "#f5f5f7",
        tile: {
          1: "#272729",
          2: "#2a2a2c",
          3: "#252527",
        },
        signal: {
          green: "#39d98a",
          amber: "#ffb020",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        photo: "0 24px 60px rgba(0, 0, 0, 0.28)",
      },
    },
  },
  plugins: [],
} satisfies Config;
